import { cn } from "@/lib/utils";

export function Section({
  id,
  eyebrow,
  title,
  description,
  className,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className={cn("py-20 sm:py-24", className)}>
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <p className="font-mono text-sm font-medium text-brand">{eyebrow}</p>
        <h2 id={headingId} className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          {title}
        </h2>
        {description && (
          <p className="mt-3 max-w-2xl text-muted-foreground">{description}</p>
        )}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}
