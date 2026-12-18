import { Mail } from "lucide-react";
import { Section } from "@/components/section";
import { TodoText } from "@/components/todo-text";
import { CopyEmailButton } from "@/components/copy-email-button";
import { buttonVariants } from "@/components/ui/button";
import { isTodo, profile } from "@/content/profile";
import { cn } from "@/lib/utils";

export function Contact() {
  return (
    <Section
      id="contact"
      eyebrow="04. Contact"
      title="연락하기"
      description="협업 제안, 질문, 교류 모두 환영합니다. 이메일로 편하게 연락 주세요."
      className="bg-muted/30"
    >
      <div className="rounded-2xl border bg-background p-6 sm:p-8">
        <p className="text-sm text-muted-foreground">이메일</p>
        <p className="mt-1 text-xl font-semibold break-all sm:text-2xl">{profile.email}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={`mailto:${profile.email}`}
            className={cn(buttonVariants({ size: "lg" }), "h-11 px-5")}
          >
            <Mail aria-hidden />
            메일 보내기
          </a>
          <CopyEmailButton email={profile.email} />
        </div>

        <dl className="mt-8 grid gap-4 border-t pt-6 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">GitHub</dt>
            <dd className="mt-1">
              {isTodo(profile.githubUrl) ? (
                <TodoText>{profile.githubUrl}</TodoText>
              ) : (
                <a href={profile.githubUrl} target="_blank" rel="noopener noreferrer">
                  {profile.githubUrl}
                </a>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">기타 SNS</dt>
            <dd className="mt-1">
              <TodoText>LinkedIn, 블로그 등 — 원하는 경우</TodoText>
            </dd>
          </div>
        </dl>
      </div>
    </Section>
  );
}
