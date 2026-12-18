import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { LoginForm } from "@/components/auth-forms";
import { KakaoLoginButton } from "@/components/kakao-login-button";
import { getCurrentUser } from "@/lib/session";

const ERRORS: Record<string, string> = {
  kakao_not_configured: "카카오 로그인이 설정되지 않았습니다. .env.local 의 KAKAO_CLIENT_ID 를 확인하세요.",
  kakao_denied: "카카오 로그인이 취소되었습니다.",
  kakao_state: "잘못된 로그인 요청입니다. 다시 시도해 주세요.",
  kakao_token: "카카오 토큰 발급에 실패했습니다. 앱 키와 Redirect URI 설정을 확인하세요.",
  kakao_user: "카카오 사용자 정보를 가져오지 못했습니다.",
  kakao_unknown: "카카오 로그인 중 오류가 발생했습니다.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/posts");
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const next = typeof sp.next === "string" ? sp.next : undefined;

  return (
    <Card className="mx-auto w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-xl">로그인</CardTitle>
        <CardDescription>아이디와 비밀번호로 로그인하세요.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <LoginForm next={next} initialError={error} />
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <Separator className="flex-1" />
          또는
          <Separator className="flex-1" />
        </div>
        <KakaoLoginButton />
      </CardContent>
      <CardFooter className="justify-center text-sm text-muted-foreground">
        계정이 없으신가요?&nbsp;
        <Link href="/signup" className="font-medium text-foreground underline underline-offset-4">
          회원가입
        </Link>
      </CardFooter>
    </Card>
  );
}
