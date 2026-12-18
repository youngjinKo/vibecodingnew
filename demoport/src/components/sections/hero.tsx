import { ArrowDown, Mail } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { TodoText } from "@/components/todo-text";
import { areas, profile } from "@/content/profile";
import { cn } from "@/lib/utils";

export function Hero() {
  const initial = profile.name.slice(0, 1);
  return (
    <section
      id="hero"
      aria-labelledby="hero-heading"
      className="relative overflow-hidden border-b"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-40 -z-10 mx-auto h-80 max-w-3xl rounded-full bg-brand/15 blur-3xl"
      />
      <div className="mx-auto flex max-w-5xl flex-col-reverse items-start gap-10 px-4 py-20 sm:px-6 sm:py-28 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-700">
          <p className="font-mono text-sm font-medium text-brand">안녕하세요, 저는</p>
          <h1 id="hero-heading" className="mt-3 text-5xl font-extrabold tracking-tight sm:text-6xl">
            {profile.name}
          </h1>
          <p className="mt-4 text-xl text-muted-foreground sm:text-2xl">
            {profile.taglineDraft}
          </p>
          <TodoText className="mt-2">{profile.tagline}</TodoText>

          <ul aria-label="주요 분야" className="mt-6 flex flex-wrap gap-2">
            {areas.map((a) => (
              <li
                key={a.key}
                className="rounded-full border bg-muted/50 px-3 py-1 text-sm font-medium"
              >
                {a.title}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#projects" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5")}>
              프로젝트 보기
              <ArrowDown aria-hidden />
            </a>
            <a
              href="#contact"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5")}
            >
              <Mail aria-hidden />
              연락하기
            </a>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatarUrl}
              alt={`${profile.name} 프로필 사진`}
              className="size-36 rounded-full object-cover sm:size-44"
            />
          ) : (
            <div
              role="img"
              aria-label={`${profile.name} 이니셜 아바타`}
              className="flex size-36 items-center justify-center rounded-full bg-brand text-6xl font-bold text-brand-foreground shadow-lg sm:size-44"
            >
              {initial}
            </div>
          )}
          {!profile.avatarUrl && <TodoText>프로필 사진</TodoText>}
        </div>
      </div>
    </section>
  );
}
