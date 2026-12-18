import { Bot, Code2, Smartphone, Wand2 } from "lucide-react";
import { Section } from "@/components/section";
import { TodoText } from "@/components/todo-text";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { areas, isTodo, type AreaKey } from "@/content/profile";

const icons: Record<AreaKey, typeof Bot> = {
  vibe: Wand2,
  agentic: Bot,
  python: Code2,
  swiftui: Smartphone,
};

export function Skills() {
  return (
    <Section
      id="skills"
      eyebrow="02. Skills"
      title="주요 분야"
      description="숙련도 수치 대신, 각 분야에서 무엇을 하는지와 결과물로 보여드립니다."
      className="bg-muted/30"
    >
      <ul className="grid gap-4 sm:grid-cols-2">
        {areas.map((area) => {
          const Icon = icons[area.key];
          return (
            <li key={area.key}>
              <Card className="h-full [--card-spacing:--spacing(6)]">
                <CardHeader>
                  <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
                    <Icon className="size-5" aria-hidden />
                  </div>
                  <CardTitle className="text-lg font-semibold">
                    <h3>
                      {area.title}{" "}
                      <span className="font-mono text-sm font-normal text-muted-foreground">
                        {area.subtitle}
                      </span>
                    </h3>
                  </CardTitle>
                  <CardDescription className="text-sm">{area.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul aria-label={`${area.title} 세부 기술`} className="flex flex-wrap gap-2">
                    {area.tags.map((tag) => (
                      <li key={tag}>
                        {isTodo(tag) ? <TodoText>{tag}</TodoText> : <Badge variant="secondary">{tag}</Badge>}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
