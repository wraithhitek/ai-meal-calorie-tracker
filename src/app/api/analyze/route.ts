// Primary: multimodal AI vision via AI SDK; fallback: caption estimator or Food-101 ONNX.
import sharp from "sharp";
import { join } from "node:path";
import { foods } from "@/app/food";
import { estimateNutritionDetailed, mealType } from "@/app/nutrition";
import { estimateMealFromPhoto } from "@/lib/ai-nutrition";

type OrtModule = typeof import("onnxruntime-common");
let ortModule: OrtModule | undefined;
let session: ReturnType<OrtModule["InferenceSession"]["create"]> | undefined;

type AnalyzeMode = "auto" | "meal" | "label";

interface ParsedAnalyzeInput {
  raw: Buffer;
  time: string;
  caption: string;
  currentName: string;
  notesHint: string;
  mode: AnalyzeMode;
}

function cleanMode(value: string | null): AnalyzeMode {
  return value === "meal" || value === "label" ? value : "auto";
}

function cleanTextField(value: FormDataEntryValue | string | null, max = 300): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function parseRequest(req: Request): Promise<ParsedAnalyzeInput | Response> {
  const url = new URL(req.url);
  const contentType = req.headers.get("content-type") ?? "";
  let time = cleanTextField(url.searchParams.get("time"), 5) || "12:00";
  let caption = cleanTextField(url.searchParams.get("caption"), 300);
  let currentName = cleanTextField(url.searchParams.get("currentName"), 90);
  let notesHint = cleanTextField(url.searchParams.get("notesHint"), 180);
  let mode = cleanMode(url.searchParams.get("mode"));
  let raw: Buffer;

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("image");
    if (!(file instanceof Blob)) return new Response(null, { status: 400 });
    if (!file.size || file.size > 2000000)
      return new Response(null, { status: file.size ? 413 : 400 });
    raw = Buffer.from(await file.arrayBuffer());
    time = cleanTextField(form.get("time"), 5) || time;
    caption = cleanTextField(form.get("caption"), 300) || caption;
    currentName = cleanTextField(form.get("currentName"), 90) || currentName;
    notesHint = cleanTextField(form.get("notesHint"), 180) || notesHint;
    const modeEntry = form.get("mode");
    if (typeof modeEntry === "string") mode = cleanMode(modeEntry);
  } else {
    raw = Buffer.from(await req.arrayBuffer());
    if (!raw.length || raw.length > 2000000)
      return new Response(null, { status: raw.length ? 413 : 400 });
  }

  return { raw, time, caption, currentName, notesHint, mode };
}

async function classifyWithOnnx(image: Buffer) {
  const pixels = await sharp(image, { limitInputPixels: 4000000 })
    .rotate()
    .resize(224, 224, { fit: "fill" })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer();
  const x = new Float32Array(3 * 224 * 224);
  for (let c = 0; c < 3; c++)
    for (let i = 0; i < 50176; i++) {
      x[c * 50176 + i] =
        (pixels[i * 3 + c] / 255 - [0.485, 0.456, 0.406][c]) /
        [0.229, 0.224, 0.225][c];
    }
  ortModule ??= require("onnxruntime-node") as OrtModule;
  session ??= ortModule.InferenceSession.create(
    join(process.cwd(), "food.onnx"),
    { intraOpNumThreads: 2 },
  );
  const result = await (
    await session
  ).run({ pixel_values: new ortModule.Tensor("float32", x, [1, 3, 224, 224]) });
  const scores = result.logits.data as Float32Array;
  return Array.from(scores.keys())
    .sort((a, b) => scores[b] - scores[a])
    .slice(0, 4);
}

export async function POST(req: Request) {
  try {
    const parsed = await parseRequest(req);
    if (parsed instanceof Response) return parsed;
    const { raw, time, caption, currentName, notesHint, mode } = parsed;

    const normalizedJpeg = await sharp(raw, { limitInputPixels: 4000000 })
      .rotate()
      .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 86 })
      .toBuffer();

    const ai = await estimateMealFromPhoto(normalizedJpeg, "image/jpeg", {
      time,
      caption,
      currentName,
      notesHint,
      mode,
    });
    if (ai) {
      return Response.json({
        name: ai.name,
        portion: 1,
        meal: ai.meal,
        kcal: ai.kcal,
        protein: ai.protein,
        carbs: ai.carbs,
        fat: ai.fat,
        notes: ai.notes,
        source: "ai",
      });
    }

    const fallbackText = caption || currentName;
    if (fallbackText) {
      const local = estimateNutritionDetailed(fallbackText, 1);
      if (local.kcal > 0) {
        return Response.json({
          name: fallbackText.slice(0, 90),
          portion: 1,
          meal: mealType(fallbackText, time),
          kcal: local.kcal,
          protein: local.protein,
          carbs: local.carbs,
          fat: local.fat,
          notes: `${local.notes} (used caption fallback)`,
          source: "local",
        });
      }
    }

    const guesses = await classifyWithOnnx(raw);
    const dish = foods[guesses[0]] ?? foods[0];
    return Response.json({
      name: dish.name,
      portion: 1,
      meal: mealType(dish.name, time),
      kcal: dish.kcal,
      protein: dish.protein,
      carbs: dish.carbs,
      fat: dish.fat,
      guesses,
      notes: "Identified via local Food-101 classifier (typical 1-serving estimate).",
      source: "local",
    });
  } catch (e) {
    console.error(e);
    return new Response(null, { status: 422 });
  }
}
