import { cn } from "@/lib/utils";

/** 아직 채워지지 않은 콘텐츠 자리표시자. 화면에서 눈에 띄게 표시한다. */
export function TodoText({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const text = String(children).replace(/^\[TODO:\s*/, "").replace(/\]$/, "");
  return (
    <span
      className={cn(
        "inline-block rounded border border-dashed border-amber-500/60 bg-amber-500/10 px-1.5 py-0.5 font-mono text-xs text-amber-800 dark:text-amber-300",
        className,
      )}
    >
      TODO: {text}
    </span>
  );
}
