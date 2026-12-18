import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 정적 프로필 사이트: DB·쿠키 없이 빌드 시 프리렌더
  turbopack: {
    // 상위 폴더(C:\workAI2)에도 package-lock.json이 있어 루트를 이 프로젝트로 고정
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
