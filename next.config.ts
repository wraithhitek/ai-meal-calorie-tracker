import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["onnxruntime-node", "sharp"],
  outputFileTracingIncludes: {
    "/api/analyze": [
      "./food.onnx",
      "./node_modules/onnxruntime-node/bin/napi-v6/linux/**/*",
    ],
  },
  outputFileTracingExcludes: {
    "/api/analyze": [
      "./node_modules/onnxruntime-node/bin/napi-v6/win32/**/*",
      "./node_modules/onnxruntime-node/bin/napi-v6/darwin/**/*",
    ],
  },
  devIndicators: false,
};
export default config;
