import "server-only";

/**
 * 카카오 로그인 설정
 * - KAKAO_CLIENT_ID     : 카카오 디벨로퍼스 > 내 애플리케이션 > 앱 키 > REST API 키
 * - KAKAO_CLIENT_SECRET : (선택) 보안 > Client Secret 을 '사용함'으로 설정한 경우
 * - KAKAO_REDIRECT_URI  : 카카오 로그인 > Redirect URI 에 등록한 값과 동일해야 함
 */
export function getKakaoConfig() {
  const clientId = process.env.KAKAO_CLIENT_ID;
  if (!clientId) return null;
  return {
    clientId,
    clientSecret: process.env.KAKAO_CLIENT_SECRET || undefined,
    redirectUri:
      process.env.KAKAO_REDIRECT_URI || "http://localhost:3000/api/auth/kakao/callback",
  };
}

export const KAKAO_STATE_COOKIE = "kakao_oauth_state";
