import { Sound } from "./sound";
import {
  FRUIT_DEF,
  blit,
  buildSprites,
  drawDrone,
  drawFace,
  drawItem,
  drawJet,
  type Sprites,
} from "./sprites";
import {
  MAX_POWER,
  type Drone,
  type Enemy,
  type EnemyBullet,
  type FloatText,
  type FruitKind,
  type GameState,
  type HudState,
  type Item,
  type ItemKind,
  type Particle,
  type Player,
  type PlayerBullet,
} from "./types";

export const W = 480;
export const H = 720;
const TAU = Math.PI * 2;
const BOSS_TIME = 92;
const HI_KEY = "fruit-striker-hi";

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

interface Formation {
  total: number;
  killed: number;
  broken: boolean;
}

interface Cloud {
  x: number;
  y: number;
  s: number;
}

export interface EngineOptions {
  onHud: (h: HudState) => void;
  fontFamily?: string;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr: number;
  private sprites: Sprites;
  private opts: EngineOptions;
  private font: string;
  readonly sound = new Sound();

  private raf = 0;
  private last = 0;
  private time = 0;

  state: GameState = "title";
  private keys = new Set<string>();
  private pointer: { x: number; y: number } | null = null;

  private player!: Player;
  private drones: Drone[] = [];
  private bullets: PlayerBullet[] = [];
  private eBullets: EnemyBullet[] = [];
  private enemies: Enemy[] = [];
  private items: Item[] = [];
  private particles: Particle[] = [];
  private texts: FloatText[] = [];
  private clouds: Cloud[] = [];
  private pending: { at: number; fn: () => void }[] = [];
  private formations = new Map<number, Formation>();
  private nextFormation = 1;

  private score = 0;
  private hiScore = 0;
  private nextExtend = 50000;
  private level = 1;
  private stageTime = 0;
  private playTime = 0;
  private spawnTimer = 2;
  private midbossFlags = [false, false];
  private warned = false;
  private boss: Enemy | null = null;
  private bossSpawned = false;
  private scroll = 0;
  private shake = 0;
  private flash = 0;
  private bombT = 0;
  private overT = 0;
  private banner: { text: string; sub: string; life: number; color: string } | null = null;

  private hudTimer = 0;
  private lastHud = "";

  constructor(canvas: HTMLCanvasElement, opts: EngineOptions) {
    this.canvas = canvas;
    this.opts = opts;
    this.font = opts.fontFamily || "monospace";
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * this.dpr;
    canvas.height = H * this.dpr;
    this.ctx = canvas.getContext("2d")!;
    this.sprites = buildSprites();
    this.hiScore = Number(localStorage.getItem(HI_KEY) || 0);
    this.resetPlayer();
    for (let i = 0; i < 5; i++) {
      this.clouds.push({ x: rand(-60, W + 60), y: rand(-200, H), s: rand(0.7, 1.4) });
    }
  }

  /* ---------------------------------------------------------------- */
  /* 라이프사이클                                                       */
  /* ---------------------------------------------------------------- */

  start() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    this.emitHud(true);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.sound.stopMusic();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerUp);
  }

  startGame() {
    this.sound.unlock();
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.score = 0;
    this.nextExtend = 50000;
    this.level = 1;
    this.bullets = [];
    this.eBullets = [];
    this.enemies = [];
    this.items = [];
    this.particles = [];
    this.texts = [];
    this.pending = [];
    this.formations.clear();
    this.resetPlayer();
    this.player.y = H + 50;
    this.player.entering = true;
    this.player.inv = 2.5;
    this.beginStage();
    this.state = "playing";
    this.sound.start();
    this.emitHud(true);
  }

  togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.sound.pause();
      this.sound.pauseMusic();
    } else if (this.state === "paused") {
      this.state = "playing";
      this.last = performance.now();
      this.sound.pause();
      this.sound.resumeMusic();
    }
    this.emitHud(true);
  }

  toggleMute() {
    this.sound.setMuted(!this.sound.muted);
    this.emitHud(true);
  }

  toggleBgm() {
    this.sound.setBgm(!this.sound.bgmOn);
    this.emitHud(true);
  }

  useBomb() {
    const p = this.player;
    if (this.state !== "playing" || !p.alive || p.bombs <= 0 || this.bombT > 0) return;
    p.bombs--;
    this.bombT = 1.4;
    this.flash = 1;
    this.shake = 0.7;
    p.inv = Math.max(p.inv, 2.2);
    this.sound.bomb();
    this.cancelBullets();
    for (const e of this.enemies) {
      if (e.kind === "pineapple" && e.state === 0) continue;
      this.damage(e, 60);
    }
    for (let i = 0; i < 4; i++) {
      this.particles.push(this.mkParticle(p.x, p.y, 0, 0, 0.9 + i * 0.15, 10, "#a5f3fc", "ring", 0, 0, 380 + i * 90));
    }
    this.emitHud(true);
  }

  private resetPlayer() {
    this.player = {
      x: W / 2,
      y: H - 110,
      bank: 0,
      power: 1,
      bombs: 3,
      lives: 3,
      shield: 0,
      inv: 0,
      fireCd: 0,
      missileCd: 0,
      alive: true,
      respawn: 0,
      firing: false,
      muzzle: 0,
      entering: false,
    };
    this.drones = [
      { x: W / 2 - 38, y: H - 100 },
      { x: W / 2 + 38, y: H - 100 },
      { x: W / 2 - 66, y: H - 90 },
      { x: W / 2 + 66, y: H - 90 },
    ];
  }

  private beginStage() {
    this.stageTime = 0;
    this.spawnTimer = 2;
    this.midbossFlags = [false, false];
    this.warned = false;
    this.bossSpawned = false;
    this.boss = null;
    this.banner = { text: `STAGE ${this.level}`, sub: "FRUIT ARMY INCOMING", life: 2.6, color: "#fde047" };
    this.sound.playMusic("stage");
  }

  /* ---------------------------------------------------------------- */
  /* 입력                                                              */
  /* ---------------------------------------------------------------- */

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(k)) {
      e.preventDefault();
    }
    this.keys.add(k);
    if (e.repeat) return;
    this.sound.unlock();
    if (k === "Enter" && (this.state === "title" || this.state === "gameover")) this.startGame();
    else if (k === "KeyX" || k === "KeyB") this.useBomb();
    else if (k === "KeyP" || k === "Escape") this.togglePause();
    else if (k === "KeyM") this.toggleMute();
    else if (k === "KeyN") this.toggleBgm();
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);
  private onBlur = () => this.keys.clear();
  private onVisibility = () => {
    if (document.hidden && this.state === "playing") this.togglePause();
  };

  private toGame(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  private onPointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (this.state !== "playing") return;
    this.pointer = this.toGame(e);
  };
  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointer || this.state !== "playing") return;
    const g = this.toGame(e);
    const p = this.player;
    if (p.alive && !p.entering) {
      const dx = (g.x - this.pointer.x) * 1.25;
      p.x += dx;
      p.y += (g.y - this.pointer.y) * 1.25;
      p.bank = clamp(p.bank + dx * 0.08, -1, 1);
    }
    this.pointer = g;
  };
  private onPointerUp = () => {
    this.pointer = null;
  };

  /* ---------------------------------------------------------------- */
  /* 메인 루프                                                          */
  /* ---------------------------------------------------------------- */

  private loop = (now: number) => {
    const dt = Math.min(1 / 30, (now - this.last) / 1000);
    this.last = now;
    if (this.state !== "paused") this.update(dt);
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    this.time += dt;
    this.scroll += 70 * dt;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.flash = Math.max(0, this.flash - dt * 2.2);

    for (const c of this.clouds) {
      c.y += 150 * c.s * dt;
      if (c.y > H + 140) {
        c.y = -160;
        c.x = rand(-60, W + 60);
        c.s = rand(0.7, 1.4);
      }
    }

    if (this.state === "playing") {
      this.playTime += dt;
      this.stageTime += dt;
      this.updatePlayer(dt);
      this.updateSpawns(dt);
      this.updateBullets(dt);
      this.updateEnemies(dt);
      this.updateEnemyBullets(dt);
      this.updateItems(dt);
      this.collide();
      if (this.bombT > 0) {
        this.bombT -= dt;
        this.cancelBullets();
      }
      if (this.banner) {
        this.banner.life -= dt;
        if (this.banner.life <= 0) this.banner = null;
      }
      if (this.overT > 0) {
        this.overT -= dt;
        if (this.overT <= 0) this.gameOver();
      }
    } else if (this.state === "gameover") {
      this.updateEnemies(dt);
      this.updateEnemyBullets(dt);
      this.updateBullets(dt);
    }

    this.updateParticles(dt);
    this.emitHud(false);
  }

  /* ---------------------------------------------------------------- */
  /* 플레이어                                                           */
  /* ---------------------------------------------------------------- */

  private updatePlayer(dt: number) {
    const p = this.player;
    p.inv = Math.max(0, p.inv - dt);
    p.muzzle = Math.max(0, p.muzzle - dt);

    if (!p.alive) {
      p.respawn -= dt;
      if (p.respawn <= 0 && p.lives > 0) {
        p.alive = true;
        p.entering = true;
        p.x = W / 2;
        p.y = H + 50;
        p.inv = 3;
        p.bombs = Math.max(p.bombs, 2);
        this.sound.respawn();
      }
      return;
    }

    if (p.entering) {
      p.y -= 220 * dt;
      p.bank *= 0.9;
      if (p.y <= H - 120) p.entering = false;
    } else {
      let dx = 0;
      let dy = 0;
      const k = this.keys;
      if (k.has("ArrowLeft") || k.has("KeyA")) dx -= 1;
      if (k.has("ArrowRight") || k.has("KeyD")) dx += 1;
      if (k.has("ArrowUp") || k.has("KeyW")) dy -= 1;
      if (k.has("ArrowDown") || k.has("KeyS")) dy += 1;
      if (dx && dy) {
        dx *= Math.SQRT1_2;
        dy *= Math.SQRT1_2;
      }
      const focus = k.has("ShiftLeft") || k.has("ShiftRight");
      const sp = focus ? 170 : 320;
      p.x += dx * sp * dt;
      p.y += dy * sp * dt;
      if (!this.pointer) p.bank += (dx - p.bank) * Math.min(1, dt * 9);
      else p.bank *= 1 - Math.min(1, dt * 6);
    }
    p.x = clamp(p.x, 22, W - 22);
    if (!p.entering) p.y = clamp(p.y, 50, H - 36);

    // 옵션 드론 추적
    const t = this.time;
    const targets = [
      { x: p.x - 38, y: p.y + 10 + Math.sin(t * 4) * 4 },
      { x: p.x + 38, y: p.y + 10 + Math.cos(t * 4) * 4 },
      { x: p.x - 66, y: p.y + 26 + Math.cos(t * 3) * 6 },
      { x: p.x + 66, y: p.y + 26 + Math.sin(t * 3) * 6 },
    ];
    this.drones.forEach((d, i) => {
      d.x += (targets[i].x - d.x) * Math.min(1, dt * 12);
      d.y += (targets[i].y - d.y) * Math.min(1, dt * 12);
    });

    // 엔진 배기 파티클
    if (Math.random() < 0.7) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.particles.push(
        this.mkParticle(p.x + side * 4.6, p.y + 34, rand(-15, 15), rand(120, 200), 0.25, rand(1.5, 2.8), "#7dd3fc", "glow"),
      );
    }

    p.firing = this.keys.has("KeyZ") || this.keys.has("Space") || this.keys.has("KeyJ") || !!this.pointer;
    p.fireCd -= dt;
    p.missileCd -= dt;
    if (p.firing && !p.entering && p.fireCd <= 0) this.fire();
    if (p.firing && !p.entering && p.power >= 5 && p.missileCd <= 0) this.fireMissiles();
  }

  private fire() {
    const p = this.player;
    p.fireCd = 0.085;
    p.muzzle = 0.05;
    const pw = p.power;
    const dmg = pw >= 10 ? 1.5 : pw >= 5 ? 1.3 : 1;
    const add = (x: number, y: number, ang: number, d = dmg) => {
      this.bullets.push({
        x,
        y,
        vx: Math.sin(ang) * 950,
        vy: -Math.cos(ang) * 950,
        r: 6,
        dmg: d,
        kind: "shot",
        angle: ang,
        life: 2,
        dead: false,
      });
    };
    const { x, y } = p;
    /** 일직선 탄 n발을 폭 width 안에 나란히 */
    const columns = (n: number, width: number, yOff: number, d = dmg) => {
      for (let i = 0; i < n; i++) {
        const k = n === 1 ? 0 : i / (n - 1) - 0.5;
        add(x + k * width, y + yOff + Math.abs(k) * 10, k * 0.03, d);
      }
    };
    /** 부채꼴 탄 n발을 각도 arc 안에 고르게 */
    const fan = (n: number, arc: number, yOff: number, d = dmg) => {
      for (let i = 0; i < n; i++) {
        const k = n === 1 ? 0 : i / (n - 1) - 0.5;
        add(x + k * 34, y + yOff, k * arc, d);
      }
    };

    // 메인 샷: 레벨이 오를수록 탄 수 증가 (Lv2부터 기존 대비 x4)
    if (pw === 1) {
      columns(2, 12, -26); // 2발
    } else if (pw === 2) {
      columns(8, 30, -26, dmg * 0.45);
      fan(8, 0.55, -10, dmg * 0.45); // 16발
    } else if (pw <= 5) {
      columns(10, 38, -30, dmg * 0.4);
      fan(18, 1.0, -8, dmg * 0.4); // 28발
    } else if (pw <= 7) {
      columns(12, 44, -32, dmg * 0.33);
      fan(24, 1.2, -8, dmg * 0.33); // 36발
    } else {
      columns(14, 50, -34, dmg * 0.3);
      fan(30, 1.4, -8, dmg * 0.3); // 44발
    }

    // 드론 레이저: Lv4~7 드론 2기(8발), Lv8~ 드론 4기(16발)
    if (pw >= 4) {
      for (const d of this.drones.slice(0, droneCount(pw))) {
        for (let i = 0; i < 4; i++) {
          const k = i / 3 - 0.5;
          this.bullets.push({
            x: d.x + k * 12,
            y: d.y - 14,
            vx: k * 140,
            vy: -1100,
            r: 6,
            dmg: 0.55,
            kind: "laser",
            angle: Math.atan2(k * 140, 1100),
            life: 2,
            dead: false,
          });
        }
      }
      this.sound.laser();
    }
    this.sound.shot(pw);
  }

  private fireMissiles() {
    const p = this.player;
    p.missileCd = 0.42;
    // 유도 미사일: Lv5~6 8발, Lv7~8 16발, Lv9 24발, Lv10 32발 (최대 = 8발 x4)
    const total = missileCount(p.power);
    const perSide = total / 2;
    const dmg = total >= 16 ? 1.0 : 1.5;
    for (const side of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        const a = side * (0.25 + (i / Math.max(1, perSide - 1)) * 1.6);
        const sp = 180 + (i % 4) * 40;
        this.bullets.push({
          x: p.x + side * (12 + (i % 4) * 6),
          y: p.y + 6 + (i % 4) * 3,
          vx: Math.sin(a) * sp,
          vy: -Math.cos(a) * sp,
          r: 7,
          dmg,
          kind: "missile",
          angle: a,
          life: 2.4,
          dead: false,
        });
      }
    }
    this.sound.missile();
  }

  /* ---------------------------------------------------------------- */
  /* 적 스폰                                                            */
  /* ---------------------------------------------------------------- */

  private later(delay: number, fn: () => void) {
    this.pending.push({ at: this.playTime + delay, fn });
  }

  private newFormation(total: number) {
    const id = this.nextFormation++;
    this.formations.set(id, { total, killed: 0, broken: false });
    return id;
  }

  private makeEnemy(kind: FruitKind, x: number, y: number, o: Partial<Enemy> = {}) {
    const d = FRUIT_DEF[kind];
    const hpMul = 1 + (this.level - 1) * 0.45;
    const e: Enemy = {
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      r: d.r,
      hp: Math.ceil(d.hp * hpMul),
      maxHp: 0,
      t: 0,
      score: d.score,
      fireCd: rand(0.6, 1.6),
      fireCd2: 2,
      count: 0,
      flash: 0,
      rot: 0,
      spin: 0,
      baseX: x,
      phase: 0,
      amp: 0,
      turn: 0,
      state: 0,
      stopY: 150,
      formation: 0,
      drop: null,
      mouth: 0,
      dead: false,
      ...o,
    };
    e.maxHp = e.hp;
    this.enemies.push(e);
    return e;
  }

  private updateSpawns(dt: number) {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      if (this.pending[i].at <= this.playTime) {
        const job = this.pending[i];
        this.pending.splice(i, 1);
        job.fn();
      }
    }

    const st = this.stageTime;
    // 중간 보스: 수박
    const mids = [34, 64];
    mids.forEach((mt, i) => {
      if (!this.midbossFlags[i] && st >= mt) {
        this.midbossFlags[i] = true;
        this.makeEnemy("watermelon", rand(120, W - 120), -60, {
          vy: 70,
          stopY: rand(130, 170),
          drop: ["P", i === 0 ? "S" : "B"],
        });
      }
    });

    // 보스 경고 & 등장
    if (!this.warned && st >= BOSS_TIME - 5) {
      this.warned = true;
      this.banner = { text: "WARNING!!", sub: "KING PINEAPPLE APPROACHING", life: 4, color: "#f43f5e" };
      this.sound.warning();
    }
    if (!this.bossSpawned && st >= BOSS_TIME) {
      this.bossSpawned = true;
      this.boss = this.makeEnemy("pineapple", W / 2, -110, {
        stopY: 165,
        drop: ["P", "B", "H"],
      });
      this.sound.playMusic("boss");
    }

    if (st > BOSS_TIME - 7) return; // 보스전에는 잡몹 없음

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const rate = 1 + (this.level - 1) * 0.25 + Math.min(0.5, st / 180);
      this.spawnTimer = rand(1.7, 2.7) / rate;
      this.spawnWave();
    }
  }

  private spawnWave() {
    const st = this.stageTime;
    const lv2 = this.level > 1;
    const pool: [string, number][] = [
      ["cherryLine", 3],
      ["cherryV", 2],
      ["appleRow", 2.2],
      ["strawberryDive", st > 8 || lv2 ? 2 : 0],
      ["bananaSweep", st > 14 || lv2 ? 2 : 0],
      ["orange", st > 20 || lv2 ? 1.6 : 0],
      ["grapes", st > 26 || lv2 ? 1.4 : 0],
    ];
    const total = pool.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    let pick = pool[0][0];
    for (const [name, w] of pool) {
      r -= w;
      if (r <= 0) {
        pick = name;
        break;
      }
    }

    switch (pick) {
      case "cherryLine": {
        const f = this.newFormation(5);
        const amp = rand(50, 100);
        const bx = rand(40 + amp, W - 40 - amp);
        const phase = Math.random() < 0.5 ? 0 : Math.PI;
        for (let i = 0; i < 5; i++) {
          this.later(i * 0.2, () =>
            this.makeEnemy("cherry", bx, -20, { vy: 175, baseX: bx, amp, phase, formation: f }),
          );
        }
        break;
      }
      case "cherryV": {
        const f = this.newFormation(7);
        const cx = rand(110, W - 110);
        for (let i = -3; i <= 3; i++) {
          this.makeEnemy("cherry", cx + i * 30, -20 - Math.abs(i) * 28, {
            vy: 210,
            baseX: cx + i * 30,
            amp: 8,
            formation: f,
          });
        }
        break;
      }
      case "appleRow": {
        const n = this.level > 1 ? 4 : 3;
        for (let i = 0; i < n; i++) {
          this.makeEnemy("apple", ((i + 1) * W) / (n + 1) + rand(-25, 25), -24 - rand(0, 50), {
            vy: rand(95, 125),
          });
        }
        break;
      }
      case "strawberryDive": {
        for (let i = 0; i < 3; i++) {
          this.later(i * 0.35, () =>
            this.makeEnemy("strawberry", rand(50, W - 50), -20, { vy: 230, stopY: rand(110, 200) }),
          );
        }
        break;
      }
      case "bananaSweep": {
        const f = this.newFormation(5);
        const side = Math.random() < 0.5 ? -1 : 1;
        const y0 = rand(60, 180);
        for (let i = 0; i < 5; i++) {
          this.later(i * 0.24, () =>
            this.makeEnemy("banana", side < 0 ? -24 : W + 24, y0, {
              vx: -side * 270,
              vy: 40,
              turn: side < 0 ? 1.55 : -1.55,
              spin: side * -9,
              formation: f,
            }),
          );
        }
        break;
      }
      case "orange": {
        const n = Math.random() < 0.5 ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const x = n === 1 ? rand(120, W - 120) : i === 0 ? rand(80, 200) : rand(280, 400);
          this.makeEnemy("orange", x, -26, { vy: 150, stopY: rand(110, 230) });
        }
        break;
      }
      case "grapes": {
        const n = Math.random() < 0.6 ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const x = rand(90, W - 90);
          this.makeEnemy("grape", x, -26, { vy: 65, baseX: x, amp: rand(30, 60), phase: rand(0, TAU) });
        }
        break;
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* 적 행동                                                            */
  /* ---------------------------------------------------------------- */

  private bulletSpeed(v: number) {
    return v * (1 + (this.level - 1) * 0.12);
  }

  private shoot(x: number, y: number, ang: number, speed: number, kind: EnemyBullet["kind"] = "seed") {
    const s = this.bulletSpeed(speed);
    this.eBullets.push({
      x,
      y,
      vx: Math.cos(ang) * s,
      vy: Math.sin(ang) * s,
      r: kind === "juice" ? 7 : kind === "leaf" ? 6 : 5,
      kind,
      angle: ang,
      dead: false,
    });
    this.sound.enemyShot();
  }

  private aimAngle(x: number, y: number) {
    return Math.atan2(this.player.y - y, this.player.x - x);
  }

  private spread(x: number, y: number, n: number, gap: number, speed: number, kind: EnemyBullet["kind"] = "seed", base?: number) {
    const a0 = base ?? this.aimAngle(x, y);
    for (let i = 0; i < n; i++) this.shoot(x, y, a0 + (i - (n - 1) / 2) * gap, speed, kind);
  }

  private ring(x: number, y: number, n: number, speed: number, off: number, kind: EnemyBullet["kind"] = "juice") {
    for (let i = 0; i < n; i++) this.shoot(x, y, off + (i * TAU) / n, speed, kind);
  }

  private canFire(e: Enemy) {
    return this.state === "playing" && this.player.alive && e.y > 10 && e.y < H * 0.72;
  }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);
      e.mouth = Math.max(0, e.mouth - dt * 3);
      e.fireCd -= dt;

      switch (e.kind) {
        case "cherry":
        case "minigrape":
          if (e.kind === "minigrape") {
            e.x += e.vx * dt;
            e.vx *= 1 - dt * 1.5;
            e.vy += 260 * dt;
            e.y += e.vy * dt;
          } else {
            e.y += e.vy * dt;
            e.x = e.baseX + Math.sin(e.t * 2.6 + e.phase) * e.amp;
          }
          e.rot = Math.sin(e.t * 6) * 0.2;
          break;

        case "apple":
          e.y += e.vy * dt;
          e.rot = Math.sin(e.t * 3) * 0.15;
          if (e.fireCd <= 0 && this.canFire(e)) {
            e.fireCd = rand(1.4, 2.2) / (1 + (this.level - 1) * 0.2);
            this.shoot(e.x, e.y + 8, this.aimAngle(e.x, e.y), 210);
          }
          break;

        case "strawberry":
          if (e.state === 0) {
            e.y += e.vy * dt;
            if (e.y >= e.stopY) {
              e.state = 1;
              e.t = 0;
            }
          } else if (e.state === 1) {
            e.rot = Math.sin(e.t * 40) * 0.15;
            if (e.t > 0.45) {
              e.state = 2;
              const a = this.aimAngle(e.x, e.y);
              e.vx = Math.cos(a) * 390;
              e.vy = Math.sin(a) * 390;
              e.rot = a - Math.PI / 2;
              if (this.level > 1 && this.canFire(e)) this.spread(e.x, e.y, 3, 0.3, 180);
            }
          } else {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
          }
          break;

        case "banana": {
          const c = Math.cos(e.turn * dt);
          const s = Math.sin(e.turn * dt);
          const vx = e.vx * c - e.vy * s;
          const vy = e.vx * s + e.vy * c;
          e.vx = vx;
          e.vy = vy;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.rot += e.spin * dt;
          if (e.t > 1.2 && e.count === 0 && this.canFire(e) && Math.random() < 0.5) {
            e.count = 1;
            this.shoot(e.x, e.y, this.aimAngle(e.x, e.y), 200);
          }
          break;
        }

        case "orange":
          if (e.state === 0) {
            e.y += e.vy * dt;
            e.vy = Math.max(30, e.vy - 70 * dt);
            if (e.y >= e.stopY) {
              e.state = 1;
              e.t = 0;
              e.fireCd = 0.4;
            }
          } else if (e.state === 1) {
            e.x += Math.sin(e.t * 2) * 30 * dt;
            e.rot += dt * 1.5;
            if (e.fireCd <= 0 && this.canFire(e)) {
              e.fireCd = 1.25;
              const n = 8 + this.level * 2;
              this.ring(e.x, e.y, n, 140, e.rot, "juice");
              e.count++;
            }
            if (e.t > 4.2) {
              e.state = 2;
              e.vy = 20;
            }
          } else {
            e.vy += 220 * dt;
            e.y += e.vy * dt;
          }
          break;

        case "grape":
          e.y += e.vy * dt;
          e.x = e.baseX + Math.sin(e.t * 1.6 + e.phase) * e.amp;
          e.rot = Math.sin(e.t * 2) * 0.12;
          if (e.fireCd <= 0 && this.canFire(e)) {
            e.fireCd = 1.9;
            this.spread(e.x, e.y + 10, 3, 0.25, 190);
          }
          break;

        case "watermelon":
          if (e.state === 0) {
            e.y += e.vy * dt;
            if (e.y >= e.stopY) {
              e.state = 1;
              e.t = 0;
              e.baseX = e.x;
            }
          } else if (e.state === 1) {
            e.x = clamp(e.baseX + Math.sin(e.t * 0.9) * 110, 60, W - 60);
            e.y = e.stopY + Math.sin(e.t * 1.7) * 12;
            if (e.fireCd <= 0 && this.canFire(e)) {
              e.fireCd = 1.35;
              e.mouth = 1;
              e.count++;
              if (e.count % 3 === 0) this.ring(e.x, e.y, 18, 150, e.t, "juice");
              else this.spread(e.x, e.y + 20, 7, 0.16, 200);
            }
            if (e.t > 16) e.state = 2;
          } else {
            e.y += 90 * dt;
          }
          break;

        case "pineapple":
          this.updateBoss(e, dt);
          break;
      }
    }

    // 화면 밖 제거
    for (const e of this.enemies) {
      if (e.dead) continue;
      const out = e.y > H + 80 || (e.t > 1.5 && (e.x < -120 || e.x > W + 120)) || e.y < -400;
      if (out) {
        e.dead = true;
        const f = this.formations.get(e.formation);
        if (f) f.broken = true;
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  private updateBoss(e: Enemy, dt: number) {
    if (e.state === 0) {
      e.y += 55 * dt;
      if (e.y >= e.stopY) {
        e.state = 1;
        e.t = 0;
        e.fireCd = 1;
        this.sound.bossRoar();
      }
      return;
    }
    const ratio = e.hp / e.maxHp;
    const phase = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
    if (phase !== e.state) {
      e.state = phase;
      this.shake = 0.5;
      this.cancelBullets();
      this.sound.bossRoar();
      this.banner = {
        text: phase === 3 ? "RAGE MODE" : "PHASE 2",
        sub: phase === 3 ? "파인애플이 분노했다!" : "씨앗 폭풍 주의",
        life: 1.8,
        color: phase === 3 ? "#f43f5e" : "#fb923c",
      };
    }
    e.x = W / 2 + Math.sin(e.t * 0.6) * (phase === 3 ? 150 : 110);
    e.y = e.stopY + Math.sin(e.t * 1.3) * 18;
    e.rot = Math.sin(e.t * 1.1) * 0.06;
    e.fireCd2 -= dt;
    e.spin += dt * (phase === 3 ? 2.4 : 1.7);
    if (!this.canFire(e)) return;
    const mx = e.x;
    const my = e.y + 40;

    if (phase === 1) {
      if (e.fireCd <= 0) {
        e.fireCd = 1.0;
        e.mouth = 1;
        e.count++;
        this.spread(mx, my, 5, 0.18, 230);
        if (e.count % 3 === 0) this.ring(e.x, e.y, 16, 150, e.spin, "juice");
      }
      if (e.fireCd2 <= 0) {
        e.fireCd2 = 2.4;
        for (const side of [-1, 1]) this.spread(e.x + side * 40, e.y - 40, 3, 0.3, 260, "leaf");
      }
    } else if (phase === 2) {
      if (e.fireCd <= 0) {
        e.fireCd = 0.13;
        this.shoot(mx, my - 30, e.spin, 165);
        this.shoot(mx, my - 30, e.spin + Math.PI, 165);
      }
      if (e.fireCd2 <= 0) {
        e.fireCd2 = 1.7;
        e.mouth = 1;
        this.spread(mx, my, 3, 0.22, 290, "leaf");
      }
    } else {
      if (e.fireCd <= 0) {
        e.fireCd = 0.12;
        for (let i = 0; i < 3; i++) this.shoot(mx, my - 30, e.spin + (i * TAU) / 3, 185);
      }
      if (e.fireCd2 <= 0) {
        e.fireCd2 = 1.25;
        e.mouth = 1;
        this.spread(mx, my, 7, 0.14, 250, "juice");
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* 탄환 / 아이템                                                      */
  /* ---------------------------------------------------------------- */

  /** 미사일이 많을수록 연기 파티클을 줄여 성능 유지 */
  private missileTrailChance = 0.8;

  private updateBullets(dt: number) {
    let missiles = 0;
    for (const b of this.bullets) if (b.kind === "missile") missiles++;
    this.missileTrailChance = missiles > 60 ? 0.12 : missiles > 24 ? 0.3 : 0.8;
    for (const b of this.bullets) {
      b.life -= dt;
      if (b.kind === "missile") {
        let target: Enemy | null = null;
        let best = Infinity;
        for (const e of this.enemies) {
          if (e.y < -20) continue;
          const d = (e.x - b.x) ** 2 + (e.y - b.y) ** 2;
          if (d < best) {
            best = d;
            target = e;
          }
        }
        const speed = Math.min(620, Math.hypot(b.vx, b.vy) + 900 * dt);
        let ang = Math.atan2(b.vy, b.vx);
        const want = target ? Math.atan2(target.y - b.y, target.x - b.x) : -Math.PI / 2;
        let diff = want - ang;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        ang += clamp(diff, -7 * dt, 7 * dt);
        b.vx = Math.cos(ang) * speed;
        b.vy = Math.sin(ang) * speed;
        b.angle = ang + Math.PI / 2;
        if (Math.random() < this.missileTrailChance) {
          this.particles.push(this.mkParticle(b.x, b.y, rand(-20, 20), rand(-20, 20), 0.3, rand(2, 3.5), "#fb923c", "glow"));
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -40 || b.x < -40 || b.x > W + 40 || b.y > H + 40 || b.life <= 0) b.dead = true;
    }
    this.bullets = this.bullets.filter((b) => !b.dead);
  }

  private updateEnemyBullets(dt: number) {
    for (const b of this.eBullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.kind === "leaf") b.angle += dt * 8;
      if (b.y < -30 || b.y > H + 30 || b.x < -30 || b.x > W + 30) b.dead = true;
    }
    this.eBullets = this.eBullets.filter((b) => !b.dead);
  }

  private spawnItem(kind: ItemKind, x: number, y: number) {
    this.items.push({ x: clamp(x, 20, W - 20), y, vy: -80, kind, t: 0, dead: false });
    this.sound.itemAppear();
  }

  private updateItems(dt: number) {
    const p = this.player;
    for (const it of this.items) {
      it.t += dt;
      it.vy = Math.min(75, it.vy + 160 * dt);
      it.y += it.vy * dt;
      it.x += Math.sin(it.t * 2.5) * 30 * dt;
      if (p.alive) {
        const dx = p.x - it.x;
        const dy = p.y - it.y;
        const d = Math.hypot(dx, dy);
        if (d < 100) {
          it.x += (dx / d) * 240 * dt;
          it.y += (dy / d) * 240 * dt;
        }
        if (d < 30) this.pickup(it);
      }
      if (it.y > H + 30) it.dead = true;
    }
    this.items = this.items.filter((i) => !i.dead);
  }

  private pickup(it: Item) {
    it.dead = true;
    const p = this.player;
    this.particles.push(this.mkParticle(it.x, it.y, 0, 0, 0.5, 8, "#ffffff", "ring", 0, 0, 60));
    switch (it.kind) {
      case "P":
        if (p.power < MAX_POWER) {
          p.power++;
          if (p.power === MAX_POWER) this.sound.maxPower();
          else this.sound.powerup();
          const label = p.power === MAX_POWER ? "MAX POWER!" : `POWER UP! Lv.${p.power}`;
          this.addText(p.x, p.y - 40, label, "#fde047", 18);
          this.banner = {
            text: p.power === MAX_POWER ? "MAX POWER" : "POWER UP",
            sub: weaponName(p.power),
            life: 1.4,
            color: "#fde047",
          };
          for (let i = 0; i < 3; i++) {
            this.particles.push(this.mkParticle(p.x, p.y, 0, 0, 0.6 + i * 0.12, 10, "#fde047", "ring", 0, 0, 90 + i * 40));
          }
        } else {
          this.addScore(2000, p.x, p.y - 30);
          this.sound.item();
        }
        break;
      case "B":
        p.bombs = Math.min(6, p.bombs + 1);
        this.addText(p.x, p.y - 40, "BOMB +1", "#c4b5fd", 16);
        this.sound.item();
        break;
      case "S":
        p.shield = Math.min(3, p.shield + 1);
        this.addText(p.x, p.y - 40, "SHIELD!", "#67e8f9", 16);
        this.sound.shield();
        break;
      case "H":
        p.lives = Math.min(9, p.lives + 1);
        this.addText(p.x, p.y - 40, "1UP!", "#86efac", 18);
        this.sound.extend();
        break;
    }
    this.emitHud(true);
  }

  /* ---------------------------------------------------------------- */
  /* 충돌                                                              */
  /* ---------------------------------------------------------------- */

  private collide() {
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const rr = e.r * (e.kind === "watermelon" ? 1 : 0.9) + b.r;
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < rr * rr) {
          b.dead = true;
          this.particles.push(this.mkParticle(b.x, b.y, rand(-60, 60), rand(-80, 20), 0.18, 4, "#e0f2fe", "glow"));
          if (e.kind === "pineapple" && e.state === 0) break;
          this.damage(e, b.dmg);
          break;
        }
      }
    }

    const p = this.player;
    if (!p.alive || p.entering) return;
    const hitR = 4;
    for (const b of this.eBullets) {
      const rr = hitR + b.r * 0.8;
      if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < rr * rr) {
        b.dead = true;
        this.hitPlayer();
        if (!p.alive) return;
      }
    }
    for (const e of this.enemies) {
      const rr = e.r * 0.75 + 8;
      if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < rr * rr) {
        if (e.kind !== "pineapple" && e.kind !== "watermelon" && p.inv <= 0) this.damage(e, 99);
        this.hitPlayer();
        if (!p.alive) return;
      }
    }
  }

  private damage(e: Enemy, dmg: number) {
    if (e.dead) return;
    e.hp -= dmg;
    e.flash = 0.06;
    this.sound.hit();
    if (e.hp <= 0) this.kill(e);
  }

  private kill(e: Enemy) {
    e.dead = true;
    const def = FRUIT_DEF[e.kind];
    const big = e.kind === "watermelon" || e.kind === "pineapple";
    this.addScore(e.score * (1 + (this.level - 1) * 0.5), e.x, e.y);
    this.explode(e.x, e.y, e.r, def.juice, def.juice2, big);

    if (e.kind === "grape") {
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + (i - 1.5) * 0.7;
        this.makeEnemy("minigrape", e.x, e.y, { vx: Math.cos(a) * 170, vy: Math.sin(a) * 170 - 40 });
      }
    }

    if (e.drop) {
      e.drop.forEach((k, i) => this.spawnItem(k, e.x + (i - (e.drop!.length - 1) / 2) * 36, e.y));
    } else {
      const f = this.formations.get(e.formation);
      if (f) {
        f.killed++;
        if (f.killed >= f.total && !f.broken) {
          this.spawnItem("P", e.x, e.y);
          this.addText(e.x, e.y - 20, "FORMATION BONUS", "#fde047", 12);
          this.addScore(500, e.x, e.y + 14);
          this.formations.delete(e.formation);
        }
      } else {
        const mul = e.kind === "orange" || e.kind === "grape" ? 2.5 : 1;
        const r = Math.random();
        if (r < 0.035 * mul) this.spawnItem("P", e.x, e.y);
        else if (r < 0.05 * mul) this.spawnItem("B", e.x, e.y);
        else if (r < 0.065 * mul) this.spawnItem("S", e.x, e.y);
        else if (r < 0.069 * mul) this.spawnItem("H", e.x, e.y);
      }
    }

    if (e.kind === "pineapple") {
      this.boss = null;
      this.cancelBullets();
      for (let i = 1; i <= 6; i++) {
        this.later(i * 0.18, () => {
          this.explode(e.x + rand(-60, 60), e.y + rand(-60, 60), 40, def.juice, def.juice2, true);
        });
      }
      this.banner = { text: "STAGE CLEAR", sub: `BONUS ${10000 * this.level}`, life: 3.5, color: "#86efac" };
      this.addScore(10000 * this.level, W / 2, H / 2);
      this.sound.stopMusic();
      this.later(0.8, () => this.sound.stageClear());
      this.later(4.5, () => {
        this.level++;
        this.beginStage();
        this.emitHud(true);
      });
    }
    this.emitHud(true);
  }

  private hitPlayer() {
    const p = this.player;
    if (p.inv > 0 || !p.alive) return;
    if (p.shield > 0) {
      p.shield--;
      p.inv = 1.2;
      this.sound.shieldBreak();
      this.particles.push(this.mkParticle(p.x, p.y, 0, 0, 0.5, 20, "#67e8f9", "ring", 0, 0, 120));
      for (const b of this.eBullets) {
        if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 110 * 110) b.dead = true;
      }
      this.emitHud(true);
      return;
    }
    p.alive = false;
    p.lives--;
    p.respawn = 1.8;
    p.power = Math.max(1, p.power - 1);
    this.pointer = null;
    this.sound.die();
    this.shake = 0.8;
    this.flash = 0.5;
    this.explode(p.x, p.y, 30, "#38bdf8", "#ffffff", true);
    this.cancelBullets(false);
    if (p.lives <= 0) this.overT = 2.2;
    this.emitHud(true);
  }

  private cancelBullets(score = true) {
    if (score && this.eBullets.length > 0) this.sound.bulletCancel();
    for (const b of this.eBullets) {
      if (score) {
        this.score += 10;
        this.particles.push(this.mkParticle(b.x, b.y, rand(-30, 30), rand(-90, -40), 0.5, 3, "#fde047", "glow"));
      }
    }
    this.eBullets = [];
  }

  private gameOver() {
    this.state = "gameover";
    this.sound.stopMusic();
    this.sound.gameOver();
    if (this.score > this.hiScore) {
      this.hiScore = Math.floor(this.score);
      localStorage.setItem(HI_KEY, String(this.hiScore));
    }
    this.emitHud(true);
  }

  private addScore(n: number, x: number, y: number) {
    n = Math.floor(n);
    this.score += n;
    this.addText(x, y, String(n), "#ffffff", n >= 3000 ? 18 : 11);
    if (this.score >= this.nextExtend) {
      this.nextExtend += this.nextExtend < 100000 ? 100000 : 150000;
      this.player.lives = Math.min(9, this.player.lives + 1);
      this.addText(this.player.x, this.player.y - 50, "EXTEND!", "#86efac", 18);
      this.sound.extend();
    }
  }

  /* ---------------------------------------------------------------- */
  /* 파티클                                                            */
  /* ---------------------------------------------------------------- */

  private mkParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: string,
    type: Particle["type"],
    drag = 0,
    grav = 0,
    grow = 0,
  ): Particle {
    return { x, y, vx, vy, life, max: life, size, color, type, drag, grav, grow };
  }

  private explode(x: number, y: number, r: number, c1: string, c2: string, big: boolean) {
    const n = big ? 70 : 14 + r;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = rand(60, big ? 420 : 260);
      this.particles.push(
        this.mkParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.4, big ? 1.2 : 0.8), rand(2, big ? 7 : 4.5), Math.random() < 0.7 ? c1 : c2, "dot", 2.2, 260),
      );
    }
    for (let i = 0; i < (big ? 24 : 8); i++) {
      const a = Math.random() * TAU;
      const s = rand(200, 520);
      this.particles.push(this.mkParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.2, 0.45), 2, "#fff7cc", "spark", 3));
    }
    this.particles.push(this.mkParticle(x, y, 0, 0, big ? 0.7 : 0.35, r * 0.5, c2, "ring", 0, 0, r * (big ? 4 : 2.2)));
    this.particles.push(this.mkParticle(x, y, 0, 0, big ? 0.5 : 0.25, r * (big ? 2.2 : 1.4), c1, "glow"));
    if (big) {
      this.shake = Math.max(this.shake, 0.9);
      this.sound.bigExplode();
    } else {
      this.sound.pop();
    }
  }

  private addText(x: number, y: number, text: string, color: string, size: number) {
    this.texts.push({ x, y, text, color, size, life: 0.9, max: 0.9 });
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vx *= 1 - Math.min(1, p.drag * dt);
      p.vy *= 1 - Math.min(1, p.drag * dt);
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
    for (const t of this.texts) {
      t.life -= dt;
      t.y -= 40 * dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  /* ---------------------------------------------------------------- */
  /* HUD                                                               */
  /* ---------------------------------------------------------------- */

  private emitHud(force: boolean) {
    this.hudTimer -= 1 / 60;
    if (!force && this.hudTimer > 0) return;
    this.hudTimer = 0.1;
    const p = this.player;
    const hud: HudState = {
      state: this.state,
      score: Math.floor(this.score),
      hiScore: Math.max(this.hiScore, Math.floor(this.score)),
      lives: p.lives,
      bombs: p.bombs,
      power: p.power,
      shield: p.shield,
      level: this.level,
      bossHp: this.boss ? Math.max(0, this.boss.hp / this.boss.maxHp) : null,
      muted: this.sound.muted,
      bgm: this.sound.bgmOn,
    };
    const key = JSON.stringify(hud);
    if (key === this.lastHud) return;
    this.lastHud = key;
    this.opts.onHud(hud);
  }

  /* ---------------------------------------------------------------- */
  /* 렌더링                                                            */
  /* ---------------------------------------------------------------- */

  private render() {
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.save();
    if (this.shake > 0) {
      const s = this.shake * 9;
      c.translate(rand(-s, s), rand(-s, s));
    }
    this.drawGround(c);

    const p = this.player;
    const showPlayer = this.state === "title" || p.alive;
    const px = this.state === "title" ? W / 2 + Math.sin(this.time * 0.8) * 60 : p.x;
    const py = this.state === "title" ? H - 130 + Math.sin(this.time * 1.6) * 10 : p.y;
    const pbank = this.state === "title" ? Math.cos(this.time * 0.8) * 0.6 : p.bank;

    // 지상 그림자 (고도감)
    if (showPlayer) drawJet(c, px + 30, py + 52, pbank, this.time, 1, { shadow: true, scale: 0.72 });
    for (const e of this.enemies) {
      if (e.kind === "pineapple" || e.kind === "watermelon") {
        c.fillStyle = "rgba(0,0,0,0.22)";
        c.beginPath();
        c.ellipse(e.x + 34, e.y + 60, e.r * 0.8, e.r * 0.6, 0, 0, TAU);
        c.fill();
      }
    }

    // 낮은 구름
    for (const cl of this.clouds) {
      c.globalAlpha = 0.55;
      c.save();
      c.translate(cl.x, cl.y);
      c.scale(cl.s, cl.s);
      blit(c, this.sprites.cloud, 0, 0);
      c.restore();
    }
    c.globalAlpha = 1;

    for (const it of this.items) drawItem(c, it.kind, it.x, it.y, it.t);
    for (const e of this.enemies) this.drawEnemy(c, e);

    // 아군 탄
    c.globalCompositeOperation = "lighter";
    const shotSprite = this.sprites.shots[p.power];
    for (const b of this.bullets) {
      if (b.kind === "missile") continue;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.angle);
      blit(c, b.kind === "laser" ? this.sprites.laser : shotSprite, 0, 0);
      c.restore();
    }
    c.globalCompositeOperation = "source-over";
    for (const b of this.bullets) if (b.kind === "missile") this.drawMissile(c, b);

    // 플레이어
    if (showPlayer) {
      const blink = this.state === "playing" && p.inv > 0 && Math.floor(this.time * 20) % 2 === 0;
      if (!blink) {
        if (this.state !== "title" && p.power >= 4) {
          for (const d of this.drones.slice(0, droneCount(p.power))) drawDrone(c, d.x, d.y, this.time);
        }
        drawJet(c, px, py, pbank, this.time, this.state === "title" ? 3 : p.power, { firing: p.firing });
        if (p.muzzle > 0) this.drawMuzzle(c, px, py - 38);
      }
      if (this.state === "playing" && p.shield > 0) this.drawShield(c, px, py);
      if (this.state === "playing" && (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight"))) {
        c.fillStyle = "#fff";
        c.strokeStyle = "#f43f5e";
        c.lineWidth = 2;
        c.beginPath();
        c.arc(px, py, 4, 0, TAU);
        c.fill();
        c.stroke();
      }
    }

    // 적 탄
    c.globalCompositeOperation = "lighter";
    for (const b of this.eBullets) {
      if (b.kind === "leaf") {
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.angle);
        blit(c, this.sprites.leaf, 0, 0);
        c.restore();
      } else {
        blit(c, b.kind === "juice" ? this.sprites.juice : this.sprites.seed, b.x, b.y);
      }
    }
    c.globalCompositeOperation = "source-over";
    for (const b of this.eBullets) {
      if (b.kind === "seed") blit(c, this.sprites.seed, b.x, b.y);
    }

    this.drawParticles(c);
    this.drawTexts(c);
    c.restore();

    // 폭탄 화면 효과
    if (this.bombT > 0) {
      const k = this.bombT / 1.4;
      c.fillStyle = `rgba(165,243,252,${k * 0.25})`;
      c.fillRect(0, 0, W, H);
    }
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${this.flash * 0.6})`;
      c.fillRect(0, 0, W, H);
    }

    if (this.state !== "title") this.drawHud(c);
    if (this.banner && this.state === "playing") this.drawBanner(c);
  }

  private drawGround(c: CanvasRenderingContext2D) {
    const CELL = 60;
    const cols = Math.ceil(W / CELL);
    const rowStart = Math.floor(this.scroll / CELL);
    const rows = Math.ceil(H / CELL) + 1;
    const riverX = (wy: number) => W / 2 + Math.sin(wy * 0.0035) * 140 + Math.sin(wy * 0.011) * 35;

    c.fillStyle = "#2f6b2a";
    c.fillRect(0, 0, W, H);

    for (let r = rowStart; r < rowStart + rows; r++) {
      const sy = H - (r * CELL - this.scroll) - CELL;
      const wy = r * CELL + CELL / 2;
      const rx = riverX(wy);
      for (let col = 0; col < cols; col++) {
        const sx = col * CELL;
        const h = hash(r, col);
        const near = Math.abs(sx + CELL / 2 - rx) < 80;
        c.fillStyle = (r + col) % 2 ? "#336f2c" : "#2f6829";
        c.fillRect(sx, sy, CELL, CELL);
        if (near) continue;
        if (h < 0.22) {
          // 밭 (줄무늬)
          c.fillStyle = h < 0.11 ? "#8a6a32" : "#5f8f2f";
          c.fillRect(sx + 3, sy + 3, CELL - 6, CELL - 6);
          c.strokeStyle = h < 0.11 ? "#6f5326" : "#4b7a24";
          c.lineWidth = 3;
          for (let i = 0; i < 5; i++) {
            const ly = sy + 9 + i * 10.5;
            c.beginPath();
            c.moveTo(sx + 6, ly);
            c.lineTo(sx + CELL - 6, ly);
            c.stroke();
          }
        } else if (h < 0.45) {
          // 과수원
          for (let i = 0; i < 4; i++) {
            const tx = sx + 15 + (i % 2) * 30;
            const ty = sy + 15 + Math.floor(i / 2) * 30;
            c.fillStyle = "rgba(0,0,0,0.25)";
            c.beginPath();
            c.arc(tx + 3, ty + 4, 10, 0, TAU);
            c.fill();
            c.fillStyle = "#1f5a1f";
            c.beginPath();
            c.arc(tx, ty, 10, 0, TAU);
            c.fill();
            c.fillStyle = "#3b8a32";
            c.beginPath();
            c.arc(tx - 2, ty - 2, 6, 0, TAU);
            c.fill();
            c.fillStyle = hash(r * 7 + i, col) < 0.5 ? "#ef4444" : "#f59e0b";
            c.beginPath();
            c.arc(tx + 3, ty + 1, 2, 0, TAU);
            c.arc(tx - 4, ty + 4, 2, 0, TAU);
            c.fill();
          }
        } else if (h < 0.75) {
          // 숲
          const n = 2 + Math.floor(h * 6) % 3;
          for (let i = 0; i < n; i++) {
            const tx = sx + 10 + hash(r + i, col * 3) * 40;
            const ty = sy + 10 + hash(r * 3, col + i) * 40;
            const tr = 9 + hash(r + i * 2, col) * 8;
            c.fillStyle = "rgba(0,0,0,0.25)";
            c.beginPath();
            c.arc(tx + 4, ty + 5, tr, 0, TAU);
            c.fill();
            c.fillStyle = "#14532d";
            c.beginPath();
            c.arc(tx, ty, tr, 0, TAU);
            c.fill();
            c.fillStyle = "#22713a";
            c.beginPath();
            c.arc(tx - tr * 0.25, ty - tr * 0.25, tr * 0.6, 0, TAU);
            c.fill();
          }
        } else if (h > 0.96) {
          // 농가
          c.fillStyle = "rgba(0,0,0,0.3)";
          c.fillRect(sx + 18, sy + 20, 30, 24);
          c.fillStyle = "#b45309";
          c.fillRect(sx + 14, sy + 16, 30, 24);
          c.fillStyle = "#7c2d12";
          c.fillRect(sx + 14, sy + 16, 30, 8);
        }
      }
    }

    // 강
    const step = 24;
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let sy = -step; sy <= H + step; sy += step) {
      const wy = this.scroll + (H - sy);
      const x = riverX(wy);
      const w = 34 + Math.sin(wy * 0.007) * 8;
      left.push([x - w, sy]);
      right.push([x + w, sy]);
    }
    const poly = (pad: number) => {
      c.beginPath();
      left.forEach(([x, y], i) => (i ? c.lineTo(x - pad, y) : c.moveTo(x - pad, y)));
      for (let i = right.length - 1; i >= 0; i--) c.lineTo(right[i][0] + pad, right[i][1]);
      c.closePath();
    };
    c.fillStyle = "#c9b27a";
    poly(9);
    c.fill();
    const rg = c.createLinearGradient(0, 0, W, 0);
    rg.addColorStop(0, "#1e5a8a");
    rg.addColorStop(0.5, "#2b7bb9");
    rg.addColorStop(1, "#1e5a8a");
    c.fillStyle = rg;
    poly(0);
    c.fill();
    // 물결
    c.strokeStyle = "rgba(255,255,255,0.22)";
    c.lineWidth = 2;
    for (let i = 0; i < left.length; i += 2) {
      const [lx, y] = left[i];
      const [rx2] = right[i];
      const off = ((this.scroll * 0.6 + i * 13) % 20) - 10;
      c.beginPath();
      c.moveTo(lx + 10, y + off);
      c.lineTo(lx + (rx2 - lx) * 0.45, y + off);
      c.stroke();
    }

    // 도로 + 다리
    const ROAD = 900;
    const first = Math.floor(this.scroll / ROAD);
    for (let k = first; k <= first + 2; k++) {
      const wy = k * ROAD + 400;
      const sy = H - (wy - this.scroll);
      if (sy < -40 || sy > H + 40) continue;
      c.fillStyle = "rgba(0,0,0,0.25)";
      c.fillRect(0, sy - 11, W, 26);
      c.fillStyle = "#4b5563";
      c.fillRect(0, sy - 14, W, 26);
      c.strokeStyle = "#fde68a";
      c.lineWidth = 2;
      c.setLineDash([14, 12]);
      c.beginPath();
      c.moveTo(0, sy - 1);
      c.lineTo(W, sy - 1);
      c.stroke();
      c.setLineDash([]);
      const bx = riverX(wy);
      c.fillStyle = "#78716c";
      c.fillRect(bx - 52, sy - 18, 104, 34);
      c.fillStyle = "#a8a29e";
      c.fillRect(bx - 52, sy - 18, 104, 4);
      c.fillRect(bx - 52, sy + 12, 104, 4);
    }
  }

  private drawEnemy(c: CanvasRenderingContext2D, e: Enemy) {
    c.save();
    c.translate(e.x, e.y);
    c.rotate(e.rot);
    const sprite = e.kind === "pineapple" ? this.sprites.pineapple : this.sprites.fruit[e.kind];
    blit(c, sprite, 0, 0);
    if (e.kind === "pineapple") {
      drawFace(c, e.r * 0.62, e.r * 0.1, e.mouth);
      if (e.state === 3) {
        c.globalCompositeOperation = "lighter";
        c.fillStyle = `rgba(255,60,60,${0.15 + Math.sin(this.time * 12) * 0.1})`;
        c.beginPath();
        c.ellipse(0, e.r * 0.12, e.r * 0.74, e.r * 0.82, 0, 0, TAU);
        c.fill();
        c.globalCompositeOperation = "source-over";
      }
    }
    if (e.kind === "watermelon" && e.mouth > 0) {
      c.fillStyle = "#3b0a0a";
      c.beginPath();
      c.ellipse(0, e.r * 0.5, e.r * 0.18, e.r * 0.1 * e.mouth + 2, 0, 0, TAU);
      c.fill();
    }
    if (e.flash > 0) {
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.75;
      blit(c, sprite, 0, 0);
    }
    c.restore();

    // 대형 적 HP 바
    if (e.kind === "watermelon" && e.hp < e.maxHp) {
      const w = 70;
      c.fillStyle = "rgba(0,0,0,0.5)";
      c.fillRect(e.x - w / 2, e.y - e.r - 14, w, 5);
      c.fillStyle = "#4ade80";
      c.fillRect(e.x - w / 2, e.y - e.r - 14, (w * e.hp) / e.maxHp, 5);
    }
  }

  private drawMissile(c: CanvasRenderingContext2D, b: PlayerBullet) {
    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.angle);
    c.fillStyle = "#e2e8f0";
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(2.5, -3);
    c.lineTo(2.5, 6);
    c.lineTo(-2.5, 6);
    c.lineTo(-2.5, -3);
    c.closePath();
    c.fill();
    c.fillStyle = "#f43f5e";
    c.fillRect(-2.5, -3, 5, 2);
    c.fillStyle = "#64748b";
    c.beginPath();
    c.moveTo(-2.5, 3);
    c.lineTo(-5, 7);
    c.lineTo(5, 7);
    c.lineTo(2.5, 3);
    c.fill();
    c.globalCompositeOperation = "lighter";
    const g = c.createRadialGradient(0, 9, 0, 0, 9, 7);
    g.addColorStop(0, "#fff7ed");
    g.addColorStop(0.5, "rgba(251,146,60,0.8)");
    g.addColorStop(1, "rgba(251,146,60,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 9, 7, 0, TAU);
    c.fill();
    c.restore();
  }

  private drawMuzzle(c: CanvasRenderingContext2D, x: number, y: number) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const g = c.createRadialGradient(x, y, 0, x, y, 14);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.4, "rgba(103,232,249,0.6)");
    g.addColorStop(1, "rgba(103,232,249,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, 14, 0, TAU);
    c.fill();
    c.restore();
  }

  private drawShield(c: CanvasRenderingContext2D, x: number, y: number) {
    const t = this.time;
    const r = 40 + Math.sin(t * 6) * 1.5;
    c.save();
    c.translate(x, y);
    c.globalCompositeOperation = "lighter";
    const g = c.createRadialGradient(0, 0, r * 0.6, 0, 0, r);
    g.addColorStop(0, "rgba(34,211,238,0)");
    g.addColorStop(1, "rgba(34,211,238,0.28)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(165,243,252,0.85)";
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = t * 0.8 + (i * TAU) / 6;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.stroke();
    c.restore();
  }

  private drawParticles(c: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.type === "dot") {
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = Math.min(1, a * 1.5);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, Math.max(0.5, p.size * (0.4 + a * 0.6)), 0, TAU);
        c.fill();
      } else if (p.type === "spark") {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = a;
        c.strokeStyle = p.color;
        c.lineWidth = p.size;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
        c.stroke();
      } else if (p.type === "ring") {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = a;
        c.strokeStyle = p.color;
        c.lineWidth = 1 + a * 4;
        c.beginPath();
        c.arc(p.x, p.y, p.size + p.grow * (1 - a), 0, TAU);
        c.stroke();
      } else {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = a * 0.8;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, TAU);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }

  private drawTexts(c: CanvasRenderingContext2D) {
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const t of this.texts) {
      c.globalAlpha = Math.min(1, (t.life / t.max) * 2);
      c.font = `${t.size}px ${this.font}`;
      c.lineWidth = 3;
      c.strokeStyle = "rgba(0,0,0,0.7)";
      c.strokeText(t.text, t.x, t.y);
      c.fillStyle = t.color;
      c.fillText(t.text, t.x, t.y);
    }
    c.globalAlpha = 1;
  }

  private drawHud(c: CanvasRenderingContext2D) {
    c.textBaseline = "top";
    c.font = `12px ${this.font}`;
    c.lineWidth = 3;
    c.strokeStyle = "rgba(0,0,0,0.7)";
    const score = String(Math.floor(this.score)).padStart(8, "0");
    c.textAlign = "left";
    c.strokeText(`1UP ${score}`, 12, 12);
    c.fillStyle = "#fff";
    c.fillText(`1UP ${score}`, 12, 12);
    c.textAlign = "right";
    const hi = String(Math.max(this.hiScore, Math.floor(this.score))).padStart(8, "0");
    c.strokeText(`HI ${hi}`, W - 12, 12);
    c.fillStyle = "#fde047";
    c.fillText(`HI ${hi}`, W - 12, 12);

    if (this.boss) {
      const w = 300;
      const x = (W - w) / 2;
      const ratio = Math.max(0, this.boss.hp / this.boss.maxHp);
      c.fillStyle = "rgba(0,0,0,0.55)";
      c.fillRect(x - 2, 34, w + 4, 12);
      const g = c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, "#f43f5e");
      g.addColorStop(0.5, "#fb923c");
      g.addColorStop(1, "#facc15");
      c.fillStyle = g;
      c.fillRect(x, 36, w * ratio, 8);
      c.textAlign = "center";
      c.font = `9px ${this.font}`;
      c.fillStyle = "#fff";
      c.fillText("KING PINEAPPLE", W / 2, 50);
    }

    // 하단 상태 아이콘
    const p = this.player;
    c.textAlign = "left";
    c.textBaseline = "bottom";
    c.font = `10px ${this.font}`;
    c.fillStyle = "#fff";
    c.strokeText(`PW ${"■".repeat(p.power)}${"□".repeat(MAX_POWER - p.power)}`, 12, H - 10);
    c.fillText(`PW ${"■".repeat(p.power)}${"□".repeat(MAX_POWER - p.power)}`, 12, H - 10);
    c.textAlign = "right";
    const txt = `♥${p.lives}  B${p.bombs}`;
    c.strokeText(txt, W - 12, H - 10);
    c.fillText(txt, W - 12, H - 10);
  }

  private drawBanner(c: CanvasRenderingContext2D) {
    const b = this.banner!;
    const a = Math.min(1, b.life * 2);
    c.save();
    c.globalAlpha = a;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const y = H * 0.4;
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.fillRect(0, y - 34, W, 68);
    c.font = `26px ${this.font}`;
    c.lineWidth = 5;
    c.strokeStyle = "rgba(0,0,0,0.8)";
    c.strokeText(b.text, W / 2, y - 8);
    c.fillStyle = b.color;
    if (b.text.startsWith("WARNING") && Math.floor(this.time * 6) % 2) c.fillStyle = "#fff";
    c.fillText(b.text, W / 2, y - 8);
    c.font = `10px ${this.font}`;
    c.fillStyle = "#e2e8f0";
    c.fillText(b.sub, W / 2, y + 20);
    c.restore();
  }
}

export function droneCount(power: number) {
  return power >= 8 ? 4 : power >= 4 ? 2 : 0;
}

export function missileCount(power: number) {
  if (power >= 10) return 32;
  if (power >= 9) return 24;
  if (power >= 7) return 16;
  if (power >= 5) return 8;
  return 0;
}

export function shotCount(power: number) {
  if (power <= 1) return 2;
  if (power === 2) return 16;
  if (power <= 5) return 28;
  if (power <= 7) return 36;
  return 44;
}

const WEAPON_NAMES = [
  "TWIN SHOT",
  "16-WAY SPREAD",
  "28-WAY WIDE BLASTER",
  "28-WAY + 2 DRONES",
  "+ 8 HOMING MISSILES",
  "36-WAY MEGA BLASTER",
  "+ 16 HOMING MISSILES",
  "44-WAY + 4 DRONES",
  "+ 24 HOMING MISSILES",
  "MAX: 32 HOMING MISSILES",
];

export function weaponName(power: number) {
  return WEAPON_NAMES[Math.max(1, Math.min(WEAPON_NAMES.length, power)) - 1];
}
