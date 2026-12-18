/**
 * 사이트 콘텐츠 데이터.
 * 사용자가 제공한 정보만 실제 값으로 넣고, 나머지는 "[TODO: ...]" 자리표시자로 둔다.
 * 콘텐츠를 바꿀 때는 이 파일만 수정하면 된다.
 */

export const TODO = (label: string) => `[TODO: ${label}]`;

export const isTodo = (value: string | undefined) =>
  !value || value.startsWith("[TODO");

export const profile = {
  name: "고영진",
  email: "ygenius77@gmail.com",
  job: "공공기관 직원",
  tagline: TODO("한 줄 소개 문구 확정"),
  taglineDraft: "AI와 함께 만드는 개발자 · 공공기관 직원",
  avatarUrl: undefined as string | undefined, // [TODO: 프로필 사진 경로, 예: /profile.jpg]
  githubUrl: TODO("GitHub 프로필 URL"),
  socialLinks: [] as { label: string; url: string }[], // [TODO: LinkedIn, 블로그 등]
  aboutBody: TODO(
    "3~5문장 자기소개 — 개발을 시작한 계기, 업무와 개발의 연결점, 지향점 등",
  ),
  timeline: TODO("경력·학력·자격증 등 — 공개 범위는 본인 판단"),
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001", // [TODO: 사용할 도메인]
};

export type AreaKey = "vibe" | "agentic" | "python" | "swiftui";

export const areas: {
  key: AreaKey;
  title: string;
  subtitle: string;
  description: string;
  tags: string[];
}[] = [
  {
    key: "vibe",
    title: "바이브코딩",
    subtitle: "Vibe Coding",
    description:
      "자연어로 의도를 전달하며 AI와 함께 빠르게 프로토타입을 만드는 개발 방식",
    tags: [TODO("사용하는 도구")],
  },
  {
    key: "agentic",
    title: "에이전틱코딩",
    subtitle: "Agentic Coding",
    description:
      "AI 에이전트가 계획·구현·검증을 수행하도록 설계하고 협업하는 개발 방식",
    tags: [TODO("사용하는 도구")],
  },
  {
    key: "python",
    title: "파이썬",
    subtitle: "Python",
    description: "자동화, 데이터 처리, 백엔드 등",
    tags: [TODO("라이브러리/프레임워크")],
  },
  {
    key: "swiftui",
    title: "스위프트유아이",
    subtitle: "SwiftUI",
    description: "Apple 플랫폼용 선언형 UI 앱 개발",
    tags: [TODO("관련 기술")],
  },
];

export type Project = {
  slug: string;
  name: string;
  summary: string;
  areas: AreaKey[];
  thumbnail?: string;
  githubUrl?: string;
  demoUrl?: string;
};

/** [TODO: 프로젝트 목록 — 이름, 설명, 분야, 링크, 썸네일] */
export const projects: Project[] = [1, 2, 3].map((n) => ({
  slug: `project-${n}`,
  name: TODO(`프로젝트 ${n} 이름`),
  summary: TODO("한 줄 설명"),
  areas: [],
}));

export const navItems = [
  { href: "#about", label: "About" },
  { href: "#skills", label: "Skills" },
  { href: "#projects", label: "Projects" },
  { href: "#contact", label: "Contact" },
];
