// Primary: multimodal AI vision via AI SDK; fallback: onnx-community/swin-finetuned-food101-ONNX.
import sharp from "sharp";
import { join } from "node:path";
import { foods } from "@/app/food";
import { mealType } from "@/app/nutrition";
import { estimateMealFromPhoto } from "@/lib/ai-nutrition";

type OrtModule = typeof import("onnxruntime-common");
let ortModule: OrtModule | undefined;
let session: ReturnType<OrtModule["InferenceSession"]["create"]> | undefined;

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
    const raw = Buffer.from(await req.arrayBuffer());
    if (!raw.length || raw.length > 2000000)
      return new Response(null, { status: raw.length ? 413 : 400 });

    const time =
      new URL(req.url).searchParams.get("time")?.slice(0, 5) || "12:00";

    const normalizedJpeg = await sharp(raw, { limitInputPixels: 4000000 })
      .rotate()
      .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();

    const ai = await estimateMealFromPhoto(normalizedJpeg, "image/jpeg", time);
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
