import { generateText, Output, type LanguageModel } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";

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
  kcal: z.number().int().min(1).max(20000),
  protein: z.number().int().min(0).max(1000),
  carbs: z.number().int().min(0).max(2000),
  fat: z.number().int().min(0).max(1000),
  meal: z.enum(["Breakfast", "Lunch", "Dinner", "Snack"]),
  notes: z
    .string()
    .describe(
      "Short 1-line portion breakdown under 140 chars, e.g. '4 medium rotis (~400 kcal) + 1 katori aloo sabzi (~160 kcal)'",
    ),
});

const SYSTEM_PROMPT = [
  "You are a precise nutrition and portion-estimation assistant.",
  "Estimate realistic total calories and macronutrients (protein, carbs, fat in grams) for the entire meal described or pictured.",
  "Understand Indian, Hinglish, and global dishes, piece counts, and home measures (e.g. '4 roti', 'ek katori', '2 boiled eggs', '1 plate', '250g chicken').",
  "For photos, count discrete visible items (rotis, idlis, eggs, slices) and gauge bowl/katori/plate sizes, including typical cooking oil or ghee.",
  "Ensure kcal aligns closely with (protein * 4 + carbs * 4 + fat * 9).",
  "Keep `name` concise (<= 80 characters) and `notes` a brief 1-line portion breakdown (<= 140 characters).",
].join(" ");

interface ModelCandidate {
  label: string;
  model: LanguageModel;
}

function getModelCandidates(): ModelCandidate[] {
  const candidates: ModelCandidate[] = [];
  const geminiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? process.env.GEMINI_API_KEY;

  if (geminiKey) {
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });
    const modelIds = [
      process.env.GEMINI_MODEL,
      "gemini-3.5-flash-lite",
      "gemini-3.8-flash",
      "gemini-flash-lite-latest",
    ].filter((id, i, arr): id is string => Boolean(id) && arr.indexOf(id) === i);
    for (const modelId of modelIds) {
      candidates.push({ label: `google:${modelId}`, model: google(modelId) });
    }
  }

  if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN) {
    const gatewayModel =
      process.env.AI_GATEWAY_MODEL ?? "google/gemini-3.5-flash-lite";
    candidates.push({ label: gatewayModel, model: gatewayModel });
  }

  return candidates;
}

function sanitizeEstimate(
  raw: z.infer<typeof NutritionSchema>,
  fallbackName?: string,
): NutritionEstimate {
  const cleanName = (raw.name.trim() || fallbackName || "Logged meal").slice(
    0,
    90,
  );
  return {
    name: cleanName,
    meal: raw.meal,
    kcal: Math.max(1, Math.min(20000, Math.round(raw.kcal))),
    protein: Math.max(0, Math.min(1000, Math.round(raw.protein))),
    carbs: Math.max(0, Math.min(2000, Math.round(raw.carbs))),
    fat: Math.max(0, Math.min(1000, Math.round(raw.fat))),
    notes: raw.notes.trim().slice(0, 160),
    source: "ai",
  };
}

export async function estimateMealFromText(
  description: string,
  time = "12:00",
): Promise<NutritionEstimate | null> {
  const candidates = getModelCandidates();
  if (!candidates.length) return null;

  for (const { label, model } of candidates) {
    try {
      const { output } = await generateText({
        model,
        system: SYSTEM_PROMPT,
        output: Output.object({ schema: NutritionSchema }),
        prompt: `Meal description: "${description}"\nLocal meal time (HH:MM): ${time}\nEstimate total calories and macros for the exact quantities described.`,
        maxRetries: 0,
        timeout: 12000,
      });
      return sanitizeEstimate(output, description);
    } catch (error) {
      console.warn(
        `AI text nutrition failed (${label}):`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  return null;
}

export async function estimateMealFromPhoto(
  image: Buffer,
  mediaType = "image/jpeg",
  time = "12:00",
): Promise<NutritionEstimate | null> {
  const candidates = getModelCandidates();
  if (!candidates.length) return null;

  for (const { label, model } of candidates) {
    try {
      const { output } = await generateText({
        model,
        system: SYSTEM_PROMPT,
        output: Output.object({ schema: NutritionSchema }),
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Identify all foods and visible quantities in this meal photo (local time ${time}) and estimate total calories and macros for the whole meal.`,
              },
              {
                type: "image",
                image,
                mediaType,
              },
            ],
          },
        ],
        maxRetries: 0,
        timeout: 15000,
      });
      return sanitizeEstimate(output);
    } catch (error) {
      console.warn(
        `AI photo nutrition failed (${label}):`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  return null;
}
