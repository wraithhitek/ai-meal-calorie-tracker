// Model: onnx-community/swin-finetuned-food101-ONNX (Apache-2.0), model_quantized.onnx.
import sharp from "sharp";
import { join } from "node:path";
const ort: typeof import("onnxruntime-common") = require("onnxruntime-node");
let session: ReturnType<typeof ort.InferenceSession.create> | undefined;
export async function POST(req: Request) {
  try {
    const image = Buffer.from(await req.arrayBuffer());
    if (image.length > 2000000) return new Response(null, { status: 413 });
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
        const j = i;
        x[c * 50176 + i] =
          (pixels[j * 3 + c] / 255 - [0.485, 0.456, 0.406][c]) /
          [0.229, 0.224, 0.225][c];
      }
    session ??= ort.InferenceSession.create(join(process.cwd(), "food.onnx"), {
      intraOpNumThreads: 2,
    });
    const result = await (
      await session
    ).run({ pixel_values: new ort.Tensor("float32", x, [1, 3, 224, 224]) });
    const scores = result.logits.data as Float32Array;
    return Response.json(
      Array.from(scores.keys())
        .sort((a, b) => scores[b] - scores[a])
        .slice(0, 4),
    );
  } catch (e) {
    console.error(e);
    return new Response(null, { status: 422 });
  }
}
