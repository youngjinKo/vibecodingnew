"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bomb,
  Gamepad2,
  Heart,
  Music,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { GameEngine, weaponName } from "@/game/engine";
import { MAX_POWER, type HudState } from "@/game/types";

const INITIAL_HUD: HudState = {
  state: "title",
  score: 0,
  hiScore: 0,
  lives: 3,
  bombs: 3,
  power: 1,
  shield: 0,
  level: 1,
  bossHp: null,
  muted: false,
  bgm: true,
};

const FRUITS = [
  { emoji: "🍒", name: "체리", desc: "편대 비행 · 전멸 시 P", score: 100 },
  { emoji: "🍎", name: "사과", desc: "조준 씨앗탄", score: 150 },
  { emoji: "🍓", name: "딸기", desc: "멈췄다가 돌진", score: 180 },
  { emoji: "🍌", name: "바나나", desc: "부메랑 궤도", score: 200 },
  { emoji: "🍇", name: "포도", desc: "격파 시 분열", score: 250 },
  { emoji: "🍊", name: "오렌지", desc: "과즙 링 발사", score: 300 },
  { emoji: "🍉", name: "수박", desc: "중간 보스 · 아이템 확정", score: 3000 },
  { emoji: "🍍", name: "킹 파인애플", desc: "스테이지 보스 · 3페이즈", score: 20000 },
];

const ITEMS = [
  { key: "P", color: "bg-rose-600", label: "파워업", desc: "무기 1단계 강화 (최대 5)" },
  { key: "B", color: "bg-violet-600", label: "폭탄", desc: "화면 전체 공격 +1" },
  { key: "S", color: "bg-cyan-600", label: "실드", desc: "피격 1회 방어 (최대 3)" },
  { key: "♥", color: "bg-green-600", label: "1UP", desc: "잔기 +1" },
];

const WEAPON_STEPS = [
  "트윈 샷 2발",
  "확산탄 16발",
  "와이드 28발",
  "+ 드론 2기 레이저 8발",
  "+ 유도 미사일 8발",
  "메가 블래스터 36발",
  "+ 유도 미사일 16발",
  "44발 + 드론 4기 레이저 16발",
  "+ 유도 미사일 24발",
  "MAX 유도 미사일 32발",
];

const pixel = "font-[family-name:var(--font-pixel)]";

export function GameShell() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fontVar = getComputedStyle(document.documentElement)
      .getPropertyValue("--font-pixel")
      .trim();
    const engine = new GameEngine(canvas, {
      onHud: setHud,
      fontFamily: fontVar ? `${fontVar}, monospace` : "monospace",
    });
    engineRef.current = engine;
    engine.start();
    // 개발 모드에서만 콘솔 디버깅용으로 노출 (예: __game.player.power = 10)
    if (process.env.NODE_ENV === "development") {
      (window as unknown as { __game?: GameEngine }).__game = engine;
    }
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const start = () => engineRef.current?.startGame();
  const togglePause = () => engineRef.current?.togglePause();
  const bomb = () => engineRef.current?.useBomb();
  const mute = () => engineRef.current?.toggleMute();
  const bgm = () => engineRef.current?.toggleBgm();

  const playing = hud.state === "playing" || hud.state === "paused";

  return (
    <div className="flex w-full max-w-6xl items-start justify-center gap-4">
      {/* 왼쪽: 적 정보 */}
      <aside className="hidden w-64 shrink-0 flex-col gap-4 xl:flex">
        <Card size="sm" className="bg-card/70 backdrop-blur">
          <CardHeader>
            <CardTitle className={`${pixel} text-[11px] text-amber-300`}>FRUIT INTEL</CardTitle>
            <CardDescription>과일 군단 적기 정보</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {FRUITS.map((f) => (
              <div key={f.name} className="flex items-center gap-3">
                <span className="text-2xl leading-none">{f.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{f.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{f.desc}</div>
                </div>
                <Badge variant="outline" className="tabular-nums">
                  {f.score.toLocaleString()}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </aside>

      {/* 가운데: 게임 화면 */}
      <div className="flex flex-col items-center gap-3">
        <h1 className={`${pixel} text-center text-base tracking-widest text-amber-300 drop-shadow-[0_0_12px_rgba(251,146,60,0.8)] sm:text-xl`}>
          FRUIT <span className="text-cyan-300 drop-shadow-[0_0_12px_rgba(34,211,238,0.8)]">STRIKER</span>
        </h1>

        <div className="relative aspect-[2/3] h-[min(calc(100dvh-140px),720px)] overflow-hidden rounded-xl border-2 border-indigo-900 shadow-[0_0_40px_rgba(79,243,255,0.25),0_0_90px_rgba(255,79,163,0.15)]">
          <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />
          {/* 스캔라인 */}
          <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_2px,rgba(0,0,0,0.12)_3px)]" />

          {hud.state === "title" && (
            <Overlay>
              <Card className="w-[86%] border-amber-400/30 bg-slate-950/80 text-center backdrop-blur-md">
                <CardHeader>
                  <CardTitle className={`${pixel} animate-pulse text-2xl leading-relaxed text-amber-300`}>
                    FRUIT
                    <br />
                    <span className="text-cyan-300">STRIKER</span>
                  </CardTitle>
                  <CardDescription className="text-slate-200">
                    과일 군단의 침공을 막아라! 아이템 <b className="text-rose-400">P</b>를 먹으면 무기가 강화됩니다.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center gap-4">
                  <div className="grid w-full grid-cols-2 gap-2 text-left text-xs">
                    {ITEMS.map((it) => (
                      <div key={it.key} className="flex items-center gap-2">
                        <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white shadow-[0_0_10px_currentColor] ${it.color}`}>
                          {it.key}
                        </span>
                        <span>{it.label}</span>
                      </div>
                    ))}
                  </div>
                  <Button size="lg" onClick={start} className={`${pixel} h-12 w-full bg-amber-400 text-sm text-slate-950 hover:bg-amber-300`}>
                    <Play /> START
                  </Button>
                  <p className={`${pixel} text-[9px] text-slate-400`}>PRESS ENTER / TAP START</p>
                </CardContent>
              </Card>
            </Overlay>
          )}

          {hud.state === "paused" && (
            <Overlay>
              <Card className="w-[70%] bg-slate-950/80 text-center backdrop-blur-md">
                <CardHeader>
                  <CardTitle className={`${pixel} text-xl text-cyan-300`}>PAUSE</CardTitle>
                  <CardDescription>P / ESC 키로 계속</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button onClick={togglePause} className="w-full">
                    <Play /> 계속하기
                  </Button>
                </CardContent>
              </Card>
            </Overlay>
          )}

          {hud.state === "gameover" && (
            <Overlay>
              <Card className="w-[80%] border-rose-500/30 bg-slate-950/85 text-center backdrop-blur-md">
                <CardHeader>
                  <CardTitle className={`${pixel} text-2xl text-rose-400`}>GAME OVER</CardTitle>
                  <CardDescription>STAGE {hud.level} 에서 격추되었습니다</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <StatRow label="SCORE" value={hud.score} />
                  <StatRow label="HI-SCORE" value={hud.hiScore} highlight />
                  <Button size="lg" onClick={start} className={`${pixel} mt-2 h-11 bg-amber-400 text-xs text-slate-950 hover:bg-amber-300`}>
                    <RotateCcw /> RETRY
                  </Button>
                </CardContent>
              </Card>
            </Overlay>
          )}
        </div>

        {/* 모바일 컨트롤 */}
        <div className="flex w-full items-center justify-between gap-2 lg:hidden">
          <Button variant="outline" size="lg" onClick={togglePause} disabled={!playing}>
            {hud.state === "paused" ? <Play /> : <Pause />}
          </Button>
          <Button variant="outline" size="lg" onClick={mute} aria-label="사운드 토글">
            {hud.muted ? <VolumeX /> : <Volume2 />}
          </Button>
          <div className="flex items-center gap-3 text-sm tabular-nums">
            <span className="flex items-center gap-1"><Heart className="size-4 text-rose-400" />{hud.lives}</span>
            <span className="flex items-center gap-1"><Zap className="size-4 text-amber-300" />{hud.power}</span>
          </div>
          <Button size="lg" onClick={bomb} disabled={!playing || hud.bombs <= 0} className="bg-violet-600 text-white hover:bg-violet-500">
            <Bomb /> BOMB {hud.bombs}
          </Button>
        </div>
      </div>

      {/* 오른쪽: HUD */}
      <aside className="hidden w-72 shrink-0 flex-col gap-4 lg:flex">
        <Card size="sm" className="bg-card/70 backdrop-blur">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className={`${pixel} text-[11px] text-cyan-300`}>STATUS</span>
              <Badge variant="secondary">STAGE {hud.level}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <StatRow label="SCORE" value={hud.score} />
            <StatRow label="HI-SCORE" value={hud.hiScore} highlight icon={<Trophy className="size-3.5" />} />
            <Separator />

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 font-semibold text-amber-300">
                  <Zap className="size-3.5" /> POWER Lv.{hud.power}
                </span>
                <span className="text-muted-foreground">{hud.power === MAX_POWER ? "MAX" : `${hud.power}/${MAX_POWER}`}</span>
              </div>
              <Progress value={(hud.power / MAX_POWER) * 100} className="[&_[data-slot=progress-indicator]]:bg-gradient-to-r [&_[data-slot=progress-indicator]]:from-cyan-400 [&_[data-slot=progress-indicator]]:via-violet-400 [&_[data-slot=progress-indicator]]:to-pink-400 [&_[data-slot=progress-track]]:h-2" />
              <p className={`${pixel} text-[8px] text-muted-foreground`}>{weaponName(hud.power)}</p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Stock icon={<Heart className="size-4 text-rose-400" />} label="LIFE" value={hud.lives} />
              <Stock icon={<Bomb className="size-4 text-violet-400" />} label="BOMB" value={hud.bombs} />
              <Stock icon={<Shield className="size-4 text-cyan-400" />} label="SHIELD" value={hud.shield} />
            </div>

            {hud.bossHp !== null && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-rose-400">🍍 KING PINEAPPLE</span>
                <Progress value={hud.bossHp * 100} className="[&_[data-slot=progress-indicator]]:bg-rose-500 [&_[data-slot=progress-track]]:h-2" />
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={togglePause} disabled={!playing}>
                {hud.state === "paused" ? <Play /> : <Pause />}
                {hud.state === "paused" ? "계속" : "일시정지"}
              </Button>
              <Button
                variant={hud.bgm ? "secondary" : "outline"}
                size="icon"
                onClick={bgm}
                aria-label="배경음악 토글"
                title="배경음악 (N)"
                className="size-9"
              >
                {hud.bgm ? <Music2 /> : <Music className="opacity-40" />}
              </Button>
              <Button
                variant={hud.muted ? "outline" : "secondary"}
                size="icon"
                onClick={mute}
                aria-label="전체 사운드 토글"
                title="전체 음소거 (M)"
                className="size-9"
              >
                {hud.muted ? <VolumeX className="opacity-40" /> : <Volume2 />}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card size="sm" className="bg-card/70 backdrop-blur">
          <CardHeader>
            <CardTitle className={`${pixel} text-[11px] text-rose-300`}>POWER-UP</CardTitle>
            <CardDescription>P 아이템을 먹을 때마다 무기 강화</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-1.5">
            {WEAPON_STEPS.map((w, i) => (
              <div
                key={w}
                className={`flex items-center gap-2 rounded-md px-2 py-0.5 text-xs transition-colors ${
                  hud.power === i + 1 ? "bg-amber-400/15 text-amber-200" : hud.power > i + 1 ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                <Badge variant={hud.power >= i + 1 ? "default" : "outline"} className="w-10 justify-center">
                  Lv{i + 1}
                </Badge>
                {w}
              </div>
            ))}
            <Separator className="my-1" />
            {ITEMS.slice(1).map((it) => (
              <div key={it.key} className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className={`grid size-5 place-items-center rounded-full text-[10px] font-bold text-white ${it.color}`}>{it.key}</span>
                {it.desc}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card size="sm" className="bg-card/70 backdrop-blur">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Gamepad2 className="size-4" /> 조작법
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            <Key k="←↑↓→ / WASD">이동</Key>
            <Key k="Z / Space">연사</Key>
            <Key k="X">폭탄</Key>
            <Key k="Shift">저속 이동</Key>
            <Key k="P / Esc">일시정지</Key>
            <Key k="M">전체 음소거</Key>
            <Key k="N">배경음악 끄기/켜기</Key>
            <p className="col-span-2 mt-1 text-muted-foreground">모바일: 화면을 드래그하면 이동 + 자동 연사</p>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-slate-950/50 backdrop-blur-[2px] animate-in fade-in duration-300">
      {children}
    </div>
  );
}

function StatRow({
  label,
  value,
  highlight,
  icon,
}: {
  label: string;
  value: number;
  highlight?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className={`${pixel} text-sm tabular-nums ${highlight ? "text-amber-300" : "text-foreground"}`}>
        {String(value).padStart(8, "0")}
      </span>
    </div>
  );
}

function Stock({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-lg bg-muted/50 py-2">
      {icon}
      <span className="text-[10px] text-muted-foreground">{label}</span>
      <span className={`${pixel} text-xs`}>{value}</span>
    </div>
  );
}

function Key({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <>
      <kbd className="rounded border border-b-2 border-border bg-muted px-1.5 py-0.5 font-mono text-[11px]">{k}</kbd>
      <span className="self-center text-muted-foreground">{children}</span>
    </>
  );
}
