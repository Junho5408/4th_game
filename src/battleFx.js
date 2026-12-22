// 전투 효과: 마법마다 다른 빛, 불꽃, 잎, 안개 조각들. rigGL.js 의 fxSprite 로 그린다.
// 모든 효과는 '작은 조각(particle)' 목록 하나로 움직인다. 좌표는 게임 px.
const GLOW = 0;
const RING = 1;
const STAR = 2;
const LEAF = 3;
const SMOKE = 4;
const SHARD = 6;
const FLAME = 7;
const TAU = Math.PI * 2;

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

// 색 묶음: core 밝은 가운데, main 본색, dark 끝색
export const PALETTE = {
  flame: { core: 0xffe28a, main: 0xff8a2a, dark: 0xc93a12 },
  foxfire: { core: 0xd8f6ff, main: 0x58b8ff, dark: 0x3b4fd0 },
  moss: { core: 0xd9f59a, main: 0x7fbf4a, dark: 0x3f7a34 },
  mist: { core: 0xf2fbff, main: 0xa9c6dc, dark: 0x6f8aa8 },
  shadow: { core: 0xd9a8ff, main: 0x8a4fd0, dark: 0x3b1d66 },
  star: { core: 0xffffff, main: 0xffe08a, dark: 0xf0a83c },
  heal: { core: 0xfff6cf, main: 0xffd36a, dark: 0x9fdc7a },
  ice: { core: 0xffffff, main: 0x9fe0ff, dark: 0x4f9be0 },
  venom: { core: 0xe6ffa0, main: 0x9ad03a, dark: 0x6a3f9a },
  hit: { core: 0xfff4d0, main: 0xffc25a, dark: 0xff8a2a },
};

export class Effects {
  constructor() {
    this.list = [];
    this.queue = []; // 조금 뒤에 할 일
    this.time = 0;
  }

  at(delay, fn) { this.queue.push({ t: this.time + delay, fn }); }

  // from 초 동안 rate(초당 개수)로 계속 만든다
  emit(delay, dur, rate, fn) {
    const n = Math.round(dur * rate);
    for (let i = 0; i < n; i += 1) this.at(delay + (i / n) * dur, () => fn(i / n));
  }

  add(p) {
    this.list.push({
      x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, age: 0, life: 0.6, s0: 10, s1: 0, ratio: 1, rot: 0, vr: 0,
      alpha: 1, kind: GLOW, add: 1, layer: 'front', fadeIn: 0.12, c0: 0xffffff, c1: null, ...p,
    });
  }

  update(dt) {
    this.time += dt;
    const due = this.queue.filter((q) => q.t <= this.time);
    if (due.length) {
      this.queue = this.queue.filter((q) => q.t > this.time);
      due.forEach((q) => q.fn());
    }
    for (const p of this.list) {
      p.age += dt;
      if (p.path) { p.path(Math.min(1, p.age / p.life), p); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }

  draw(gl, layer) {
    for (const p of this.list) {
      if (p.layer !== layer) continue;
      const u = p.age / p.life;
      const a = p.alpha * Math.min(1, u / p.fadeIn) * (1 - Math.max(0, (u - 0.55) / 0.45) ** 1.5);
      const s = p.s0 + (p.s1 - p.s0) * (1 - (1 - u) ** 2);
      const c0 = rgb(p.c0);
      const c1 = rgb(p.c1 === null ? p.c0 : p.c1);
      const c = [0, 1, 2].map((i) => c0[i] + (c1[i] - c0[i]) * u);
      if (s > 0.2 && a > 0.004) gl.fxSprite(p.x, p.y, s, s * p.ratio, p.rot, [...c, a], p.kind, p.add);
    }
  }

  // ---------------------------------------------------------------- 자주 쓰는 모양
  flash(x, y, size, color, life = 0.22) {
    this.add({ x, y, s0: size * 0.6, s1: size, c0: color, life, fadeIn: 0.05 });
  }

  ring(x, y, r0, r1, color, life = 0.45, o = {}) {
    this.add({ x, y, s0: r0, s1: r1, c0: color, life, kind: RING, fadeIn: 0.05, ...o });
  }

  burst(x, y, n, speed, make) {
    for (let i = 0; i < n; i += 1) {
      const a = rnd(0, TAU);
      const v = speed * rnd(0.35, 1);
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3.2, rot: a, ...make(a, i) });
    }
  }

  // 등불(from: 함수)로 빛이 모여든다 + 발밑에 마법진
  gather(from, feet, pal, dur = 0.5) {
    const c = PALETTE[pal];
    this.ring(feet.x, feet.y, 30, 104, c.main, dur + 0.55, { ratio: 0.26, layer: 'back', alpha: 0.75, fadeIn: 0.3 });
    this.ring(feet.x, feet.y, 14, 70, c.core, dur + 0.45, { ratio: 0.26, layer: 'back', alpha: 0.5, fadeIn: 0.35 });
    this.add({ x: feet.x, y: feet.y - 6, s0: 60, s1: 150, ratio: 0.4, c0: c.main, life: dur + 0.5, alpha: 0.35, layer: 'back', fadeIn: 0.35 });
    this.emit(0, dur * 0.8, 46, () => {
      const a = rnd(0, TAU);
      const r = rnd(55, 120);
      const spin = rnd(1.2, 2.4);
      this.add({
        life: rnd(0.26, 0.42), s0: rnd(5, 9), s1: 2, c0: c.main, c1: c.core, kind: Math.random() < 0.3 ? STAR : GLOW, fadeIn: 0.3,
        path: (u, p) => {
          const f = from();
          const q = (1 - u) ** 1.4;
          p.x = f.x + Math.cos(a + u * spin) * r * q;
          p.y = f.y + Math.sin(a + u * spin) * r * q;
        },
      });
    });
    this.emit(0.1, dur, 22, () => this.add({
      x: feet.x + rnd(-70, 70), y: feet.y + rnd(-10, 8), vy: rnd(-190, -90), life: rnd(0.4, 0.75), s0: rnd(3, 6), s1: 1, c0: c.main, layer: Math.random() < 0.5 ? 'back' : 'front',
    }));
  }

  // 날아가는 구슬. curve: 위로 휘는 높이
  shoot(delay, dur, from, to, { curve = 40, size = 20, pal, tail }) {
    const c = PALETTE[pal];
    this.at(delay, () => {
      const a = { ...from() };
      this.flash(a.x, a.y, size * 3.4, c.core);
      const go = (u) => {
        const q = u ** 1.35; // 점점 빠르게
        return { x: a.x + (to.x - a.x) * q, y: a.y + (to.y - a.y) * q - Math.sin(Math.PI * q) * curve };
      };
      const ride = (o) => this.add({ life: dur, fadeIn: 0.02, alpha: 1, ...o, path: (u, p) => Object.assign(p, go(u)) });
      ride({ s0: size * 2.6, s1: size * 3, c0: c.main, alpha: 0.75 });
      ride({ s0: size, s1: size * 1.1, c0: c.core });
      const n = Math.round(dur * 90);
      for (let i = 0; i < n; i += 1) this.at((i / n) * dur, () => tail(go(i / n), a));
    });
  }

  // ---------------------------------------------------------------- 때리기
  // 등불로 친 자리: 번쩍임, 불티, 고리
  strike(x, y, power = 1) {
    const c = PALETTE.hit;
    this.flash(x, y, 100 * power, c.core, 0.2);
    this.add({ x, y, s0: 30, s1: 88 * power, c0: 0xffffff, life: 0.2, kind: STAR, rot: rnd(0, 1), fadeIn: 0.05 });
    this.ring(x, y, 10, 72 * power, c.main, 0.32);
    this.burst(x, y, 20, 460 * power, () => ({ life: rnd(0.25, 0.55), s0: rnd(5, 11), s1: 1, ratio: 0.45, kind: SHARD, c0: c.core, c1: c.dark, g: 500 }));
  }

  // 몬스터에게 맞은 자리
  thump(x, y, strong) {
    this.flash(x, y, strong ? 130 : 80, 0xffd9c0, 0.18);
    this.ring(x, y, 12, strong ? 110 : 62, 0xffb09a, 0.3);
    this.burst(x, y, strong ? 20 : 11, strong ? 480 : 330, () => ({ life: rnd(0.2, 0.45), s0: rnd(4, 9), s1: 1, ratio: 0.45, kind: SHARD, c0: 0xffffff, c1: 0xff7a5a, g: 420 }));
  }

  // 방어: 등불 앞의 빛 방패
  shield(x, y, hit = false) {
    const c = PALETTE.heal;
    this.ring(x, y, hit ? 66 : 20, hit ? 98 : 80, c.core, hit ? 0.35 : 0.6, { ratio: 1.35, alpha: 0.9 });
    this.add({ x, y, s0: 60, s1: 96, ratio: 1.35, c0: c.main, life: hit ? 0.3 : 0.6, alpha: 0.4 });
    if (hit) this.burst(x + 40, y, 12, 380, () => ({ life: rnd(0.2, 0.4), s0: rnd(4, 8), s1: 1, kind: STAR, c0: c.core }));
  }

  // 땅에 닿을 때 먼지
  dust(x, y, n = 7, size = 1) {
    for (let i = 0; i < n; i += 1) {
      const d = rnd(-1, 1);
      this.add({
        x: x + d * 26 * size, y: y + rnd(-3, 4), vx: d * 130 * size, vy: rnd(-46, -8), drag: 4, life: rnd(0.3, 0.6), s0: 6 * size, s1: rnd(16, 26) * size,
        ratio: 0.7, kind: SMOKE, add: 0, c0: 0xcabfa4, alpha: 0.42, layer: 'back',
      });
    }
  }

  quake(x, y) {
    this.dust(x, y, 18, 2);
    this.ring(x, y, 30, 210, 0xe8d6a8, 0.5, { ratio: 0.24, alpha: 0.8, layer: 'back' });
    for (let i = 0; i < 14; i += 1) {
      this.add({ x: x + rnd(-90, 90), y, vx: rnd(-90, 90), vy: rnd(-420, -180), g: 1300, life: rnd(0.4, 0.65), s0: rnd(4, 10), s1: 3, kind: SHARD, add: 0, c0: 0x8a7a58, rot: rnd(0, 3), vr: rnd(-9, 9) });
    }
  }

  // 쓰러진 적이 빛 조각으로 흩어진다
  vanish(x, y, w, h) {
    this.emit(0.25, 0.75, 46, (u) => this.add({
      x: x + rnd(-0.4, 0.4) * w, y: y - rnd(0, 0.85) * h * (1 - u * 0.5), vx: rnd(-20, 20), vy: rnd(-120, -40), life: rnd(0.5, 1), s0: rnd(4, 9), s1: 1,
      c0: 0xffe9b0, c1: 0x9fdc7a, kind: Math.random() < 0.35 ? STAR : GLOW,
    }));
  }

  // ---------------------------------------------------------------- 마법
  // from: 등불 위치를 돌려주는 함수, to: 적 가운데, base: 적 발밑, me: 리오 가운데, feet: 리오 발밑, release: 내지르는 순간(초)
  // 돌려주는 값: 적(또는 리오)에게 닿는 시간 (ms)
  spell(id, { from, to, base, me, feet, release }) {
    const run = SPELL_FX[id] || SPELL_FX.star;
    this.gather(from, feet, run.pal, release * 0.85);
    return Math.round((release + run.go(this, { from, to, base, me, feet, release })) * 1000);
  }

  // 병 던지기: 빙글빙글 돌며 날아가 깨진다
  bottle(id, { from, to, release }) {
    const pal = { bomb: 'mist', icebottle: 'ice', venom: 'venom' }[id] || 'mist';
    const c = PALETTE[pal];
    const fly = 0.36;
    this.at(release, () => {
      const a = { ...from };
      const path = (r) => (u, p) => {
        p.x = a.x + (to.x - a.x) * u;
        p.y = a.y + (to.y - a.y) * u - Math.sin(Math.PI * u) * 120;
        if (r) p.rot = u * 14;
      };
      this.add({ life: fly, s0: 24, s1: 24, c0: c.main, alpha: 0.7, path: path(false) });
      this.add({ life: fly, s0: 15, s1: 15, ratio: 0.9, kind: SHARD, add: 0, c0: c.main, path: path(true), fadeIn: 0.01 });
    });
    this.at(release + fly, () => {
      this.flash(to.x, to.y, 120, c.core);
      this.ring(to.x, to.y, 14, 100, c.main);
      this.burst(to.x, to.y, 16, 420, () => ({ life: rnd(0.3, 0.6), s0: rnd(5, 11), s1: 2, ratio: 0.6, kind: SHARD, c0: c.core, c1: c.main, g: 700, vr: rnd(-8, 8) }));
      this.puffs(to.x, to.y, pal, 14);
    });
    return Math.round((release + fly) * 1000);
  }

  puffs(x, y, pal, n) {
    const c = PALETTE[pal];
    for (let i = 0; i < n; i += 1) {
      this.add({
        x: x + rnd(-60, 60), y: y + rnd(-40, 50), vx: rnd(-46, 46), vy: rnd(-34, 8), drag: 1.2, life: rnd(0.7, 1.25), s0: rnd(14, 26), s1: rnd(46, 74),
        kind: SMOKE, add: 0.15, c0: pick([c.core, c.main]), c1: c.main, alpha: 0.4, rot: rnd(0, TAU), vr: rnd(-0.6, 0.6), fadeIn: 0.25,
      });
    }
  }

  // 회복: 빛 알갱이가 몸을 타고 오른다
  heal(x, y, h, pal = 'heal') {
    const c = PALETTE[pal];
    this.add({ x, y: y - h * 0.45, s0: 70, s1: 150, ratio: 1.3, c0: c.main, life: 0.9, alpha: 0.5, fadeIn: 0.3 });
    this.ring(x, y, 20, 96, c.core, 0.7, { ratio: 0.26, layer: 'back' });
    this.at(0.18, () => this.ring(x, y, 20, 96, c.main, 0.7, { ratio: 0.26, layer: 'back' }));
    this.emit(0, 0.6, 50, (u) => {
      const a = u * 15 + rnd(-0.5, 0.5);
      this.add({
        life: rnd(0.6, 0.95), s0: rnd(5, 11), s1: 2, kind: Math.random() < 0.45 ? STAR : GLOW, c0: c.core, c1: pick([c.main, c.dark]),
        path: (v, p) => { p.x = x + Math.cos(a + v * 3) * 58 * (1 - v * 0.4); p.y = y - 10 - v * h * 0.85 + Math.sin(a + v * 3) * 12; },
      });
    });
  }
}

const flameTail = (fx, pal) => (at) => {
  const c = PALETTE[pal];
  fx.add({ x: at.x + rnd(-5, 5), y: at.y + rnd(-5, 5), vx: rnd(-70, 10), vy: rnd(-50, 20), life: rnd(0.24, 0.46), s0: rnd(17, 27), s1: 4, kind: FLAME, add: 0.4, rot: Math.PI * 0.5 + Math.PI + rnd(-0.3, 0.3), c0: c.main, c1: c.dark });
};

const flameBurst = (fx, to, pal, size = 1) => {
  const c = PALETTE[pal];
  fx.flash(to.x, to.y, 170 * size, c.core, 0.26);
  fx.ring(to.x, to.y, 16, 118 * size, c.main, 0.4);
  // 발치에서 치솟는 불길: 위로 오르며 가늘어진다
  for (let i = 0; i < 26 * size; i += 1) {
    const off = rnd(-1, 1);
    fx.at(rnd(0, 0.16), () => fx.add({
      x: to.x + off * 66 * size, y: to.y + 74 - Math.abs(off) * 10 - rnd(0, 46), vy: rnd(-210, -110) * (1.3 - Math.abs(off) * 0.6), vx: -off * 30, drag: 1.2,
      life: rnd(0.28, 0.6), s0: rnd(26, 44) * size, s1: 14, ratio: 1.7, kind: FLAME, add: 0.45, c0: c.main, c1: c.dark, rot: off * 0.18, alpha: 0.8,
    }));
  }
  fx.burst(to.x, to.y, 18, 420 * size, () => ({ life: rnd(0.35, 0.8), s0: rnd(3, 6), s1: 1, c0: c.core, c1: c.dark, g: 260 }));
};

// go: 내지른 뒤 닿기까지 걸리는 시간(초)을 돌려준다
const SPELL_FX = {
  flame: { pal: 'flame', go(fx, { from, to, release }) {
    fx.shoot(release, 0.3, from, to, { pal: 'flame', size: 21, curve: 26, tail: flameTail(fx, 'flame') });
    fx.at(release + 0.3, () => flameBurst(fx, to, 'flame'));
    return 0.3;
  } },
  // 여우불 셋이 서로 다른 길로 휘어 날아간다
  foxfire: { pal: 'foxfire', go(fx, { from, to, release }) {
    [[0, 130], [0.07, -70], [0.14, 34]].forEach(([d, curve], i) => {
      const aim = { x: to.x + (i - 1) * 26, y: to.y + (i - 1) * 24 };
      fx.shoot(release + d, 0.36, from, aim, { pal: 'foxfire', size: 17, curve, tail: flameTail(fx, 'foxfire') });
      fx.at(release + d + 0.36, () => flameBurst(fx, aim, 'foxfire', i === 2 ? 1.15 : 0.6));
    });
    return 0.5;
  } },
  // 잎바람이 날아간 뒤 땅에서 덩굴잎이 솟아 적을 감는다
  mossbind: { pal: 'moss', go(fx, { from, to, base, release }) {
    const c = PALETTE.moss;
    fx.at(release, () => {
      const a = { ...from() };
      fx.flash(a.x, a.y, 70, c.core);
      for (let i = 0; i < 16; i += 1) {
        const off = rnd(-34, 34);
        const ph = rnd(0, TAU);
        fx.add({
          life: rnd(0.26, 0.42), s0: rnd(9, 14), s1: 10, ratio: 0.8, kind: LEAF, add: 0, c0: pick([c.main, c.dark, c.core]), fadeIn: 0.05,
          path: (u, p) => { p.x = a.x + (to.x - a.x) * u; p.y = a.y + (base.y - 30 - a.y) * u + Math.sin(u * 7 + ph) * 16 + off * u; p.rot = u * 9 + ph; },
        });
      }
    });
    fx.at(release + 0.3, () => {
      fx.ring(base.x, base.y - 4, 26, 124, c.main, 0.9, { ratio: 0.26, layer: 'back' });
      fx.dust(base.x, base.y, 8, 1.4);
      for (let k = 0; k < 3; k += 1) {
        for (let i = 0; i < 15; i += 1) { // 나선으로 감아 오르는 잎
          fx.at(i * 0.016 + k * 0.03, () => {
            const q = i / 14;
            const a = q * 7 + (k * TAU) / 3;
            const y = base.y - 8 - q * (base.y - to.y) * 1.75;
            fx.add({
              life: 0.95 - q * 0.25, s0: 4, s1: 17, ratio: 0.85, kind: LEAF, add: 0, c0: pick([c.main, c.dark, c.main]), layer: Math.sin(a) > 0 ? 'front' : 'back', fadeIn: 0.1,
              path: (u, p) => { const r = 86 - 26 * Math.min(1, u * 2.2); p.x = base.x + Math.cos(a) * r; p.y = y + Math.sin(a) * r * 0.26; p.rot = a + 1.4 + q; },
            });
          });
        }
      }
    });
    return 0.52;
  } },
  // 안개가 낮게 밀려가 적을 덮는다
  mist: { pal: 'mist', go(fx, { from, to, base, release }) {
    const c = PALETTE.mist;
    fx.at(release, () => {
      const a = { ...from() };
      fx.flash(a.x, a.y, 80, c.core);
      for (let i = 0; i < 26; i += 1) {
        const y1 = to.y + rnd(-60, base.y - to.y);
        const x1 = to.x + rnd(-86, 86);
        const bob = rnd(0, TAU);
        fx.add({
          life: rnd(1.05, 1.5), s0: rnd(10, 18), s1: rnd(52, 82), kind: SMOKE, add: 0.1, c0: pick([c.core, c.main]), c1: c.main, alpha: 0.42, rot: rnd(0, TAU),
          path: (u, p) => { const q = 1 - (1 - Math.min(1, u * 2.6)) ** 2; p.x = a.x + (x1 - a.x) * q + Math.sin(u * 4 + bob) * 8; p.y = a.y + (y1 - a.y) * q; p.rot += 0.004; },
        });
      }
    });
    fx.at(release + 0.4, () => {
      fx.ring(to.x, to.y, 30, 128, c.core, 0.5, { alpha: 0.6 });
      fx.burst(to.x, to.y, 10, 260, () => ({ life: rnd(0.4, 0.7), s0: rnd(5, 9), s1: 1, kind: STAR, c0: c.core }));
    });
    return 0.42;
  } },
  // 적에게서 빛을 뽑아 등불로 가져온다
  drain: { pal: 'shadow', go(fx, { from, to, release }) {
    const c = PALETTE.shadow;
    fx.at(release, () => {
      fx.add({ x: to.x, y: to.y, s0: 130, s1: 40, c0: c.dark, c1: c.main, life: 0.5, add: 0.1, alpha: 0.75 });
      fx.ring(to.x, to.y, 130, 24, c.main, 0.4);
    });
    fx.emit(release + 0.25, 0.4, 60, () => {
      const a = { x: to.x + rnd(-44, 44), y: to.y + rnd(-50, 50) };
      const bend = rnd(-90, 90);
      fx.add({
        life: rnd(0.36, 0.5), s0: rnd(9, 15), s1: 5, c0: c.main, c1: 0xffc9f0, fadeIn: 0.2,
        path: (u, p) => { const f = from(); const q = u * u; p.x = a.x + (f.x - a.x) * q; p.y = a.y + (f.y - a.y) * q + Math.sin(Math.PI * q) * bend; },
      });
    });
    return 0.28;
  } },
  // 하늘에서 별이 쏟아진다
  star: { pal: 'star', go(fx, { from, to, base, release }) {
    const c = PALETTE.star;
    fx.at(release - 0.08, () => { // 등불에서 하늘로 쏘아 올린 빛
      const a = { ...from() };
      fx.add({ life: 0.24, s0: 26, s1: 40, c0: c.core, path: (u, p) => { p.x = a.x + 90 * u; p.y = a.y - 420 * u * u; } });
    });
    for (let i = 0; i < 9; i += 1) {
      const last = i === 8;
      const x = last ? to.x : to.x + rnd(-84, 84);
      const y = last ? to.y : rnd(to.y - 20, base.y - 6);
      const size = last ? 34 : rnd(13, 20);
      const t0 = release + 0.16 + i * 0.045 + (last ? 0.05 : 0);
      const fly = 0.24;
      fx.at(t0, () => {
        const go = (u, p) => { p.x = x - 150 * (1 - u); p.y = y - 420 * (1 - u); };
        fx.add({ life: fly, s0: size * 1.9, s1: size * 1.9, c0: c.main, path: go, fadeIn: 0.02 });
        fx.add({ life: fly, s0: size, s1: size, c0: c.core, kind: STAR, path: go, fadeIn: 0.02 });
        for (let k = 0; k < 9; k += 1) fx.at((k / 9) * fly, () => { const p = {}; go(k / 9, p); fx.add({ ...p, life: 0.3, s0: size * 0.8, s1: 1, c0: c.main, c1: c.dark }); });
      });
      fx.at(t0 + fly, () => {
        fx.flash(x, y, last ? 210 : 70, c.core, last ? 0.34 : 0.2);
        fx.ring(x, y, 8, last ? 150 : 46, c.main, last ? 0.5 : 0.3);
        fx.burst(x, y, last ? 26 : 5, last ? 520 : 240, () => ({ life: rnd(0.3, 0.7), s0: rnd(5, last ? 14 : 8), s1: 1, kind: STAR, c0: c.core, c1: c.main, g: 240 }));
      });
    }
    return 0.16 + 8 * 0.045 + 0.05 + 0.24;
  } },
  warmth: { pal: 'heal', go(fx, { feet, release }) {
    fx.at(release, () => fx.heal(feet.x, feet.y, 300));
    return 0.1;
  } },
};
