import type { FruitKind, ItemKind } from "./types";

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
export const SPRITE_SCALE = 2;

export const FRUIT_DEF: Record<
  FruitKind,
  { r: number; hp: number; score: number; juice: string; juice2: string }
> = {
  cherry: { r: 12, hp: 1, score: 100, juice: "#dc2626", juice2: "#fca5a5" },
  apple: { r: 16, hp: 5, score: 150, juice: "#ef4444", juice2: "#fef3c7" },
  orange: { r: 19, hp: 14, score: 300, juice: "#fb923c", juice2: "#fed7aa" },
  banana: { r: 16, hp: 3, score: 200, juice: "#fde047", juice2: "#fef9c3" },
  grape: { r: 19, hp: 10, score: 250, juice: "#9333ea", juice2: "#d8b4fe" },
  minigrape: { r: 9, hp: 1, score: 50, juice: "#a855f7", juice2: "#e9d5ff" },
  strawberry: { r: 15, hp: 3, score: 180, juice: "#f43f5e", juice2: "#fde68a" },
  watermelon: { r: 42, hp: 400, score: 3000, juice: "#f43f5e", juice2: "#22c55e" },
  pineapple: { r: 66, hp: 4200, score: 20000, juice: "#facc15", juice2: "#22c55e" },
};

export const ITEM_COLOR: Record<ItemKind, string> = {
  P: "#e11d48",
  B: "#7c3aed",
  S: "#0891b2",
  H: "#16a34a",
};

/** 오프스크린 캔버스에 미리 그려두는 스프라이트 (중심 기준) */
export function makeSprite(w: number, h: number, draw: (g: G) => void) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * SPRITE_SCALE);
  c.height = Math.ceil(h * SPRITE_SCALE);
  const g = c.getContext("2d")!;
  g.scale(SPRITE_SCALE, SPRITE_SCALE);
  g.translate(w / 2, h / 2);
  draw(g);
  return c;
}

export function blit(ctx: G, s: HTMLCanvasElement, x: number, y: number) {
  const w = s.width / SPRITE_SCALE;
  const h = s.height / SPRITE_SCALE;
  ctx.drawImage(s, x - w / 2, y - h / 2, w, h);
}

/* ------------------------------------------------------------------ */
/* 공통 파츠                                                           */
/* ------------------------------------------------------------------ */

function radial(g: G, r: number, c0: string, c1: string, c2: string) {
  const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.08, 0, 0, r * 1.1);
  gr.addColorStop(0, c0);
  gr.addColorStop(0.5, c1);
  gr.addColorStop(1, c2);
  return gr;
}

function highlight(g: G, x: number, y: number, r: number) {
  g.fillStyle = "rgba(255,255,255,0.55)";
  g.beginPath();
  g.ellipse(x, y, r, r * 0.58, -0.6, 0, TAU);
  g.fill();
}

function leaf(g: G, x: number, y: number, len: number, rot: number) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  const gr = g.createLinearGradient(0, -len * 0.3, 0, len * 0.3);
  gr.addColorStop(0, "#86efac");
  gr.addColorStop(1, "#15803d");
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.5, -len * 0.45, len, 0);
  g.quadraticCurveTo(len * 0.5, len * 0.45, 0, 0);
  g.fill();
  g.strokeStyle = "rgba(20,83,45,0.6)";
  g.lineWidth = Math.max(0.6, len * 0.05);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(len * 0.85, 0);
  g.stroke();
  g.restore();
}

/** 화난 얼굴 (s = 크기 기준 반지름) */
export function drawFace(g: G, s: number, y: number, mouthOpen = 0) {
  const ex = s * 0.32;
  const er = s * 0.16;
  for (const side of [-1, 1]) {
    g.fillStyle = "#fff";
    g.beginPath();
    g.ellipse(side * ex, y, er, er * 1.15, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#1a0b0b";
    g.beginPath();
    g.arc(side * ex - side * er * 0.15, y + er * 0.25, er * 0.58, 0, TAU);
    g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(side * ex - side * er * 0.3, y + er * 0.05, er * 0.18, 0, TAU);
    g.fill();
    g.strokeStyle = "#2b0d0d";
    g.lineWidth = Math.max(1, s * 0.09);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(side * (ex + er * 1.2), y - er * 1.6);
    g.lineTo(side * (ex - er * 1.0), y - er * 0.75);
    g.stroke();
  }
  if (mouthOpen > 0) {
    g.fillStyle = "#3b0a0a";
    g.beginPath();
    g.ellipse(0, y + s * 0.5, s * 0.22, s * 0.08 + s * 0.14 * mouthOpen, 0, 0, TAU);
    g.fill();
    g.fillStyle = `rgba(255,120,40,${0.5 + mouthOpen * 0.5})`;
    g.beginPath();
    g.ellipse(0, y + s * 0.53, s * 0.12, s * 0.04 + s * 0.07 * mouthOpen, 0, 0, TAU);
    g.fill();
  } else {
    g.strokeStyle = "#2b0d0d";
    g.lineWidth = Math.max(1, s * 0.07);
    g.beginPath();
    g.arc(0, y + s * 0.55, s * 0.18, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
  }
}

/* ------------------------------------------------------------------ */
/* 과일 적기                                                           */
/* ------------------------------------------------------------------ */

function apple(g: G, r: number) {
  g.fillStyle = radial(g, r, "#ff9a9a", "#e11d2e", "#6b0612");
  g.beginPath();
  g.moveTo(0, -r * 0.7);
  g.bezierCurveTo(r * 0.6, -r * 1.15, r * 1.15, -r * 0.6, r, r * 0.15);
  g.bezierCurveTo(r * 0.9, r * 0.85, r * 0.35, r * 1.05, 0, r * 0.85);
  g.bezierCurveTo(-r * 0.35, r * 1.05, -r * 0.9, r * 0.85, -r, r * 0.15);
  g.bezierCurveTo(-r * 1.15, -r * 0.6, -r * 0.6, -r * 1.15, 0, -r * 0.7);
  g.fill();
  g.strokeStyle = "#5b3a1a";
  g.lineWidth = r * 0.14;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(0, -r * 0.62);
  g.quadraticCurveTo(r * 0.05, -r * 1.0, r * 0.2, -r * 1.15);
  g.stroke();
  leaf(g, r * 0.18, -r * 0.95, r * 0.6, -0.5);
  highlight(g, -r * 0.45, -r * 0.3, r * 0.22);
  drawFace(g, r, r * 0.08);
}

function orange(g: G, r: number) {
  g.fillStyle = radial(g, r, "#ffe3c2", "#f97316", "#8a2c0b");
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  g.fillStyle = "rgba(124,45,18,0.28)";
  for (let i = 0; i < 46; i++) {
    const a = i * 2.399;
    const d = Math.sqrt(i / 46) * r * 0.92;
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.035, 0, TAU);
    g.fill();
  }
  g.fillStyle = "#4d7c0f";
  g.beginPath();
  g.arc(0, -r * 0.92, r * 0.1, 0, TAU);
  g.fill();
  leaf(g, r * 0.05, -r * 0.95, r * 0.6, -0.35);
  highlight(g, -r * 0.45, -r * 0.42, r * 0.22);
  drawFace(g, r * 0.95, r * 0.02);
}

function cherry(g: G, r: number) {
  const balls: [number, number][] = [
    [-r * 0.45, r * 0.35],
    [r * 0.45, r * 0.48],
  ];
  g.strokeStyle = "#4d7c0f";
  g.lineWidth = r * 0.12;
  g.lineCap = "round";
  for (const [bx, by] of balls) {
    g.beginPath();
    g.moveTo(bx, by - r * 0.4);
    g.quadraticCurveTo(bx * 0.3, -r * 0.4, r * 0.1, -r * 1.0);
    g.stroke();
  }
  leaf(g, r * 0.1, -r * 1.0, r * 0.65, -0.2);
  const br = r * 0.52;
  for (const [bx, by] of balls) {
    g.save();
    g.translate(bx, by);
    g.fillStyle = radial(g, br, "#ff8a8a", "#dc2626", "#5f0a0a");
    g.beginPath();
    g.arc(0, 0, br, 0, TAU);
    g.fill();
    highlight(g, -br * 0.4, -br * 0.4, br * 0.25);
    drawFace(g, br, br * 0.05);
    g.restore();
  }
}

function banana(g: G, r: number) {
  const gr = g.createLinearGradient(0, -r * 0.2, 0, r * 0.8);
  gr.addColorStop(0, "#fff7a8");
  gr.addColorStop(0.5, "#facc15");
  gr.addColorStop(1, "#a16207");
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, -r * 0.9, r * 1.6, Math.PI * 0.2, Math.PI * 0.8);
  g.arc(0, -r * 1.5, r * 1.6, Math.PI * 0.75, Math.PI * 0.25, true);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(161,98,7,0.6)";
  g.lineWidth = r * 0.06;
  g.beginPath();
  g.arc(0, -r * 1.2, r * 1.6, Math.PI * 0.27, Math.PI * 0.73);
  g.stroke();
  g.fillStyle = "#422006";
  g.beginPath();
  g.arc(r * 1.26, r * 0.02, r * 0.12, 0, TAU);
  g.arc(-r * 1.26, r * 0.02, r * 0.12, 0, TAU);
  g.fill();
  drawFace(g, r * 0.5, r * 0.38);
}

function grape(g: G, r: number) {
  g.strokeStyle = "#65a30d";
  g.lineWidth = r * 0.1;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(0, -r * 0.55);
  g.lineTo(0, -r * 1.0);
  g.stroke();
  leaf(g, 0, -r * 0.85, r * 0.6, -0.4);
  const gr = r * 0.37;
  const s = r * 0.62;
  const pts: [number, number][] = [
    [-s, -r * 0.42],
    [0, -r * 0.48],
    [s, -r * 0.42],
    [-s * 0.5, r * 0.1],
    [s * 0.5, r * 0.1],
    [0, r * 0.62],
  ];
  for (const [x, y] of pts) {
    g.save();
    g.translate(x, y);
    g.fillStyle = radial(g, gr, "#e9d5ff", "#7e22ce", "#3b0764");
    g.beginPath();
    g.arc(0, 0, gr, 0, TAU);
    g.fill();
    highlight(g, -gr * 0.35, -gr * 0.4, gr * 0.25);
    g.restore();
  }
  drawFace(g, r * 0.8, 0);
}

function minigrape(g: G, r: number) {
  g.fillStyle = radial(g, r, "#f3e8ff", "#9333ea", "#3b0764");
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  highlight(g, -r * 0.4, -r * 0.4, r * 0.25);
  drawFace(g, r, r * 0.05);
}

function strawberry(g: G, r: number) {
  g.fillStyle = radial(g, r, "#fecdd3", "#e11d48", "#7f1d1d");
  g.beginPath();
  g.moveTo(0, r * 1.05);
  g.bezierCurveTo(-r * 0.9, r * 0.45, -r * 1.15, -r * 0.6, -r * 0.5, -r * 0.8);
  g.quadraticCurveTo(0, -r * 0.95, r * 0.5, -r * 0.8);
  g.bezierCurveTo(r * 1.15, -r * 0.6, r * 0.9, r * 0.45, 0, r * 1.05);
  g.fill();
  g.fillStyle = "#fde68a";
  for (let yy = -0.5; yy <= 0.8; yy += 0.28) {
    const half = (1 - Math.abs(yy - 0.05) * 0.8) * 0.8;
    for (let xx = -half; xx <= half; xx += 0.3) {
      const ox = (Math.round(yy * 10) % 2) * 0.12;
      g.beginPath();
      g.ellipse((xx + ox) * r, yy * r, r * 0.04, r * 0.07, 0, 0, TAU);
      g.fill();
    }
  }
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.55;
    leaf(g, 0, -r * 0.78, r * 0.5, a + Math.PI / 2 - Math.PI / 2);
  }
  highlight(g, -r * 0.45, -r * 0.35, r * 0.18);
  drawFace(g, r * 0.85, -r * 0.02);
}

function watermelon(g: G, r: number) {
  const rx = r * 1.05;
  const ry = r * 0.88;
  g.fillStyle = radial(g, r, "#bbf7d0", "#16a34a", "#052e16");
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, TAU);
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = "rgba(5,46,22,0.85)";
  g.lineWidth = r * 0.12;
  for (let i = -3; i <= 3; i++) {
    const x = i * r * 0.32;
    g.beginPath();
    g.moveTo(x, -ry);
    g.bezierCurveTo(x + r * 0.18, -ry * 0.4, x - r * 0.18, ry * 0.4, x, ry);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = "rgba(255,255,255,0.15)";
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(0, 0, rx - 2, ry - 2, 0, 0, TAU);
  g.stroke();
  g.strokeStyle = "#3f6212";
  g.lineWidth = r * 0.07;
  g.beginPath();
  g.moveTo(0, -ry);
  g.quadraticCurveTo(r * 0.15, -ry - r * 0.2, r * 0.05, -ry - r * 0.28);
  g.stroke();
  highlight(g, -rx * 0.45, -ry * 0.5, r * 0.25);
  drawFace(g, r * 0.75, r * 0.05);
}

/** 보스 파인애플 몸통 (얼굴은 동적으로 그림) */
function pineappleBody(g: G, r: number) {
  const cy = r * 0.12;
  // 왕관 잎사귀
  for (let pass = 0; pass < 2; pass++) {
    for (let i = -3; i <= 3; i++) {
      if ((Math.abs(i) % 2 === 1) !== (pass === 0)) continue;
      const a = i * 0.3;
      const len = r * (0.72 - Math.abs(i) * 0.07);
      g.save();
      g.translate(i * r * 0.07, -r * 0.6);
      g.rotate(a);
      const gr = g.createLinearGradient(0, 0, 0, -len);
      gr.addColorStop(0, pass === 0 ? "#14532d" : "#166534");
      gr.addColorStop(1, pass === 0 ? "#4ade80" : "#86efac");
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(-r * 0.1, 0);
      g.quadraticCurveTo(-r * 0.08, -len * 0.6, 0, -len);
      g.quadraticCurveTo(r * 0.08, -len * 0.6, r * 0.1, 0);
      g.fill();
      g.restore();
    }
  }
  const rx = r * 0.74;
  const ry = r * 0.82;
  const gr = g.createRadialGradient(-rx * 0.3, cy - ry * 0.35, r * 0.1, 0, cy, r);
  gr.addColorStop(0, "#fef3c7");
  gr.addColorStop(0.45, "#f59e0b");
  gr.addColorStop(1, "#78350f");
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(0, cy, rx, ry, 0, 0, TAU);
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = "rgba(120,53,15,0.75)";
  g.lineWidth = 2.5;
  const step = r * 0.24;
  for (let k = -8; k <= 8; k++) {
    g.beginPath();
    g.moveTo(k * step - r, cy - r);
    g.lineTo(k * step + r, cy + r);
    g.stroke();
    g.beginPath();
    g.moveTo(k * step + r, cy - r);
    g.lineTo(k * step - r, cy + r);
    g.stroke();
  }
  g.fillStyle = "rgba(254,243,199,0.55)";
  for (let a = -6; a <= 6; a++) {
    for (let b = -6; b <= 6; b++) {
      const x = (a + b) * step * 0.5;
      const y = cy + (b - a) * step * 0.5;
      g.beginPath();
      g.arc(x, y, 1.6, 0, TAU);
      g.fill();
    }
  }
  g.restore();
  highlight(g, -rx * 0.45, cy - ry * 0.45, r * 0.18);
}

/* ------------------------------------------------------------------ */
/* 탄환 / 구름                                                         */
/* ------------------------------------------------------------------ */

/** 파워 레벨(1~10)별 탄 색상: 하늘 → 보라 → 분홍 → 주황 → 금색 */
export const SHOT_COLORS = [
  "#38bdf8",
  "#38bdf8",
  "#22d3ee",
  "#a78bfa",
  "#e879f9",
  "#f472b6",
  "#fb7185",
  "#fb923c",
  "#fbbf24",
  "#facc15",
  "#fef08a",
];

function shotSprite(color: string) {
  return makeSprite(14, 30, (g) => {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 14);
    gr.addColorStop(0, color);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.save();
    g.scale(0.5, 1);
    g.beginPath();
    g.arc(0, 0, 14, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = "#fff";
    g.beginPath();
    g.ellipse(0, -1, 2.4, 9, 0, 0, TAU);
    g.fill();
  });
}

export interface Sprites {
  fruit: Record<Exclude<FruitKind, "pineapple">, HTMLCanvasElement>;
  pineapple: HTMLCanvasElement;
  shots: HTMLCanvasElement[];
  laser: HTMLCanvasElement;
  seed: HTMLCanvasElement;
  juice: HTMLCanvasElement;
  leaf: HTMLCanvasElement;
  cloud: HTMLCanvasElement;
}

export function buildSprites(): Sprites {
  const fruitSprite = (kind: FruitKind, fn: (g: G, r: number) => void, box = 3) => {
    const r = FRUIT_DEF[kind].r;
    return makeSprite(r * box, r * box, (g) => fn(g, r));
  };
  return {
    fruit: {
      cherry: fruitSprite("cherry", cherry),
      apple: fruitSprite("apple", apple),
      orange: fruitSprite("orange", orange),
      banana: fruitSprite("banana", banana),
      grape: fruitSprite("grape", grape),
      minigrape: fruitSprite("minigrape", minigrape),
      strawberry: fruitSprite("strawberry", strawberry),
      watermelon: fruitSprite("watermelon", watermelon, 2.6),
    },
    pineapple: fruitSprite("pineapple", pineappleBody, 2.8),
    shots: SHOT_COLORS.map(shotSprite),
    laser: makeSprite(14, 40, (g) => {
      const gr = g.createLinearGradient(-7, 0, 7, 0);
      gr.addColorStop(0, "rgba(52,211,153,0)");
      gr.addColorStop(0.5, "rgba(52,211,153,0.9)");
      gr.addColorStop(1, "rgba(52,211,153,0)");
      g.fillStyle = gr;
      g.fillRect(-7, -20, 14, 40);
      g.fillStyle = "#ecfdf5";
      g.fillRect(-1.5, -18, 3, 36);
    }),
    seed: makeSprite(22, 22, (g) => {
      const gr = g.createRadialGradient(0, 0, 2, 0, 0, 11);
      gr.addColorStop(0, "rgba(255,80,170,1)");
      gr.addColorStop(0.55, "rgba(255,45,149,0.55)");
      gr.addColorStop(1, "rgba(255,45,149,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, 11, 0, TAU);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(0, 0, 4.6, 0, TAU);
      g.fill();
      g.fillStyle = "#3b1d0e";
      g.beginPath();
      g.ellipse(0, 0, 2.4, 3.4, 0, 0, TAU);
      g.fill();
    }),
    juice: makeSprite(24, 24, (g) => {
      const gr = g.createRadialGradient(0, 0, 1, 0, 0, 12);
      gr.addColorStop(0, "#ffffff");
      gr.addColorStop(0.35, "#fdba74");
      gr.addColorStop(0.7, "rgba(249,115,22,0.55)");
      gr.addColorStop(1, "rgba(249,115,22,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, 12, 0, TAU);
      g.fill();
    }),
    leaf: makeSprite(16, 30, (g) => {
      g.fillStyle = "rgba(74,222,128,0.35)";
      g.beginPath();
      g.ellipse(0, 0, 7, 14, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#bbf7d0";
      g.beginPath();
      g.moveTo(0, -13);
      g.quadraticCurveTo(5, 0, 0, 13);
      g.quadraticCurveTo(-5, 0, 0, -13);
      g.fill();
      g.strokeStyle = "#15803d";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, -11);
      g.lineTo(0, 11);
      g.stroke();
    }),
    cloud: makeSprite(260, 170, (g) => {
      const puffs: [number, number, number][] = [
        [-70, 10, 55],
        [-20, -20, 65],
        [40, -5, 60],
        [85, 20, 42],
        [10, 30, 55],
        [-60, 40, 38],
      ];
      for (const [x, y, r] of puffs) {
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, "rgba(255,255,255,0.55)");
        gr.addColorStop(0.6, "rgba(255,255,255,0.25)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      }
    }),
  };
}

/* ------------------------------------------------------------------ */
/* 내 비행기: 스텔스 델타윙 전투기 (매 프레임 동적 렌더)                    */
/* ------------------------------------------------------------------ */

export function drawJet(
  g: G,
  x: number,
  y: number,
  bank: number,
  t: number,
  power: number,
  opts: { shadow?: boolean; scale?: number; firing?: boolean } = {},
) {
  const { shadow = false, scale = 1, firing = false } = opts;
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);

  if (shadow) {
    g.fillStyle = "rgba(0,0,0,0.28)";
    g.beginPath();
    jetSilhouette(g);
    g.fill();
    g.restore();
    return;
  }

  // 파워 오라
  if (power >= 3) {
    const auraCol =
      power >= 10
        ? "254,240,138"
        : power >= 8
          ? "251,191,36"
          : power >= 5
            ? "236,72,153"
            : power >= 4
              ? "167,139,250"
              : "34,211,238";
    const pulse = 0.25 + Math.sin(t * 6) * 0.08;
    const ag = g.createRadialGradient(0, 0, 6, 0, 0, 46);
    ag.addColorStop(0, `rgba(${auraCol},${pulse})`);
    ag.addColorStop(1, `rgba(${auraCol},0)`);
    g.fillStyle = ag;
    g.beginPath();
    g.arc(0, 0, 46, 0, TAU);
    g.fill();
  }

  // 애프터버너
  g.save();
  g.globalCompositeOperation = "lighter";
  for (const side of [-1, 1]) {
    const ex = side * 4.6;
    const L = 16 + Math.sin(t * 47 + side * 2) * 3 + Math.random() * 4 + (firing ? 3 : 0);
    const og = g.createLinearGradient(0, 27, 0, 27 + L * 1.5);
    og.addColorStop(0, "rgba(56,189,248,0.95)");
    og.addColorStop(0.5, "rgba(99,102,241,0.55)");
    og.addColorStop(1, "rgba(168,85,247,0)");
    g.fillStyle = og;
    g.beginPath();
    g.moveTo(ex - 4, 27);
    g.quadraticCurveTo(ex, 27 + L * 1.6, ex + 4, 27);
    g.fill();
    const ig = g.createLinearGradient(0, 27, 0, 27 + L);
    ig.addColorStop(0, "#ffffff");
    ig.addColorStop(0.6, "rgba(165,243,252,0.8)");
    ig.addColorStop(1, "rgba(165,243,252,0)");
    g.fillStyle = ig;
    g.beginPath();
    g.moveTo(ex - 2, 27);
    g.quadraticCurveTo(ex, 27 + L, ex + 2, 27);
    g.fill();
  }
  g.restore();

  // 날개 (기울기에 따라 좌우 원근)
  for (const side of [-1, 1]) {
    const k = 1 - side * bank * 0.28;
    const shade = side * bank;
    g.save();
    g.scale(k, 1);
    // 꼬리날개
    g.fillStyle = shade > 0 ? "#334155" : "#475569";
    g.beginPath();
    g.moveTo(side * 6, 12);
    g.lineTo(side * 17, 26);
    g.lineTo(side * 15, 30);
    g.lineTo(side * 5, 27);
    g.closePath();
    g.fill();
    // 주날개
    const wg = g.createLinearGradient(side * 4, 0, side * 31, 0);
    wg.addColorStop(0, shade > 0 ? "#94a3b8" : "#f1f5f9");
    wg.addColorStop(0.55, shade > 0 ? "#475569" : "#94a3b8");
    wg.addColorStop(1, "#1e293b");
    g.fillStyle = wg;
    g.beginPath();
    g.moveTo(side * 4, -12);
    g.lineTo(side * 31, 12);
    g.lineTo(side * 31, 18);
    g.lineTo(side * 9, 17);
    g.closePath();
    g.fill();
    // 날개 패널 라인
    g.strokeStyle = "rgba(15,23,42,0.45)";
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(side * 10, -2);
    g.lineTo(side * 22, 13);
    g.stroke();
    // 붉은 윙팁 스트라이프
    g.fillStyle = "#f43f5e";
    g.beginPath();
    g.moveTo(side * 26, 7.5);
    g.lineTo(side * 31, 12);
    g.lineTo(side * 31, 14.5);
    g.lineTo(side * 25, 9);
    g.closePath();
    g.fill();
    // 카나드
    g.fillStyle = "#64748b";
    g.beginPath();
    g.moveTo(side * 4, -21);
    g.lineTo(side * 13, -12);
    g.lineTo(side * 12, -10);
    g.lineTo(side * 4, -12);
    g.closePath();
    g.fill();
    // 네온 리딩엣지
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = "rgba(34,211,238,0.35)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(side * 5, -11);
    g.lineTo(side * 30, 11.5);
    g.stroke();
    g.strokeStyle = "#67e8f9";
    g.lineWidth = 1.3;
    g.stroke();
    g.restore();
    g.restore();
  }

  // 동체
  const fg = g.createLinearGradient(-8, 0, 8, 0);
  fg.addColorStop(0, "#334155");
  fg.addColorStop(0.45 - bank * 0.2, "#f8fafc");
  fg.addColorStop(1, "#334155");
  g.fillStyle = fg;
  g.beginPath();
  g.moveTo(0, -38);
  g.quadraticCurveTo(6.5, -24, 7, -6);
  g.lineTo(8, 22);
  g.lineTo(4, 28);
  g.lineTo(-4, 28);
  g.lineTo(-8, 22);
  g.lineTo(-7, -6);
  g.quadraticCurveTo(-6.5, -24, 0, -38);
  g.fill();
  // 노즈 콘
  g.fillStyle = "#1e293b";
  g.beginPath();
  g.moveTo(0, -38);
  g.quadraticCurveTo(2.6, -33, 3, -29);
  g.lineTo(-3, -29);
  g.quadraticCurveTo(-2.6, -33, 0, -38);
  g.fill();
  // 인테이크
  g.fillStyle = "#0f172a";
  g.fillRect(-8.6, -2, 2.4, 9);
  g.fillRect(6.2, -2, 2.4, 9);
  // 엔진 노즐
  g.fillStyle = "#475569";
  g.fillRect(-7.6, 24, 6, 4.5);
  g.fillRect(1.6, 24, 6, 4.5);
  g.fillStyle = "#0ea5e9";
  g.fillRect(-6.6, 27.5, 4, 1.5);
  g.fillRect(2.6, 27.5, 4, 1.5);
  // 척추 라인
  g.fillStyle = "#22d3ee";
  g.fillRect(-0.6, 0, 1.2, 20);

  // 캐노피
  const cg = g.createLinearGradient(0, -24, 0, -6);
  cg.addColorStop(0, "#cffafe");
  cg.addColorStop(0.4, "#0891b2");
  cg.addColorStop(1, "#1e1b4b");
  g.fillStyle = cg;
  g.beginPath();
  g.ellipse(bank * -0.8, -14, 3.7, 9, 0, 0, TAU);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.85)";
  g.lineWidth = 1;
  g.beginPath();
  g.ellipse(bank * -0.8 - 1, -16, 1.4, 4.5, 0, Math.PI * 1.1, Math.PI * 1.7);
  g.stroke();

  // 항법등
  const blink = Math.sin(t * 8) > 0;
  g.save();
  g.globalCompositeOperation = "lighter";
  const navs: [number, string][] = [
    [-30 * (1 + bank * 0.28), blink ? "rgba(239,68,68,1)" : "rgba(239,68,68,0.3)"],
    [30 * (1 - bank * 0.28), !blink ? "rgba(34,197,94,1)" : "rgba(34,197,94,0.3)"],
  ];
  for (const [nx, col] of navs) {
    const ng = g.createRadialGradient(nx, 16, 0, nx, 16, 6);
    ng.addColorStop(0, col);
    ng.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = ng;
    g.beginPath();
    g.arc(nx, 16, 6, 0, TAU);
    g.fill();
  }
  g.restore();
  g.restore();
}

function jetSilhouette(g: G) {
  g.moveTo(0, -38);
  g.lineTo(4, -21);
  g.lineTo(13, -12);
  g.lineTo(7, -9);
  g.lineTo(31, 12);
  g.lineTo(31, 18);
  g.lineTo(9, 17);
  g.lineTo(17, 26);
  g.lineTo(15, 30);
  g.lineTo(-15, 30);
  g.lineTo(-17, 26);
  g.lineTo(-9, 17);
  g.lineTo(-31, 18);
  g.lineTo(-31, 12);
  g.lineTo(-7, -9);
  g.lineTo(-13, -12);
  g.lineTo(-4, -21);
  g.closePath();
}

/** 파워 4 이상에서 따라다니는 옵션 드론 */
export function drawDrone(g: G, x: number, y: number, t: number) {
  g.save();
  g.translate(x, y);
  g.globalCompositeOperation = "lighter";
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, 16);
  gl.addColorStop(0, "rgba(52,211,153,0.7)");
  gl.addColorStop(1, "rgba(52,211,153,0)");
  g.fillStyle = gl;
  g.beginPath();
  g.arc(0, 0, 16, 0, TAU);
  g.fill();
  g.globalCompositeOperation = "source-over";
  g.fillStyle = "#0f172a";
  g.beginPath();
  g.arc(0, 0, 6.5, 0, TAU);
  g.fill();
  g.fillStyle = "#6ee7b7";
  g.beginPath();
  g.arc(0, 0, 3, 0, TAU);
  g.fill();
  g.strokeStyle = "#a7f3d0";
  g.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const a = t * 5 + (i * TAU) / 3;
    g.beginPath();
    g.arc(0, 0, 9.5, a, a + 1.1);
    g.stroke();
  }
  g.restore();
}

/** 아이템 캡슐 */
export function drawItem(g: G, kind: ItemKind, x: number, y: number, t: number) {
  const col = ITEM_COLOR[kind];
  g.save();
  g.translate(x, y);
  g.globalCompositeOperation = "lighter";
  const pulse = 22 + Math.sin(t * 8) * 4;
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, pulse);
  gl.addColorStop(0, col + "cc");
  gl.addColorStop(1, col + "00");
  g.fillStyle = gl;
  g.beginPath();
  g.arc(0, 0, pulse, 0, TAU);
  g.fill();
  g.globalCompositeOperation = "source-over";
  const bg = g.createRadialGradient(-4, -5, 1, 0, 0, 13);
  bg.addColorStop(0, "#ffffff");
  bg.addColorStop(0.35, col);
  bg.addColorStop(1, "#0f172a");
  g.fillStyle = bg;
  g.beginPath();
  g.arc(0, 0, 12, 0, TAU);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.9)";
  g.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const a = t * 3 + (i * TAU) / 4;
    g.beginPath();
    g.arc(0, 0, 16, a, a + 0.8);
    g.stroke();
  }
  g.font = "bold 14px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 3;
  g.strokeStyle = "rgba(15,23,42,0.85)";
  const label = kind === "H" ? "♥" : kind;
  g.strokeText(label, 0, 1);
  g.fillStyle = "#fff";
  g.fillText(label, 0, 1);
  g.restore();
}
