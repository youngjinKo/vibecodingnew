/**
 * WebAudio로 즉석 합성하는 효과음 + 배경음악 (외부 음원 파일 없음)
 * - 브라우저 정책상 첫 키 입력/클릭 이후에 소리가 납니다.
 */

type Track = "stage" | "boss";

const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface Chord {
  root: number;
  minor: boolean;
}

const TRACKS: Record<Track, { bpm: number; chords: Chord[]; lead: (number | null)[] }> = {
  // Am - F - C - G
  stage: {
    bpm: 138,
    chords: [
      { root: 57, minor: true },
      { root: 53, minor: false },
      { root: 48, minor: false },
      { root: 55, minor: false },
    ],
    // 8분음표 단위 멜로디 (4마디 x 8), null = 쉼표
    lead: [
      76, null, 74, 76, 79, null, 76, 74,
      72, null, 69, 72, 77, null, 76, 74,
      72, null, 74, 76, 79, null, 81, 79,
      74, null, 76, 74, 71, null, 67, null,
    ],
  },
  // Dm - Bb - Gm - A
  boss: {
    bpm: 162,
    chords: [
      { root: 50, minor: true },
      { root: 46, minor: false },
      { root: 43, minor: true },
      { root: 45, minor: false },
    ],
    lead: [
      74, 77, 81, 77, 74, 77, 81, 86,
      82, 77, 74, 77, 82, 86, 89, 86,
      79, 82, 86, 82, 79, 82, 86, 91,
      81, 85, 88, 85, 81, 76, 73, 69,
    ],
  },
};

export class Sound {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private last: Record<string, number> = {};

  muted = false;
  bgmOn = true;

  private track: Track | null = null;
  private pausedTrack: Track | null = null;
  private step = 0;
  private nextTime = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  /* ------------------------------------------------------------ */
  /* 기본 설정                                                     */
  /* ------------------------------------------------------------ */

  private get(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ac) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      const ac = new Ctor();
      this.ac = ac;
      this.master = ac.createGain();
      this.master.gain.value = 0.6;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp);
      comp.connect(ac.destination);
      this.sfxBus = ac.createGain();
      this.sfxBus.gain.value = 0.9;
      this.sfxBus.connect(this.master);
      this.musicBus = ac.createGain();
      this.musicBus.gain.value = 0.32;
      this.musicBus.connect(this.master);
      const len = ac.sampleRate;
      this.noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ac.state === "suspended") void this.ac.resume();
    return this.ac;
  }

  unlock() {
    this.get();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ac) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ac.currentTime, 0.03);
    }
  }

  setBgm(on: boolean) {
    this.bgmOn = on;
    if (this.musicBus && this.ac) {
      this.musicBus.gain.setTargetAtTime(on ? 0.32 : 0, this.ac.currentTime, 0.05);
    }
  }

  /** 같은 효과음이 너무 촘촘하게 겹치지 않도록 제한 */
  private throttle(key: string, ms: number) {
    const now = performance.now();
    if (now - (this.last[key] ?? 0) < ms) return false;
    this.last[key] = now;
    return true;
  }

  private tone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
    bus: "sfx" | "music" = "sfx",
    at?: number,
  ) {
    const ac = this.get();
    const out = bus === "sfx" ? this.sfxBus : this.musicBus;
    if (!ac || !out || (bus === "sfx" && this.muted)) return;
    const t = (at ?? ac.currentTime) + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  private noise(
    dur: number,
    vol: number,
    freq: number,
    opts: { type?: BiquadFilterType; endFreq?: number; delay?: number; bus?: "sfx" | "music"; at?: number } = {},
  ) {
    const ac = this.get();
    const bus = opts.bus ?? "sfx";
    const out = bus === "sfx" ? this.sfxBus : this.musicBus;
    if (!ac || !out || !this.noiseBuf || (bus === "sfx" && this.muted)) return;
    const t = (opts.at ?? ac.currentTime) + (opts.delay ?? 0);
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = opts.type ?? "lowpass";
    filter.frequency.setValueAtTime(freq, t);
    if (opts.endFreq) filter.frequency.exponentialRampToValueAtTime(opts.endFreq, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  /* ------------------------------------------------------------ */
  /* 효과음                                                        */
  /* ------------------------------------------------------------ */

  /** 아군 연사 (파워가 높을수록 두껍게) */
  shot(power: number) {
    if (!this.throttle("shot", 75)) return;
    this.tone(1700, 700, 0.05, "square", 0.016);
    if (power >= 3) this.tone(900, 380, 0.06, "sawtooth", 0.012);
    if (power >= 4) this.noise(0.04, 0.03, 6000, { type: "highpass" });
  }
  laser() {
    if (!this.throttle("laser", 160)) return;
    this.tone(2400, 1200, 0.07, "sine", 0.02);
  }
  missile() {
    if (!this.throttle("missile", 200)) return;
    this.noise(0.25, 0.06, 1200, { type: "bandpass", endFreq: 4000 });
    this.tone(200, 600, 0.2, "triangle", 0.03);
  }
  enemyShot() {
    if (!this.throttle("eshot", 110)) return;
    this.tone(620, 260, 0.09, "sine", 0.035);
  }
  hit() {
    if (!this.throttle("hit", 45)) return;
    this.tone(320, 150, 0.04, "square", 0.018);
  }
  /** 과일 격파 - "뽁!" + 과즙 튀는 소리 */
  pop() {
    if (!this.throttle("pop", 30)) return;
    this.tone(520, 1400, 0.08, "sine", 0.1);
    this.noise(0.16, 0.09, 3000, { endFreq: 400 });
  }
  bigExplode() {
    this.noise(1.0, 0.4, 1600, { endFreq: 60 });
    this.tone(150, 35, 0.8, "sawtooth", 0.12);
    this.tone(90, 30, 1.0, "sine", 0.3);
  }
  itemAppear() {
    if (!this.throttle("itemAppear", 120)) return;
    this.tone(1320, 1320, 0.07, "triangle", 0.05);
    this.tone(1760, 1760, 0.1, "triangle", 0.05, 0.07);
  }
  powerup() {
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => {
      this.tone(f, f, 0.1, "square", 0.04, i * 0.05);
      this.tone(f * 2, f * 2, 0.08, "sine", 0.025, i * 0.05);
    });
  }
  maxPower() {
    [523, 659, 784, 1047, 784, 1047, 1319, 1568, 2093].forEach((f, i) =>
      this.tone(f, f, 0.12, "square", 0.045, i * 0.06),
    );
  }
  item() {
    this.tone(880, 1760, 0.14, "triangle", 0.09);
  }
  shield() {
    this.tone(300, 1000, 0.22, "sine", 0.1);
    this.tone(450, 1500, 0.22, "sine", 0.05, 0.05);
  }
  shieldBreak() {
    this.noise(0.3, 0.15, 5000, { type: "highpass", endFreq: 800 });
    this.tone(1200, 300, 0.25, "square", 0.04);
  }
  bomb() {
    this.noise(1.4, 0.45, 3500, { endFreq: 50 });
    this.tone(95, 25, 1.2, "sine", 0.4);
    this.tone(400, 60, 0.6, "sawtooth", 0.08);
  }
  die() {
    this.noise(1.1, 0.35, 1200, { endFreq: 60 });
    this.tone(440, 50, 0.9, "sawtooth", 0.1);
    this.tone(330, 40, 1.1, "square", 0.05, 0.1);
  }
  respawn() {
    this.tone(200, 1200, 0.5, "triangle", 0.07);
    this.tone(300, 1800, 0.5, "sine", 0.04, 0.05);
  }
  warning() {
    for (let i = 0; i < 4; i++) {
      this.tone(440, 440, 0.22, "square", 0.05, i * 0.5);
      this.tone(330, 330, 0.22, "square", 0.05, i * 0.5 + 0.25);
    }
  }
  bossRoar() {
    this.tone(180, 60, 0.9, "sawtooth", 0.12);
    this.tone(120, 45, 1.0, "square", 0.06, 0.05);
    this.noise(0.8, 0.15, 900, { endFreq: 120 });
  }
  extend() {
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.12, "triangle", 0.08, i * 0.09));
  }
  bulletCancel() {
    if (!this.throttle("cancel", 200)) return;
    this.tone(2000, 3000, 0.2, "sine", 0.04);
  }
  start() {
    [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 0.12, "square", 0.05, i * 0.08));
    this.tone(1047, 1047, 0.35, "square", 0.05, 0.32);
  }
  pause() {
    this.tone(988, 988, 0.06, "square", 0.04);
    this.tone(1319, 1319, 0.08, "square", 0.04, 0.07);
  }
  stageClear() {
    const seq = [523, 659, 784, 1047, 0, 988, 1047, 1319];
    seq.forEach((f, i) => f && this.tone(f, f, 0.16, "square", 0.05, i * 0.13));
    this.tone(1568, 1568, 0.6, "triangle", 0.06, seq.length * 0.13);
  }
  gameOver() {
    [392, 370, 349, 330].forEach((f, i) => this.tone(f, f * 0.98, 0.35, "triangle", 0.07, i * 0.38));
    this.tone(262, 130, 1.2, "sawtooth", 0.05, 1.5);
  }

  /* ------------------------------------------------------------ */
  /* 배경음악 (스텝 시퀀서)                                          */
  /* ------------------------------------------------------------ */

  playMusic(track: Track) {
    if (this.track === track && this.timer) return;
    const ac = this.get();
    if (!ac) return;
    this.track = track;
    this.pausedTrack = null;
    this.step = 0;
    this.nextTime = ac.currentTime + 0.08;
    if (!this.timer) this.timer = setInterval(this.schedule, 25);
  }

  stopMusic() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.track = null;
    this.pausedTrack = null;
  }

  pauseMusic() {
    if (!this.track) return;
    const t = this.track;
    this.stopMusic();
    this.pausedTrack = t;
  }

  resumeMusic() {
    if (this.pausedTrack) this.playMusic(this.pausedTrack);
  }

  private schedule = () => {
    const ac = this.ac;
    if (!ac || !this.track) return;
    const spec = TRACKS[this.track];
    const stepDur = 60 / spec.bpm / 4; // 16분음표
    while (this.nextTime < ac.currentTime + 0.12) {
      if (this.bgmOn && !this.muted) this.playStep(spec, this.step, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step = (this.step + 1) % 64;
    }
  };

  private playStep(
    spec: (typeof TRACKS)[Track],
    step: number,
    t: number,
    sd: number,
  ) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chord = spec.chords[bar];
    const third = chord.minor ? 3 : 4;
    const tones = [0, third, 7, 12, 12 + third, 19];
    const boss = this.track === "boss";

    // 드럼
    if (s % 4 === 0) this.tone(150, 40, 0.18, "sine", 0.9, 0, "music", t); // 킥
    if (boss && s % 4 === 2 && s !== 10) this.tone(150, 40, 0.12, "sine", 0.5, 0, "music", t);
    if (s === 4 || s === 12) this.noise(0.14, 0.45, 2500, { type: "bandpass", bus: "music", at: t }); // 스네어
    if (s % 2 === 0) this.noise(0.04, 0.18, 8000, { type: "highpass", bus: "music", at: t }); // 하이햇

    // 베이스 (8분음표, 옥타브 왕복)
    if (s % 2 === 0) {
      const n = chord.root - 12 + (s % 4 === 2 ? 12 : 0);
      this.tone(midi(n), midi(n), sd * 1.8, "sawtooth", 0.22, 0, "music", t);
      this.tone(midi(n), midi(n), sd * 1.8, "triangle", 0.3, 0, "music", t);
    }

    // 아르페지오
    const arp = [0, 1, 2, 3, 2, 1, 0, 1, 0, 2, 3, 4, 3, 2, 1, 2];
    const an = chord.root + 12 + tones[arp[s]];
    this.tone(midi(an), midi(an), sd * 0.9, "square", boss ? 0.07 : 0.055, 0, "music", t);

    // 멜로디 (8분음표)
    if (s % 2 === 0) {
      const note = spec.lead[bar * 8 + s / 2];
      if (note) {
        this.tone(midi(note), midi(note), sd * 1.9, "square", 0.09, 0, "music", t);
        this.tone(midi(note) * 1.005, midi(note) * 1.005, sd * 1.9, "sawtooth", 0.04, 0, "music", t);
      }
    }
  }
}
