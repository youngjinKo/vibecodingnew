export type GameState = "title" | "playing" | "paused" | "gameover";

export type FruitKind =
  | "cherry"
  | "apple"
  | "orange"
  | "banana"
  | "grape"
  | "minigrape"
  | "strawberry"
  | "watermelon"
  | "pineapple";

/** P: 파워업, B: 폭탄, S: 실드, H: 1UP */
export type ItemKind = "P" | "B" | "S" | "H";

export interface Player {
  x: number;
  y: number;
  bank: number;
  power: number;
  bombs: number;
  lives: number;
  shield: number;
  inv: number;
  fireCd: number;
  missileCd: number;
  alive: boolean;
  respawn: number;
  firing: boolean;
  muzzle: number;
  entering: boolean;
}

export interface Drone {
  x: number;
  y: number;
}

export interface PlayerBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  kind: "shot" | "laser" | "missile";
  angle: number;
  life: number;
  dead: boolean;
}

export interface EnemyBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: "seed" | "juice" | "leaf";
  angle: number;
  dead: boolean;
}

export interface Enemy {
  kind: FruitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  t: number;
  score: number;
  fireCd: number;
  fireCd2: number;
  count: number;
  flash: number;
  rot: number;
  spin: number;
  baseX: number;
  phase: number;
  amp: number;
  turn: number;
  state: number;
  stopY: number;
  formation: number;
  drop: ItemKind[] | null;
  mouth: number;
  dead: boolean;
}

export interface Item {
  x: number;
  y: number;
  vy: number;
  kind: ItemKind;
  t: number;
  dead: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  type: "dot" | "spark" | "ring" | "glow";
  drag: number;
  grav: number;
  grow: number;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
  size: number;
}

export interface HudState {
  state: GameState;
  score: number;
  hiScore: number;
  lives: number;
  bombs: number;
  power: number;
  shield: number;
  level: number;
  bossHp: number | null;
  muted: boolean;
  bgm: boolean;
}

export const MAX_POWER = 10;
