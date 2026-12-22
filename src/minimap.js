// 구역 땅 모양을 작은 그림으로: 화면 왼쪽 아래 작은 지도와 세계 지도의 구역 그림에 쓴다.
import { MAPS } from './maps.js';
import { terrainOf } from './terrain.js';

const COLORS = {
  yard: ['#7fa05a', '#d8bd84'], hill: ['#93b060', '#dcc48c'], lake: ['#7a9c62', '#d2ba86'], moss: ['#557a4e', '#a9a077'],
  ruins: ['#9c977f', '#b8ae90'], cave: ['#6a7f9c', '#6a7f9c'], swamp: ['#6d8272', '#8a8a74'], shrine: ['#a2a294', '#b4b09c'],
  heart: ['#a87a40', '#e0b870'], hollow: ['#8f6a40', '#8f6a40'],
};
const cache = {};

// canvas 에 그리고 '지도 1px 당 화면 px' 배율을 돌려준다
export function paintMap(canvas, zone, state, maxW, maxH, marks = true) {
  const m = MAPS[zone];
  const k = Math.min(maxW / m.w, maxH / m.h);
  const q = 2; // 화면이 커져도 또렷하게
  const w = Math.round(m.w * k * q);
  const h = Math.round(m.h * k * q);
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w / q}px`;
  canvas.style.height = `${h / q}px`;
  const g = canvas.getContext('2d');
  const id = `${zone}:${w}x${h}`;
  if (!cache[id]) {
    const t = terrainOf(zone);
    const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const [land, trail] = COLORS[zone].map(rgb);
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const px = x / k / q;
        const py = y / k / q;
        let c = null;
        if (t.onBridge(px, py)) c = [196, 140, 84];
        else if (t.at(t.water, px, py) < 0) c = [58, 110, 128];
        else if (t.at(t.land, px, py) < 0) c = t.at(t.trail, px, py) < 0 ? trail : land;
        if (c) img.data.set([...c, 255], (y * w + x) * 4);
      }
    }
    cache[id] = img;
  }
  g.putImageData(cache[id], 0, 0);
  if (!marks) return k;
  const dot = (x, y, r, fill) => {
    g.beginPath();
    g.arc(x * k * q, y * k * q, r * q, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = q;
    g.strokeStyle = '#102019';
    g.stroke();
  };
  // 출구: 열린 길은 크림색, 막힌 길은 붉은색. 등불 이정표는 노란색
  m.exits.forEach((e) => dot(...e.at, 3, !e.need || state.guardians[e.need] ? '#f6ecd3' : '#e3604e'));
  dot(...m.lamp, 3, state.lamps[zone] ? '#ffcf5a' : '#8e9784');
  return k;
}
