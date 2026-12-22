// 맵에서 걷는 리오. 그림(몸 + 다리 두 개, tools/art/make_walk.py)을 그물(메시)로 휘어 그린다.
// - 다리: 엉덩이-무릎-발목 두 마디. 발은 땅에 닿은 동안 뒤로 밀리고, 뗀 동안 무릎을 접어 앞으로 옮긴다.
// - 걸음 속도는 시간이 아니라 실제로 움직인 거리로 정해서 발이 미끄러져 보이지 않는다.
// - 머리카락, 망토, 치마는 늦게 따라오고, 등불은 손을 축으로 진자처럼 흔들린다.
import Phaser from 'phaser';
import { WALK_RIG, WALK_DENSITY } from './walkRig.js';

const S = 1 / WALK_DENSITY;
const CYCLE = 62;      // 두 걸음(한 사이클)에 가는 거리 (게임 px)
const STANCE = 0.56;   // 사이클 중 발이 땅에 닿아 있는 비율
const STRIDE = 9.5;    // 옆모습: 발이 몸 앞뒤로 나가는 거리 (게임 px)
const TAU = Math.PI * 2;

// 그림 안의 위치 (가로세로 비율). hand: 등불을 쥔 손, lamp: 등불 가운데
const ANCHOR = {
  down: { hand: [0.156, 0.43], lamp: [0.145, 0.55] },
  up: { hand: [0.915, 0.45], lamp: [0.92, 0.56] },
  side: { hand: [0.818, 0.455], lamp: [0.818, 0.558] },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// 격자 메시. place(x, y, out): 그림 좌표 -> 게임 좌표 (발밑 가운데가 0,0)
class Warp extends Phaser.GameObjects.Mesh {
  constructor(scene, key, w, h, y0, y1, cell) {
    super(scene, 0, 0, key);
    this.hideCCW = false;
    this.pts = [];
    const nx = Math.max(2, Math.round(w / cell));
    const ny = Math.max(2, Math.round((y1 - y0) / cell));
    const at = [];
    for (let j = 0; j <= ny; j += 1) {
      for (let i = 0; i <= nx; i += 1) {
        const px = (w * i) / nx;
        const py = y0 + ((y1 - y0) * j) / ny;
        const v = new Phaser.Geom.Mesh.Vertex(0, 0, 0, px / w, py / h);
        this.pts.push({ px, py, v });
        this.vertices.push(v);
        at.push(v);
      }
    }
    const row = nx + 1;
    for (let j = 0; j < ny; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        const a = j * row + i;
        this.faces.push(new Phaser.Geom.Mesh.Face(at[a], at[a + row], at[a + 1]));
        this.faces.push(new Phaser.Geom.Mesh.Face(at[a + 1], at[a + row], at[a + row + 1]));
      }
    }
    this.out = { x: 0, y: 0 };
  }

  preUpdate() { this.totalFrame = 0; } // 3D 변환은 쓰지 않는다. 꼭짓점 위치는 warp() 가 직접 정한다.

  warp(place) {
    const o = this.out;
    for (const p of this.pts) {
      place(p.px, p.py, o);
      p.v.vx = o.x;
      p.v.vy = o.y;
    }
  }
}

// 사이클 위치 u(0~1)에서 발의 앞뒤 위치(-1~1), 든 높이(0~1), 발끝 기울기(도, + 는 발끝이 아래)
function footAt(u) {
  if (u < STANCE) {
    const k = u / STANCE;
    return { x: 1 - 2 * k, lift: 0, pitch: -14 * (1 - smooth(0, 0.2, k)) + 26 * smooth(0.7, 1, k) };
  }
  const k = (u - STANCE) / (1 - STANCE);
  return { x: -Math.cos(Math.PI * k), lift: Math.sin(Math.PI * k ** 0.8), pitch: mix(26, -14, smooth(0.1, 0.95, k)) + 14 * Math.sin(Math.PI * k) * (1 - k) };
}

export class Walker {
  // 그림이 없거나 WebGL 이 아니면 만들 수 없다 (그때는 한 장짜리 그림을 쓴다)
  static ready(scene) {
    return scene.game.renderer.type === Phaser.WEBGL && scene.textures.exists('witch_down_body');
  }

  constructor(scene, x, y) {
    this.root = scene.add.container(x, y);
    this.dir = 'down';
    this.flip = false;
    this.phase = 0;   // 사이클 (1 = 두 걸음)
    this.amp = 0;     // 걷기 세기 (0 서 있음 ~ 1 걷기)
    this.time = 0;
    this.turn = 1;    // 방향을 바꾼 직후 1보다 작다
    this.lamp = { a: 0, v: 0 };                 // 등불 진자 (라디안)
    this.cloth = { x: 0, vx: 0, y: 0, vy: 0 };  // 머리카락/망토가 뒤처진 정도 (게임 px)
    this.vel = { x: 0, y: 0 };
    this.stepped = false; // 이번 프레임에 발을 디뎠는지 (흙먼지용)
    this.views = {};
    Object.entries(WALK_RIG).forEach(([dir, r]) => {
      const c = scene.add.container(0, 0);
      const leg = (k) => new Warp(scene, `witch_${dir}_leg_${k}`, r.w, r.h, r.hip - 8, r.h, 7);
      const legA = leg('a');
      const legB = leg('b');
      const body = new Warp(scene, `witch_${dir}_body`, r.w, r.h, 0, r.h * 0.82, 9);
      c.add([legB, legA, body]); // 다리는 늘 치마 속에서 나온다
      c.setVisible(dir === 'down');
      this.root.add(c);
      this.views[dir] = { c, r, legA, legB, body };
    });
    this.pose();
  }

  // vx, vy: 실제 속도 (게임 px/초). 벽에 막히면 0 이 되어 제자리걸음을 하지 않는다.
  update(vx, vy, dt) {
    const speed = Math.hypot(vx, vy);
    const moving = speed > 8;
    this.time += dt;
    if (moving) {
      const dir = Math.abs(vy) > Math.abs(vx) * 1.05 ? (vy < 0 ? 'up' : 'down') : 'side';
      const flip = dir === 'side' && vx < 0;
      if (dir !== this.dir || flip !== this.flip) this.turn = 0;
      this.dir = dir;
      this.flip = flip;
    }
    this.turn = Math.min(1, this.turn + dt / 0.14);
    const before = this.phase;
    if (moving) {
      this.phase += (speed * dt) / CYCLE;
    } else if (this.amp > 0.02) {
      this.phase += dt * 1.1 * this.amp; // 멈출 때 마지막 걸음을 마저 디디며 선다
    }
    this.stepped = moving && Math.floor(this.phase * 2) !== Math.floor(before * 2);
    this.amp += ((moving ? 1 : 0) - this.amp) * (1 - Math.exp(-dt * (moving ? 14 : 9)));
    if (!moving && this.amp < 0.01) { this.amp = 0; this.phase = 0; }

    // 용수철: 몸이 빨라지거나 느려진 만큼 머리카락과 등불이 뒤로 처졌다가 돌아온다
    const ax = vx - this.vel.x;
    const ay = vy - this.vel.y;
    this.vel.x = vx;
    this.vel.y = vy;
    const c = this.cloth;
    c.vx -= ax * 0.09;
    c.vy -= ay * 0.07;
    this.lamp.v -= (ax * (this.flip ? -1 : 1)) * 0.012;
    const n = Math.max(1, Math.ceil(dt / 0.012));
    const h = Math.min(dt, 0.1) / n;
    const drag = moving ? 1 : 0;
    const push = Math.cos(this.phase * TAU) * this.amp;
    for (let i = 0; i < n; i += 1) {
      c.vx += (-90 * (c.x + (vx / 175) * 2.2 * drag) - 11 * c.vx) * h;
      c.vy += (-90 * (c.y + (vy / 175) * 1.2 * drag) - 11 * c.vy) * h;
      c.x = clamp(c.x + c.vx * h, -3.2, 3.2);
      c.y = clamp(c.y + c.vy * h, -3, 3);
      this.lamp.v += (-85 * this.lamp.a - 4.5 * this.lamp.v + push * 16) * h;
      this.lamp.a = clamp(this.lamp.a + this.lamp.v * h, -0.45, 0.45);
    }
    this.pose();
  }

  pose() {
    const { dir, amp, time } = this;
    Object.entries(this.views).forEach(([d, v]) => v.c.setVisible(d === dir));
    const v = this.views[dir];
    const { r } = v;
    const cx = r.w / 2;
    const side = dir === 'side';
    const ph = this.phase * TAU;
    // 몸은 한 걸음마다 한 번: 두 발이 벌어질 때 낮고, 한 발로 설 때 높다
    const bob = -Math.cos(ph * 2 - 0.5) * 1.1 * amp + 0.5 * amp;
    const breath = Math.sin(time * 1.9) * (1 - amp);
    const roll = Math.sin(ph) * amp;                       // 앞/뒤: 체중이 실린 다리 쪽으로
    const hipDx = side ? 0 : roll * 0.9;
    const lean = side ? 0.07 * amp : 0;
    const face = this.flip ? -1 : 1;
    const clothX = this.cloth.x * (side ? face : 1);
    const clothY = this.cloth.y;
    const hipY = (r.hip - r.h) * S;
    const an = ANCHOR[dir];
    const hand = [(an.hand[0] * r.w - cx) * S, (an.hand[1] * r.h - r.h) * S];
    const lampC = [an.lamp[0] * r.w, an.lamp[1] * r.h];
    const ca = Math.cos(this.lamp.a);
    const sa = Math.sin(this.lamp.a);

    v.body.warp((px, py, o) => {
      let x = (px - cx) * S;
      let y = (py - r.h) * S;
      const ny = py / r.h;
      const nx = (px - cx) / r.w;
      // 등불: 손을 축으로 흔들린다. 가장자리로 갈수록 약하게 해서 옷과 자연스럽게 이어진다
      const lx = (px - lampC[0]) / (r.h * 0.085);
      const ly = (py - lampC[1]) / (r.h * 0.115);
      const lw = 1 - smooth(0.75, 1.5, Math.hypot(lx, ly));
      if (lw > 0) {
        const dx = x - hand[0];
        const dy = y - hand[1];
        x += (dx * ca - dy * sa - dx) * lw;
        y += (dx * sa + dy * ca - dy) * lw;
      }
      const free = 1 - lw;
      // 머리카락과 망토: 바깥쪽 아래로 갈수록 많이 뒤처지고 물결친다
      const out = side ? smooth(0.12, -0.3, nx) : smooth(0.1, 0.38, Math.abs(nx));
      const hang = smooth(0.38, 0.72, ny) * (dir === 'up' ? Math.max(out, 0.55) : out) * free;
      const wave = Math.sin(ph * 2 - ny * 7 + nx * 3);
      x += hang * (clothX * 1.5 + wave * 0.9 * amp + Math.sin(time * 1.6 - ny * 5) * 0.35);
      y += hang * (clothY * 0.7 + (side ? -1.6 : -0.5) * amp + wave * 0.5 * amp);
      // 치마 끝: 다리에 밀려 좌우로
      const hem = smooth(0.6, 0.77, ny);
      x += hem * (Math.sin(ph + 0.6) * (side ? 0.7 : 1.1) * amp + clothX * 0.12);
      // 모자 끝이 살짝 늦게 까딱
      const tip = smooth(0.2, 0, ny);
      x += tip * (clothX * 0.5 - (side ? 0 : roll * 0.5));
      y += tip * Math.cos(ph * 2 - 1.6) * 0.5 * amp;
      // 상체: 앞으로 살짝 기울고, 숨쉬고, 들썩인다
      const up = clamp((hipY - y) / 46, 0, 1);
      const a = lean * up + (side ? 0 : -roll * 0.025 * up);
      const ry = y - hipY;
      x += -ry * Math.sin(a) + hipDx * (1 - up * 0.4);
      y += bob - breath * 0.45 * up;
      o.x = x;
      o.y = y;
    });

    [['legA', 0, 0], ['legB', 1, 0.5]].forEach(([key, i, off]) => {
      const f = footAt((((this.phase + off + 0.28) % 1) + 1) % 1); // 0.28: 서 있을 때(phase 0) 한 발이 몸 바로 아래
      this.poseLeg(v[key], r, i, f, { side, hipX: hipDx, bob });
    });
    // 방향을 바꿀 때 살짝 접혔다 펴져서 그림이 뚝 바뀌지 않게
    const fold = 1 - 0.3 * Math.cos((this.turn * Math.PI) / 2);
    this.root.setScale(face * fold, 1);
  }

  poseLeg(mesh, r, i, f, { side, hipX, bob }) {
    const { amp } = this;
    const lx = (r.legX[i] - r.w / 2) * S;
    const L1 = (r.knee - r.hip) * S;
    const L2 = (r.ankle - r.knee) * S;
    const hy = (r.hip - r.h) * S + bob;
    const hx = lx + hipX;
    let ax;
    let ay = (r.ankle - r.h) * S;
    let pitch = 0;
    let kx;
    let ky;
    let grow = 1;
    if (side) {
      const spread = i === 0 ? -0.8 : 0.8; // 서 있을 때 두 발이 완전히 겹치지 않게
      ax = lx + mix(spread, f.x * STRIDE, amp);
      ay -= f.lift * 5.2 * amp + (i === 1 ? 0.8 : 0);
      pitch = Phaser.Math.DegToRad(f.pitch) * amp;
      ay -= Math.max(0, pitch) * 2.4; // 발끝으로 밀 때 뒤꿈치가 들린다
    } else {
      // 앞/뒤: 앞으로 나간 발은 화면 아래쪽, 뒤로 간 발은 위쪽
      const toward = this.dir === 'down' ? 1 : -1;
      ax = lx * (1 - 0.22 * amp) + hipX * 0.3;
      ay += (f.x * toward * 2.1 - f.lift * 4.2) * amp;
      grow = 1 + f.x * toward * 0.05 * amp;
    }
    // 두 마디 관절: 엉덩이와 발목 사이가 가까우면 무릎이 앞으로 접힌다
    const dx = ax - hx;
    const dy = ay - hy;
    const full = (L1 + L2) * 0.999;
    const d = Math.min(Math.hypot(dx, dy), full);
    if (side) {
      const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
      const a = Math.atan2(dx, dy) + Math.acos(cosA);
      kx = hx + Math.sin(a) * L1;
      ky = hy + Math.cos(a) * L1;
      const k = d / Math.max(0.001, Math.hypot(dx, dy)); // 다리가 닿지 않으면 발을 당긴다
      ax = hx + dx * k;
      ay = hy + dy * k;
    } else {
      const k = L1 / (L1 + L2);
      kx = mix(hx, ax, k);
      ky = mix(hy, ay, k) + f.lift * 1.2 * amp;
    }
    const seg = (x0, y0, x1, y1) => { const n = Math.hypot(x1 - x0, y1 - y0) || 1; return [(x1 - x0) / n, (y1 - y0) / n]; };
    const t1 = seg(hx, hy, kx, ky);
    const t2 = seg(kx, ky, ax, ay);
    const shin = Math.atan2(-t2[0], t2[1]);
    // 발은 정강이와 땅 사이 어딘가의 각도 (장화라서 발목이 많이 꺾이지 않는다)
    const footA = side ? mix(shin, pitch, 0.65) : 0;
    const cf = Math.cos(footA);
    const sf = Math.sin(footA);
    mesh.warp((px, py, o) => {
      const u = (px - r.legX[i]) * S * grow;
      const thighLen = Math.hypot(kx - hx, ky - hy);
      const shinLen = Math.hypot(ax - kx, ay - ky);
      const q1 = ((py - r.hip) * S * thighLen) / L1;
      const q2 = ((py - r.knee) * S * shinLen) / L2;
      const q3 = (py - r.ankle) * S * grow;
      const x1 = hx + t1[0] * q1 + t1[1] * u;
      const y1 = hy + t1[1] * q1 - t1[0] * u;
      const x2 = kx + t2[0] * q2 + t2[1] * u;
      const y2 = ky + t2[1] * q2 - t2[0] * u;
      const x3 = ax + u * cf - q3 * sf;
      const y3 = ay + u * sf + q3 * cf;
      const soft = (r.ankle - r.knee) * 0.42; // 관절 둘레를 부드럽게 잇는다
      const wk = smooth(r.knee - soft, r.knee + soft, py);
      const wa = smooth(r.ankle - soft, r.ankle + soft * 0.4, py);
      o.x = mix(mix(x1, x2, wk), x3, wa);
      o.y = mix(mix(y1, y2, wk), y3, wa);
    });
  }

  place(x, foot) { this.root.setPosition(x, foot).setDepth(foot); }
}
