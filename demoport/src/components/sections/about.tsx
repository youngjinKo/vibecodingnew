import { Briefcase, Sparkles } from "lucide-react";
import { Section } from "@/components/section";
import { TodoText } from "@/components/todo-text";
import { profile } from "@/content/profile";

export function About() {
  return (
    <Section id="about" eyebrow="01. About" title="자기소개">
      <div className="grid gap-10 md:grid-cols-[1fr_18rem]">
        <div className="space-y-4 text-base leading-relaxed">
          <p>
            {profile.job}으로 일하면서 AI 도구를 활용한 <strong>바이브코딩</strong>과{" "}
            <strong>에이전틱코딩</strong>, <strong>파이썬</strong>, <strong>SwiftUI</strong> 기반
            앱 개발을 하고 있습니다.
          </p>
          <TodoText>{profile.aboutBody}</TodoText>
        </div>
        <dl className="space-y-4 rounded-xl border bg-muted/30 p-5 text-sm">
          <div className="flex gap-3">
            <Briefcase className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <div>
              <dt className="text-muted-foreground">직업</dt>
              <dd className="font-medium">{profile.job}</dd>
            </div>
          </div>
          <div className="flex gap-3">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <div>
              <dt className="text-muted-foreground">경력·이력</dt>
              <dd className="mt-1">
                <TodoText>{profile.timeline}</TodoText>
              </dd>
            </div>
          </div>
        </dl>
      </div>
    </Section>
  );
}
