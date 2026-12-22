// maps.js 의 모양들을 땅으로 바꾼다. 그림(Phaser)과 상관없는 순수 계산이라 Node 에서도 검사할 수 있다.
// 모든 값은 '가장자리까지의 거리'(안쪽이 음수)로 8px 격자에 담고, 사이는 부드럽게 이어 읽는다.
import { MAPS } from './maps.js';

export const CELL = 8;
const BRIDGE_W = 58;
const FAR = 400;

function polyline(s) {
  if (!s.smooth || s.pts.length < 3) return s.pts;
  // Catmull-Rom: 점들을 지나는 부드러운 곡선
  const p = s.pts;
  const out = [];
  for (let i = 0; i < p.length - 1; i += 1) {
    const [a, b, c, d] = [p[i - 1] || p[i], p[i], p[i + 1], p[i + 2] || p[i + 1]];
    for (let k = 0; k < 10; k += 1) {
      const t = k / 10;
      const f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t
        + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

const segDist = (x, y, [ax, ay], [bx, by]) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.sqrt((x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2);
};

// 모양 -> { 거리 함수, 살펴볼 네모 범위 }
function compile(s) {
  if (s.t === 'e') {
    const k = Math.min(s.rx, s.ry);
    return { box: [s.x - s.rx, s.y - s.ry, s.x + s.rx, s.y + s.ry], d: (x, y) => (Math.hypot((x - s.x) / s.rx, (y - s.y) / s.ry) - 1) * k };
  }
  if (s.t === 'o') {
    const o = s.r + s.w / 2;
    return { box: [s.x - o, s.y - o, s.x + o, s.y + o], d: (x, y) => Math.abs(Math.hypot(x - s.x, y - s.y) - s.r) - s.w / 2 };
  }
  if (s.t === 'r') {
    return {
      box: [s.x, s.y, s.x + s.w, s.y + s.h],
      d: (x, y) => {
        const qx = Math.abs(x - s.x - s.w / 2) - s.w / 2;
        const qy = Math.abs(y - s.y - s.h / 2) - s.h / 2;
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
      },
    };
  }
  return null;
}

// 선 모양은 토막마다 따로 계산해야 빠르다 (긴 길의 네모 범위는 거의 맵 전체라서)
function parts(s) {
  if (s.t !== 'l') return [compile(s)];
  const pts = polyline(s);
  const h = s.w / 2;
  return pts.slice(1).map((b, i) => {
    const a = pts[i];
    return {
      box: [Math.min(a[0], b[0]) - h, Math.min(a[1], b[1]) - h, Math.max(a[0], b[0]) + h, Math.max(a[1], b[1]) + h],
      d: (x, y) => segDist(x, y, a, b) - h,
    };
  });
}

// 부드러운 물결 잡음 (-1..1): 가장자리를 자연스럽게 울퉁불퉁하게
const wave = (x, y) => (Math.sin(x * 0.021 + y * 0.013) + Math.sin(y * 0.027 - x * 0.011 + 1.7) + 0.7 * Math.sin(x * 0.061 + 0.6) * Math.sin(y * 0.053 + 2.1)) / 2.7;

export class Terrain {
  constructor(zone) {
    const m = MAPS[zone];
    this.map = m;
    this.w = m.w;
    this.h = m.h;
    this.cols = Math.ceil(m.w / CELL) + 1;
    this.rows = Math.ceil(m.h / CELL) + 1;
    const wob = m.wobble || 0;
    this.waves = new Float32Array(this.cols * this.rows).map((_, i) => wave((i % this.cols) * CELL, Math.floor(i / this.cols) * CELL));
    const roads = m.floor.filter((s) => s.trail);
    this.floor = this.field(m.floor.filter((s) => s.trail !== 1), wob);
    this.block = this.field(m.block, wob);
    const water = this.field(m.water, wob);
    const isles = this.field(m.isles, wob);
    this.water = water.map((d, i) => Math.max(d, -isles[i]));
    this.bridge = this.field((m.bridges || []).map((pts) => ({ t: 'l', w: BRIDGE_W, pts })), 0);
    this.trail = m.floorAll
      ? this.floor.map((d, i) => Math.max(d, -this.block[i], -this.water[i]) + 4)
      : this.field(roads.map((s) => ({ ...s, w: s.trail === 1 ? s.w : s.trail })), wob);
    // 땅: 바닥이면서 막힌 곳이 아닌 곳
    this.land = this.floor.map((d, i) => Math.max(d, -this.block[i]));
  }

  // 모양들을 합친 거리 격자
  field(shapes, wob) {
    const out = new Float32Array(this.cols * this.rows).fill(FAR);
    const waves = this.waves;
    (shapes || []).flatMap(parts).forEach(({ box, d }) => {
      const pad = 72;
      const x0 = Math.max(0, Math.floor((box[0] - pad) / CELL));
      const x1 = Math.min(this.cols - 1, Math.ceil((box[2] + pad) / CELL));
      const y0 = Math.max(0, Math.floor((box[1] - pad) / CELL));
      const y1 = Math.min(this.rows - 1, Math.ceil((box[3] + pad) / CELL));
      for (let r = y0; r <= y1; r += 1) {
        for (let c = x0; c <= x1; c += 1) {
          const i = r * this.cols + c;
          const v = d(c * CELL, r * CELL) + (wob ? wob * waves[i] : 0);
          if (v < out[i]) out[i] = v;
        }
      }
    });
    return out;
  }

  // 격자 사이를 이어 읽기
  at(f, x, y) {
    const gx = Math.max(0, Math.min(this.cols - 1.001, x / CELL));
    const gy = Math.max(0, Math.min(this.rows - 1.001, y / CELL));
    const c = Math.floor(gx);
    const r = Math.floor(gy);
    const u = gx - c;
    const v = gy - r;
    const i = r * this.cols + c;
    return (f[i] * (1 - u) + f[i + 1] * u) * (1 - v) + (f[i + this.cols] * (1 - u) + f[i + this.cols + 1] * u) * v;
  }

  onBridge(x, y) { return this.at(this.bridge, x, y) < -9; }

  inWater(x, y) { return this.at(this.water, x, y) < 0; }

  // 발이 디딜 수 있는 곳인가 (다리 위거나, 물이 아닌 땅)
  walkable(x, y) {
    if (x < 14 || y < 14 || x > this.w - 14 || y > this.h - 14) return false;
    if (this.onBridge(x, y)) return true;
    return this.at(this.land, x, y) < -8 && this.at(this.water, x, y) > 5;
  }

  // 리오가 설 수 있는 자리인가 (두 발 너비만큼 여유)
  standable(x, y) { return this.walkable(x - 6, y) && this.walkable(x + 6, y); }

  // 네모 안에 걸을 수 있는 곳이 하나라도 있는가 (나무가 길을 가리지 않게 심을 때 쓴다)
  anyWalkable(x0, y0, x1, y1, step = 14) {
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) if (this.walkable(x, y)) return true;
    return false;
  }

  // 가까운 설 수 있는 자리 (저장 위치나 전투 뒤 자리가 막혀 있을 때)
  nearest(x, y) {
    for (let r = 0; r < 600; r += 8) {
      const n = Math.max(1, Math.round(r / 6));
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2;
        const p = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
        if (this.standable(p.x, p.y)) return p;
      }
    }
    return { x, y };
  }
}

const cache = {};
export function terrainOf(zone) {
  if (!cache[zone]) cache[zone] = new Terrain(zone);
  return cache[zone];
}
