/** 카카오 로그인 버튼 – Route Handler(/api/auth/kakao)로 이동해 OAuth 시작 */
export function KakaoLoginButton({ label = "카카오로 로그인" }: { label?: string }) {
  return (
    <a
      href="/api/auth/kakao"
      className="flex h-8 w-full items-center justify-center gap-2 rounded-lg bg-[#FEE500] text-sm font-medium text-black/85 transition-colors hover:bg-[#FADA0A]"
    >
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 3C6.48 3 2 6.54 2 10.9c0 2.82 1.87 5.29 4.68 6.69-.2.74-.74 2.68-.85 3.1-.13.52.19.51.4.37.17-.11 2.65-1.8 3.72-2.53.67.1 1.36.15 2.05.15 5.52 0 10-3.54 10-7.9S17.52 3 12 3Z"
        />
      </svg>
      {label}
    </a>
  );
}
