import { GameShell } from "@/components/game/game-shell";

export default function Home() {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,#2a1458_0%,transparent_60%),radial-gradient(ellipse_at_bottom,#0b3a4a_0%,transparent_55%)] bg-background p-3">
      <GameShell />
    </main>
  );
}
