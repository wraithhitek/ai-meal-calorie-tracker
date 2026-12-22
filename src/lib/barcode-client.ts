import type { BarcodeDetector as BarcodeDetectorType } from "barcode-detector/ponyfill";

const RETAIL_FORMATS = [
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "code_128",
  "itf",
  "codabar",
] as const;

let cachedDetector: BarcodeDetectorType | null = null;

async function getBarcodeDetector(): Promise<BarcodeDetectorType> {
  if (cachedDetector) return cachedDetector;

  const nativeCtor = (
    globalThis as { BarcodeDetector?: typeof BarcodeDetectorType }
  ).BarcodeDetector;

  if (nativeCtor) {
    try {
      const supported = await nativeCtor.getSupportedFormats();
      const formats = RETAIL_FORMATS.filter((f) => supported.includes(f));
      if (formats.includes("ean_13") || formats.includes("upc_a")) {
        cachedDetector = new nativeCtor({ formats });
        return cachedDetector;
      }
    } catch {
      // Fall back to WASM ponyfill when native detection is unavailable.
    }
  }

  const { BarcodeDetector: Ponyfill } = await import(
    "barcode-detector/ponyfill"
  );
  cachedDetector = new Ponyfill({
    formats: [...RETAIL_FORMATS],
  });
  return cachedDetector;
}

export async function detectBarcodeInSource(
  source: ImageBitmapSource,
): Promise<string | null> {
  try {
    const detector = await getBarcodeDetector();
    const results = await detector.detect(source);
    const digits = results.find((r) => /^\d{8,14}$/.test(r.rawValue.trim()));
    if (digits) return digits.rawValue.trim();
    const first = results[0]?.rawValue?.trim();
    return first || null;
  } catch {
    return null;
  }
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mime = header?.match(/data:([^;]+);/)?.[1] || "image/jpeg";
  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function encodeCanvas(
  bitmap: ImageBitmap,
  maxSide: number,
  quality: number,
): string {
  const c = document.createElement("canvas");
  const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  c.width = Math.max(1, Math.round(bitmap.width * ratio));
  c.height = Math.max(1, Math.round(bitmap.height * ratio));
  c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}

export async function resizeMealImage(
  file: Blob,
): Promise<{ dataUrl: string; blob: Blob }> {
  const bitmap = await createImageBitmap(file);
  try {
    let dataUrl = encodeCanvas(bitmap, 1280, 0.86);
    if (dataUrl.length > 1450000) {
      dataUrl = encodeCanvas(bitmap, 960, 0.78);
    }
    return { dataUrl, blob: dataUrlToBlob(dataUrl) };
  } finally {
    bitmap.close();
  }
}
