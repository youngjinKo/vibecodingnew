import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "페이지를 찾을 수 없습니다",
};

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col items-start px-4 py-32 sm:px-6">
      <p className="font-mono text-sm font-medium text-brand">404</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight">페이지를 찾을 수 없습니다</h1>
      <p className="mt-3 text-muted-foreground">
        주소가 잘못되었거나 페이지가 이동·삭제되었을 수 있습니다.
      </p>
      <Link href="/" className={cn(buttonVariants({ size: "lg" }), "mt-8 h-11 px-5")}>
        홈으로 돌아가기
      </Link>
    </div>
  );
}
