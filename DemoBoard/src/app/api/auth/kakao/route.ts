import { NextResponse, type NextRequest } from "next/server";
import { getKakaoConfig, KAKAO_STATE_COOKIE } from "@/lib/kakao";

/** 1단계: 카카오 인가 페이지로 이동 */
export async function GET(request: NextRequest) {
  const config = getKakaoConfig();
  if (!config) {
    return NextResponse.redirect(new URL("/login?error=kakao_not_configured", request.url));
  }

  const state = crypto.randomUUID();
  const url = new URL("https://kauth.kakao.com/oauth/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("state", state);

  const res = NextResponse.redirect(url);
  res.cookies.set(KAKAO_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });
  return res;
}
