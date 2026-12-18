import { ExternalLink, FolderGit2, ImageIcon } from "lucide-react";
import { Section } from "@/components/section";
import { TodoText } from "@/components/todo-text";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { areas, isTodo, projects } from "@/content/profile";

const areaTitle = Object.fromEntries(areas.map((a) => [a.key, a.title]));

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
    >
      {children}
      <ExternalLink className="size-3.5" aria-hidden />
      <span className="sr-only">(새 탭에서 열림)</span>
    </a>
  );
}

export function Projects() {
  return (
    <Section
      id="projects"
      eyebrow="03. Projects"
      title="프로젝트"
      description="바이브코딩·에이전틱코딩·파이썬·SwiftUI로 만든 결과물입니다."
    >
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <li key={p.slug}>
            <Card className="h-full">
              <div className="flex aspect-video items-center justify-center bg-muted text-muted-foreground">
                {p.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.thumbnail} alt="" className="size-full object-cover" />
                ) : (
                  <ImageIcon className="size-8" aria-label="썸네일 준비 중" />
                )}
              </div>
              <CardHeader>
                <CardTitle className="flex items-start gap-2 text-base font-semibold">
                  <FolderGit2 className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                  <h3>{isTodo(p.name) ? <TodoText>{p.name}</TodoText> : p.name}</h3>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                {isTodo(p.summary) ? (
                  <TodoText>{p.summary}</TodoText>
                ) : (
                  <p className="text-muted-foreground">{p.summary}</p>
                )}
                <ul aria-label="분야" className="flex flex-wrap gap-1.5">
                  {p.areas.length === 0 ? (
                    <li>
                      <TodoText>분야 태그</TodoText>
                    </li>
                  ) : (
                    p.areas.map((a) => (
                      <li key={a}>
                        <Badge variant="outline">{areaTitle[a]}</Badge>
                      </li>
                    ))
                  )}
                </ul>
              </CardContent>
              <CardFooter className="gap-4 border-t py-3">
                {p.githubUrl && <ExtLink href={p.githubUrl}>GitHub</ExtLink>}
                {p.demoUrl && <ExtLink href={p.demoUrl}>데모</ExtLink>}
                {!p.githubUrl && !p.demoUrl && <TodoText>링크 (GitHub / 데모)</TodoText>}
              </CardFooter>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}
