import {
  createWriteStream,
  existsSync,
  renameSync,
  statSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const MODEL_URL =
  process.env.FOOD_MODEL_URL ??
  "https://huggingface.co/onnx-community/swin-finetuned-food101-ONNX/resolve/main/onnx/model_quantized.onnx";
const TARGET = join(process.cwd(), "food.onnx");
const TMP = `${TARGET}.tmp`;
const MIN_MODEL_BYTES = 1_000_000;

async function main() {
  if (existsSync(TARGET) && statSync(TARGET).size >= MIN_MODEL_BYTES) {
    return;
  }

  console.log(`Downloading food.onnx from ${MODEL_URL}...`);
  const res = await fetch(MODEL_URL, { redirect: "follow" });
  if (!res.ok || !res.body) {
    throw new Error(
      `Failed to download food.onnx: HTTP ${res.status} ${res.statusText}`,
    );
  }

  try {
    await pipeline(Readable.fromWeb(res.body), createWriteStream(TMP));
    const size = statSync(TMP).size;
    if (size < MIN_MODEL_BYTES) {
      throw new Error(`Downloaded food.onnx is unexpectedly small (${size} bytes).`);
    }
    renameSync(TMP, TARGET);
    console.log(`Saved food.onnx (${size} bytes).`);
  } catch (err) {
    if (existsSync(TMP)) unlinkSync(TMP);
    throw err;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
