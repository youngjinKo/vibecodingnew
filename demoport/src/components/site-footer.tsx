import { profile, isTodo } from "@/content/profile";
import { TodoText } from "@/components/todo-text";

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>© 2026 {profile.name}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <a
            href={`mailto:${profile.email}`}
            className="underline-offset-4 hover:text-foreground hover:underline"
          >
            {profile.email}
          </a>
          {profile.socialLinks.length === 0 || profile.socialLinks.every((l) => isTodo(l.url)) ? (
            <TodoText>SNS 링크</TodoText>
          ) : (
            profile.socialLinks.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
                {l.label}
              </a>
            ))
          )}
        </div>
      </div>
    </footer>
  );
}
