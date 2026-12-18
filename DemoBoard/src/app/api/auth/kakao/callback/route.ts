import { NextResponse, type NextRequest } from "next/server";
import { createKakaoUser, findUserByKakaoId } from "@/lib/db";
import { getKakaoConfig, KAKAO_STATE_COOKIE } from "@/lib/kakao";
import { SESSION_COOKIE, sessionCookieOptions, signSessionToken } from "@/lib/session";

type KakaoToken = { access_token: string };
type KakaoUser = {
  id: number;
  properties?: { nickname?: string };
  kakao_account?: { profile?: { nickname?: string } };
};

function fail(request: NextRequest, code: string) {
  const res = NextResponse.redirect(new URL(`/login?error=${code}`, request.url));
  res.cookies.delete(KAKAO_STATE_COOKIE);
  return res;
}

/** 2단계: 카카오가 돌려준 인가 코드로 토큰 발급 → 사용자 정보 조회 → 로그인 */
export async function GET(request: NextRequest) {
  const config = getKakaoConfig();
  if (!config) return fail(request, "kakao_not_configured");

  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const savedState = request.cookies.get(KAKAO_STATE_COOKIE)?.value;

  if (params.get("error")) return fail(request, "kakao_denied");
  if (!code || !state || state !== savedState) return fail(request, "kakao_state");

  try {
    // 토큰 발급
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      code,
    });
    if (config.clientSecret) body.set("client_secret", config.clientSecret);

    const tokenRes = await fetch("https://kauth.kakao.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
      body,
    });
    if (!tokenRes.ok) {
      console.error("[kakao] token error", await tokenRes.text());
      return fail(request, "kakao_token");
    }
    const token = (await tokenRes.json()) as KakaoToken;

    // 사용자 정보 조회
    const meRes = await fetch("https://kapi.kakao.com/v2/user/me", {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    if (!meRes.ok) {
      console.error("[kakao] user error", await meRes.text());
      return fail(request, "kakao_user");
    }
    const me = (await meRes.json()) as KakaoUser;

    const kakaoId = String(me.id);
    const nickname =
      me.kakao_account?.profile?.nickname || me.properties?.nickname || `카카오${kakaoId.slice(-4)}`;

    // 최초 로그인 시 자동 회원가입
    const existing = await findUserByKakaoId(kakaoId);
    const userId = existing?.id ?? (await createKakaoUser(kakaoId, nickname));

    const res = NextResponse.redirect(new URL("/posts", request.url));
    res.cookies.set(SESSION_COOKIE, await signSessionToken(userId), sessionCookieOptions);
    res.cookies.delete(KAKAO_STATE_COOKIE);
    return res;
  } catch (e) {
    console.error("[kakao] unexpected error", e);
    return fail(request, "kakao_unknown");
  }
}
