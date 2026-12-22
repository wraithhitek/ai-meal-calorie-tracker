import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["onnxruntime-node", "sharp"],
  outputFileTracingIncludes: { "/api/analyze": ["./food.onnx"] },
  devIndicators: false,
};
export default config;
