import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { logout } from "@/lib/actions";
import { getCurrentUser } from "@/lib/session";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
        <Link href="/posts" className="flex items-center gap-2 font-semibold">
          <MessageSquareText className="size-5" />
          DemoBoard
        </Link>

        <nav className="flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden items-center gap-2 text-sm sm:flex">
                {user.provider === "kakao" && (
                  <Badge className="bg-[#FEE500] text-black hover:bg-[#FEE500]">카카오</Badge>
                )}
                <strong>{user.nickname}</strong>님
              </span>
              <form action={logout}>
                <Button type="submit" variant="outline" size="sm">
                  로그아웃
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                로그인
              </Link>
              <Link href="/signup" className={buttonVariants({ size: "sm" })}>
                회원가입
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
