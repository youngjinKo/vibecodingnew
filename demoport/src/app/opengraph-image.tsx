import { ImageResponse } from "next/og";

// 기본 OG 폰트에는 한글 글리프가 없어 영문 텍스트만 사용
// [TODO: 한글 폰트를 넣은 OG 이미지 또는 정적 opengraph-image.png로 교체]
export const alt = "Developer Profile — Vibe Coding · Agentic Coding · Python · SwiftUI";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#0a0a0a",
          color: "#fafafa",
        }}
      >
        <div style={{ fontSize: 32, color: "#a5b4fc" }}>Developer Profile</div>
        <div style={{ fontSize: 72, fontWeight: 700, marginTop: 16 }}>
          Vibe Coding · Agentic Coding
        </div>
        <div style={{ fontSize: 72, fontWeight: 700 }}>Python · SwiftUI</div>
      </div>
    ),
    size,
  );
}
