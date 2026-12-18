import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { cache } from "react";
import { findUserById } from "@/lib/db";

const COOKIE_NAME = "demoboard_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7일

function getKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET 환경변수(32자 이상)를 설정하세요.");
    }
    return new TextEncoder().encode("dev-only-insecure-secret-change-me-please-0000");
  }
  return new TextEncoder().encode(secret);
}

export const SESSION_COOKIE = COOKIE_NAME;
export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE,
};

/** 서명된 세션 토큰(JWT) 생성 */
export async function signSessionToken(userId: number) {
  return new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(getKey());
}

/** 로그인 처리: 서명된 JWT를 httpOnly 쿠키에 저장 (Server Action 에서 호출) */
export async function createSession(userId: number) {
  const token = await signSessionToken(userId);
  (await cookies()).set(COOKIE_NAME, token, sessionCookieOptions);
}

export async function deleteSession() {
  (await cookies()).delete(COOKIE_NAME);
}

/** 현재 로그인한 사용자 (없으면 null) */
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ["HS256"] });
    const user = await findUserById(Number(payload.uid));
    if (!user) return null;
    return {
      id: user.id,
      nickname: user.nickname,
      username: user.username,
      provider: user.kakao_id ? ("kakao" as const) : ("local" as const),
    };
  } catch {
    return null;
  }
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;
