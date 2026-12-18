import type { Metadata, Viewport } from "next";
import { JetBrains_Mono } from "next/font/google";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { profile } from "@/content/profile";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const description = `${profile.name} — ${profile.job}. 바이브코딩, 에이전틱코딩, 파이썬, SwiftUI를 다루는 개발자 프로필.`;

export const metadata: Metadata = {
  metadataBase: new URL(profile.siteUrl),
  title: {
    default: `${profile.name} | 개발자 프로필`,
    template: `%s | ${profile.name}`,
  },
  description,
  keywords: [
    "고영진",
    "바이브코딩",
    "에이전틱코딩",
    "파이썬",
    "SwiftUI",
    "개발자 포트폴리오",
  ],
  authors: [{ name: profile.name }],
  openGraph: {
    type: "profile",
    locale: "ko_KR",
    url: "/",
    siteName: `${profile.name} 개발자 프로필`,
    title: `${profile.name} | 개발자 프로필`,
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: `${profile.name} | 개발자 프로필`,
    description,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

// 첫 페인트 전에 테마 클래스를 적용해 깜빡임을 막는다 (저장값 > 시스템 설정)
const themeScript = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      suppressHydrationWarning
      className={`${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-100 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:ring-2 focus:ring-ring"
        >
          본문 바로가기
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
