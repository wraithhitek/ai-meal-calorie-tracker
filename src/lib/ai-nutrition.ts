import {
  generateText,
  NoObjectGeneratedError,
  Output,
  type LanguageModel,
  type ModelMessage,
} from "ai";
import {
  createGoogleGenerativeAI,
  type GoogleLanguageModelOptions,
} from "@ai-sdk/google";
import { z } from "zod";
import { mealType } from "@/app/nutrition";

export type MealKind = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export interface NutritionEstimate {
  name: string;
  meal: MealKind;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  notes: string;
  source: "ai" | "local";
}

const NutritionSchema = z.object({
  name: z
    .string()
    .describe(
      "Concise meal title under 80 chars, e.g. '4 rotis, aloo ki sabzi (1 katori)'",
    ),
  kcal: z.number().describe("Estimated total calories in kcal"),
  protein: z.number().describe("Estimated total protein in grams"),
  carbs: z.number().describe("Estimated total carbohydrates in grams"),
  fat: z.number().describe("Estimated total fat in grams"),
  meal: z
    .string()
    .describe("Meal category: one of Breakfast, Lunch, Dinner, or Snack"),
  notes: z
    .string()
    .describe(
      "Short 1-line portion breakdown under 140 chars, e.g. '4 medium rotis (~400 kcal) + 1 katori aloo sabzi (~160 kcal)'",
    ),
});

const SYSTEM_PROMPT = [
  "You are a precise nutrition and portion-estimation assistant.",
  "Estimate realistic total calories and macronutrients (protein, carbs, fat in grams) for the entire meal or packaged food described or pictured.",
  "Understand Indian, Hinglish, and global dishes, piece counts, and home measures (e.g. '4 roti', 'ek katori', '2 boiled eggs', '1 plate', '250g chicken').",
  "For meal photos, count discrete visible items (rotis, idlis, eggs, slices) and gauge bowl/katori/plate sizes, including typical cooking oil or ghee.",
  "For packaged Nutrition Facts / Nutrition Information labels, read the exact printed Energy in kcal (convert kJ by dividing by 4.184 only if kcal is missing; never report kJ as kcal), Protein, Carbs, and Fat. Use 1 printed serving by default (or per 100g if no serving size is printed), or scale accurately to the quantity stated in any user caption/note.",
  "Whenever a user caption or refinement note is provided alongside an image, treat the caption/note as authoritative for hidden oils/ghee, exact piece counts, ingredients, or fraction eaten.",
  "Ensure kcal aligns closely with (protein * 4 + carbs * 4 + fat * 9).",
  "Keep `name` concise (<= 80 characters) and `notes` a brief 1-line portion or label breakdown (<= 140 characters).",
].join(" ");

interface ModelCandidate {
  label: string;
  model: LanguageModel;
  thinkingLevel?: "minimal" | "low";
}

function thinkingLevelForModel(modelId: string): "minimal" | "low" | undefined {
  if (modelId.includes("gemini-3.8")) return "low";
  if (modelId.includes("gemini-3.5") || modelId.includes("flash-lite")) {
    return "minimal";
  }
  return undefined;
}

function getModelCandidates(): ModelCandidate[] {
  const candidates: ModelCandidate[] = [];
  const geminiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? process.env.GEMINI_API_KEY;

  if (geminiKey) {
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });
    const modelIds = [
      process.env.GEMINI_MODEL,
      "gemini-flash-lite-latest",
      "gemini-3.5-flash-lite",
      "gemini-3.8-flash",
    ].filter((id, i, arr): id is string => Boolean(id) && arr.indexOf(id) === i);
    for (const modelId of modelIds) {
      candidates.push({
        label: `google:${modelId}`,
        model: google(modelId),
        thinkingLevel: thinkingLevelForModel(modelId),
      });
    }
  }

  if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN) {
    const gatewayModel =
      process.env.AI_GATEWAY_MODEL ?? "google/gemini-3.5-flash-lite";
    candidates.push({
      label: gatewayModel,
      model: gatewayModel,
      thinkingLevel: thinkingLevelForModel(gatewayModel),
    });
  }

  return candidates;
}

function normalizeMealKind(rawMeal: unknown, name: string, time: string): MealKind {
  if (typeof rawMeal === "string") {
    const lower = rawMeal.trim().toLowerCase();
    if (lower === "breakfast") return "Breakfast";
    if (lower === "lunch") return "Lunch";
    if (lower === "dinner") return "Dinner";
    if (lower === "snack") return "Snack";
  }
  return mealType(name, time) as MealKind;
}

function sanitizeEstimate(
  raw: {
    name?: unknown;
    kcal?: unknown;
    protein?: unknown;
    carbs?: unknown;
    fat?: unknown;
    meal?: unknown;
    notes?: unknown;
  },
  time: string,
  fallbackName?: string,
): NutritionEstimate | null {
  const kcalNum = Number(raw.kcal);
  if (!Number.isFinite(kcalNum) || kcalNum < 0) return null;

  const cleanName = (
    (typeof raw.name === "string" ? raw.name.trim() : "") ||
    fallbackName ||
    "Logged meal"
  ).slice(0, 90);
  const protein = Number(raw.protein);
  const carbs = Number(raw.carbs);
  const fat = Number(raw.fat);

  return {
    name: cleanName,
    meal: normalizeMealKind(raw.meal, cleanName, time),
    kcal: Math.max(1, Math.min(20000, Math.round(kcalNum))),
    protein: Number.isFinite(protein)
      ? Math.max(0, Math.min(1000, Math.round(protein)))
      : 0,
    carbs: Number.isFinite(carbs)
      ? Math.max(0, Math.min(2000, Math.round(carbs)))
      : 0,
    fat: Number.isFinite(fat)
      ? Math.max(0, Math.min(1000, Math.round(fat)))
      : 0,
    notes:
      typeof raw.notes === "string" ? raw.notes.trim().slice(0, 160) : "",
    source: "ai",
  };
}

function parseRawJsonEstimate(
  rawText: string | undefined,
  time: string,
  fallbackName?: string,
): NutritionEstimate | null {
  if (!rawText) return null;
  const match = rawText.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    return sanitizeEstimate(parsed, time, fallbackName);
  } catch {
    return null;
  }
}

async function runEstimate(
  kind: "text" | "photo",
  messages: ModelMessage[],
  time: string,
  fallbackName?: string,
): Promise<NutritionEstimate | null> {
  const candidates = getModelCandidates();
  if (!candidates.length) return null;

  for (const { label, model, thinkingLevel } of candidates) {
    try {
      const { output } = await generateText({
        model,
        system: SYSTEM_PROMPT,
        output: Output.object({ schema: NutritionSchema }),
        messages,
        maxOutputTokens: 512,
        temperature: 0.2,
        maxRetries: 0,
        timeout: 20000,
        ...(thinkingLevel
          ? {
              providerOptions: {
                google: {
                  thinkingConfig: {
                    thinkingLevel,
                  },
                } satisfies GoogleLanguageModelOptions,
              },
            }
          : {}),
      });
      const clean = sanitizeEstimate(output, time, fallbackName);
      if (clean) return clean;
    } catch (error) {
      if (NoObjectGeneratedError.isInstance(error)) {
        const recovered = parseRawJsonEstimate(error.text, time, fallbackName);
        if (recovered) return recovered;
        console.warn(
          `AI ${kind} nutrition failed (${label}): ${error.message} | text=${(error.text ?? "").slice(0, 200)}`,
        );
      } else {
        console.warn(
          `AI ${kind} nutrition failed (${label}):`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }
  }
  return null;
}

export async function estimateMealFromText(
  description: string,
  time = "12:00",
): Promise<NutritionEstimate | null> {
  return runEstimate(
    "text",
    [
      {
        role: "user",
        content: `Meal description: "${description}"\nLocal meal time (HH:MM): ${time}\nEstimate total calories and macros for the exact quantities described.`,
      },
    ],
    time,
    description,
  );
}

export interface PhotoEstimateOptions {
  time?: string;
  caption?: string;
  currentName?: string;
  notesHint?: string;
  mode?: "auto" | "meal" | "label";
}

function buildPhotoPrompt(opts: PhotoEstimateOptions): string {
  const time = opts.time || "12:00";
  const caption = opts.caption?.trim();
  const currentName = opts.currentName?.trim();
  const notesHint = opts.notesHint?.trim();
  const lines: string[] = [];

  if (opts.mode === "label") {
    lines.push(
      `Read the Nutrition Facts / Nutrition Information label in this image (local time ${time}).`,
      "Extract exact kcal (never kJ), protein, carbs, and fat. Include product/brand name in `name` if visible, and mention the serving size or per-100g basis in `notes`.",
    );
  } else {
    lines.push(
      `Analyze this image at local time ${time}. If it shows a packaged Nutrition Facts panel, read the printed label values accurately; otherwise identify all foods and visible portions in the meal photo and estimate total calories and macros.`,
    );
  }

  if (currentName) {
    lines.push(`Previous meal title: "${currentName}".`);
  }
  if (notesHint) {
    lines.push(`Previous breakdown: "${notesHint}".`);
  }
  if (caption) {
    lines.push(
      `User caption / refinement note (follow this for hidden ingredients, exact counts, or portion consumed): "${caption}".`,
    );
  }
  return lines.join("\n");
}

export async function estimateMealFromPhoto(
  image: Buffer,
  mediaType = "image/jpeg",
  timeOrOptions: string | PhotoEstimateOptions = "12:00",
): Promise<NutritionEstimate | null> {
  const opts: PhotoEstimateOptions =
    typeof timeOrOptions === "string"
      ? { time: timeOrOptions }
      : timeOrOptions;
  const time = opts.time || "12:00";

  return runEstimate(
    "photo",
    [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: buildPhotoPrompt(opts),
          },
          {
            type: "image",
            image,
            mediaType,
          },
        ],
      },
    ],
    time,
    opts.caption?.trim() || opts.currentName?.trim(),
  );
}
