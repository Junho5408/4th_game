// 맵 검사: 모든 구역에서 출구, 채집 지점, 몬스터, 정령, 등불까지 실제로 걸어갈 수 있는지 확인한다.
// 실행: npm run check:maps   (--draw 를 붙이면 /tmp/maps/<구역>.ppm 으로 땅 모양을 그린다)
import fs from 'node:fs';
import { MAPS } from '../src/maps.js';
import { terrainOf } from '../src/terrain.js';
import { ZONES, SPIRITS, ITEMS, MONSTERS } from '../src/data.js';

const STEP = 8;
const NEAR = 56; // World.js 의 TALK_RANGE
const bad = [];
const note = (zone, what) => bad.push(`${zone}: ${what}`);

// 시작점에서 걸어서 (지름길 포함) 닿는 칸
function flood(zone, start) {
  const t = terrainOf(zone);
  const cols = Math.ceil(t.w / STEP);
  const seen = new Uint8Array(cols * Math.ceil(t.h / STEP));
  const q = [];
  const push = (x, y) => {
    const c = Math.round(x / STEP);
    const r = Math.round(y / STEP);
    const i = r * cols + c;
    if (seen[i] || !t.walkable(c * STEP, r * STEP)) return;
    seen[i] = 1;
    q.push([c * STEP, r * STEP]);
  };
  const near = ([x, y], d = NEAR - 12) => {
    for (let dy = -d; dy <= d; dy += STEP) {
      for (let dx = -d; dx <= d; dx += STEP) {
        if (Math.hypot(dx, dy) <= d && seen[Math.round((y + dy) / STEP) * cols + Math.round((x + dx) / STEP)]) return true;
      }
    }
    return false;
  };
  push(...start);
  const run = () => { while (q.length) { const [x, y] = q.pop(); push(x + STEP, y); push(x - STEP, y); push(x, y + STEP); push(x, y - STEP); } };
  run();
  (MAPS[zone].warps || []).forEach((w) => {
    [[w.a, w.b], [w.b, w.a]].forEach(([p, o]) => { if (near(p)) { const n = t.nearest(o[0], o[1] + 34); push(n.x, n.y); run(); } });
  });
  return near;
}

Object.keys(ZONES).forEach((zone) => {
  const m = MAPS[zone];
  const t = terrainOf(zone);
  const first = m.start || m.exits[0].spawn;
  if (!t.walkable(...first)) note(zone, `시작점 ${first} 이 막힘`);
  const near = flood(zone, first);
  const must = (what, p) => { if (!near(p)) note(zone, `${what} (${p}) 에 갈 수 없음`); };
  m.exits.forEach((e) => {
    must(`출구 ${e.to}`, e.at);
    if (!t.walkable(...e.spawn)) note(zone, `출구 ${e.to} 도착점 ${e.spawn} 이 막힘`);
    const back = MAPS[e.to].exits.find((b) => b.to === zone);
    if (!back) note(zone, `${e.to} 에서 돌아오는 출구가 없음`);
  });
  m.gather.forEach((g, i) => {
    must(`채집 ${i} ${g.item}`, [g.x, g.y]);
    if (g.item !== 'season' && !ITEMS[g.item]) note(zone, `모르는 재료 ${g.item}`);
  });
  m.spawns.forEach((s, i) => {
    if (!t.walkable(s.x, s.y)) note(zone, `몬스터 ${i} ${s.type} (${s.x},${s.y}) 자리가 막힘`);
    if (!MONSTERS[s.type]) note(zone, `모르는 몬스터 ${s.type}`);
  });
  (m.warps || []).forEach((w) => { must('지름길 a', w.a); must('지름길 b', w.b); });
  must('등불', m.lamp);
  if (m.village) must('마을 표지판', m.village);
  if (m.keeper) must('심장지기', m.keeper);
  Object.entries(SPIRITS).filter(([, s]) => s.zone === zone).forEach(([id, s]) => must(`정령 ${id}`, [s.x, s.y + 20]));
  // 다리의 양 끝은 땅에 닿아야 한다
  (m.bridges || []).forEach((b) => [b[0], b[b.length - 1]].forEach((p, k) => {
    const o = b[k ? b.length - 2 : 1];
    const d = Math.hypot(p[0] - o[0], p[1] - o[1]);
    const q = [p[0] + ((p[0] - o[0]) / d) * 34, p[1] + ((p[1] - o[1]) / d) * 34];
    if (!t.walkable(...q)) note(zone, `다리 끝 ${p} 이 땅에 닿지 않음`);
  }));

  if (process.argv.includes('--draw')) {
    const k = 4;
    const w = Math.floor(t.w / k);
    const h = Math.floor(t.h / k);
    const buf = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const p = [x * k, y * k];
        let c = t.at(t.land, ...p) < 0 ? [120, 170, 90] : [30, 60, 40];
        if (t.at(t.trail, ...p) < 0) c = [200, 170, 110];
        if (t.inWater(...p)) c = [40, 90, 150];
        if (t.onBridge(...p)) c = [160, 100, 50];
        if (!t.walkable(...p)) c = c.map((v) => v * 0.6);
        const mark = (pts, col) => pts.forEach((q) => { if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 18) c = col; });
        mark(m.gather.map((g) => [g.x, g.y]), [255, 255, 80]);
        mark(m.spawns.map((g) => [g.x, g.y]), [255, 60, 60]);
        mark(m.exits.map((g) => g.at), [255, 255, 255]);
        mark(m.props.map((g) => [g[1], g[2]]), [255, 130, 230]);
        mark([m.lamp, ...Object.values(SPIRITS).filter((s) => s.zone === zone).map((s) => [s.x, s.y])], [80, 255, 255]);
        buf.set(c.map(Math.round), (y * w + x) * 3);
      }
    }
    fs.mkdirSync('/tmp/maps', { recursive: true });
    fs.writeFileSync(`/tmp/maps/${zone}.ppm`, Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), buf]));
  }
});

if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`맵 ${Object.keys(ZONES).length}곳 모두 정상: 출구, 채집 지점, 몬스터, 정령, 등불까지 걸어갈 수 있음`);
