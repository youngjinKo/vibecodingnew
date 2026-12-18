import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // 매 요청마다 DB·쿠키를 읽는 게시판이므로 Cache Components(정적 프리렌더 우선 모드)는 사용하지 않음
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
