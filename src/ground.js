// 땅 그리기: 바닥 타일 위에 길, 물, 바위벽을 '모양 그림(마스크)'으로 오려 얹고, 물가 거품과 그늘을 한 장 덧칠한다.
// 모양은 terrain.js 의 거리 값에서 만들기 때문에 보이는 물가/벽과 실제로 막히는 곳이 항상 같다.
import Phaser from 'phaser';
import { artScale } from './sprites.js';
import { CELL } from './terrain.js';

const D = 2; // 그림 1px 이 덮는 논리 px
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// 거리 격자를 그림 크기로 부드럽게 늘린다
function upscale(t, f, w, h) {
  const out = new Float32Array(w * h);
  const k = D / CELL;
  for (let y = 0; y < h; y += 1) {
    const gy = Math.min(t.rows - 1.001, y * k);
    const r = gy | 0;
    const v = gy - r;
    for (let x = 0; x < w; x += 1) {
      const gx = Math.min(t.cols - 1.001, x * k);
      const c = gx | 0;
      const u = gx - c;
      const i = r * t.cols + c;
      out[y * w + x] = (f[i] * (1 - u) + f[i + 1] * u) * (1 - v) + (f[i + t.cols] * (1 - u) + f[i + t.cols + 1] * u) * v;
    }
  }
  return out;
}

function bake(scene, key, w, h, paint) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  const img = tex.context.createImageData(w, h);
  paint(img.data);
  tex.context.putImageData(img, 0, 0);
  tex.refresh();
}

export function drawTerrain(scene, t, ground) {
  const m = t.map;
  const w = Math.ceil(t.w / D);
  const h = Math.ceil(t.h / D);
  const rock = m.wall === 'rock';
  const land = upscale(t, t.land, w, h);
  const water = upscale(t, t.water, w, h);
  const layer = (key, tint, depth) => {
    const g = scene.add.tileSprite(0, 0, t.w, t.h, key).setOrigin(0, 0).setDepth(depth).setTileScale(artScale(key));
    if (tint) g.setTint(tint);
    return g;
  };
  const base = layer(ground.key, ground.tint || m.tint, -10);
  if (scene.textures.exists('fx_groundvar')) {
    // 큰 명암 얼룩을 겹쳐 같은 타일이 반복되는 느낌을 줄인다
    scene.add.tileSprite(0, 0, t.w, t.h, 'fx_groundvar').setOrigin(0, 0).setDepth(-9.5).setTileScale(2.3).setTint(0x0b1a08).setAlpha(0.8);
  }
  const webgl = scene.sys.renderer.type === Phaser.WEBGL;
  // 거리 값이 0 보다 안쪽인 곳만 보이도록 오린다. soft: 가장자리가 번지는 폭
  const cut = (name, field, sign, key, tint, depth, soft) => {
    if (!webgl || !scene.textures.exists(key)) return;
    const dist = upscale(t, field, w, h);
    if (sign < 0) dist.forEach((v, i) => { dist[i] = -v; });
    const mk = `mask_${name}`;
    bake(scene, mk, w, h, (px) => {
      for (let i = 0; i < w * h; i += 1) {
        px[i * 4] = 255; px[i * 4 + 1] = 255; px[i * 4 + 2] = 255;
        px[i * 4 + 3] = clamp(0.5 - dist[i] / soft) * 255;
      }
    });
    const shape = scene.make.image({ x: 0, y: 0, key: mk, add: false }).setOrigin(0, 0).setScale(D);
    const g = layer(key, tint, depth);
    scene.layers.push({ g, field, sign });
    g.setMask(new Phaser.Display.Masks.BitmapMask(scene, shape));
    scene.events.once('shutdown', () => { g.clearMask(true); shape.destroy(); });
  };
  if (t.trail.some((v) => v < 0)) cut('trail', t.trail, 1, m.pathTile, m.pathTint, -9, m.floorAll ? 6 : 14);
  if (m.water) cut('water', t.water, 1, 'watertile', m.waterTint, -8.8, 5);
  if (rock) cut('wall', t.land, -1, m.wallTile, m.wallTint, -8.6, 5);

  // 덧칠: 물가 거품과 깊이, 젖은 흙, 벽 그늘
  bake(scene, 'ground_shade', w, h, (px) => {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = y * w + x;
        const l = land[i];
        const q = water[i];
        let r = 6; let g = 16; let b = 12; let a = 0;
        if (q < 0) {
          const north = y >= 9 ? water[i - 9 * w] : q;
          if (north > 0) { r = 24; g = 28; b = 26; a = 0.5 * clamp(north / 6 + 0.3); } // 위쪽 둑이 드리운 그늘
          else if (q > -5) { r = 220; g = 245; b = 240; a = 0.4 * clamp(1 - Math.abs(q + 2.5) / 2.5); } // 거품
          else { r = 4; g = 22; b = 36; a = 0.42 * clamp((-q - 8) / 110); } // 깊은 물
        } else if (l < 0) {
          if (q < 16) { r = 52; g = 40; b = 24; a = 0.4 * (1 - q / 16); } // 젖은 흙
          if (l > -18) a = Math.max(a, 0.3 * (1 + l / 18));
          if (rock && y >= 12 && land[i - 12 * w] > 0) { r = 4; g = 6; b = 12; a = 0.45 * clamp(land[i - 12 * w] / 14); } // 벽 그늘
        } else if (rock) {
          const south = y + 18 < h ? land[i + 18 * w] : l;
          if (south < 0) { r = 8; g = 8; b = 16; a = 0.62 - 0.35 * clamp(l / 34); } // 앞을 보는 벽면
          else { r = 4; g = 5; b = 10; a = 0.25 + 0.65 * clamp(l / 70); }
          if (l < 4 && south >= 0) { r = 190; g = 200; b = 215; a = 0.22; } // 벽 윗모서리 빛
        } else {
          a = 0.25 + 0.5 * clamp(l / 45); // 걸을 수 없는 숲 바닥은 뚜렷하게 어둡게
        }
        px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = b; px[i * 4 + 3] = a * 255;
      }
    }
  });
  scene.add.image(0, 0, 'ground_shade').setOrigin(0, 0).setScale(D).setDepth(-8);

  drawBridges(scene, m);
  return base;
}

// 널다리: 널빤지를 길을 따라 한 장씩 깐다
function drawBridges(scene, m) {
  if (!m.bridges || !scene.textures.exists('plank')) return;
  const s = artScale('plank');
  const rnd = new Phaser.Math.RandomDataGenerator(['bridge']);
  m.bridges.forEach((pts) => {
    for (let k = 0; k < pts.length - 1; k += 1) {
      const [ax, ay] = pts[k];
      const [bx, by] = pts[k + 1];
      const len = Math.hypot(bx - ax, by - ay) + 24;
      const ux = (bx - ax) / (len - 24);
      const uy = (by - ay) / (len - 24);
      const ang = Phaser.Math.RadToDeg(Math.atan2(uy, ux)) + 90;
      const n = Math.max(1, Math.round(len / 17));
      const shadow = scene.add.graphics().setDepth(-7.5);
      shadow.lineStyle(56, 0x081014, 0.4);
      shadow.lineBetween(ax - ux * 6, ay - uy * 6 + 9, bx + ux * 6, by + uy * 6 + 9);
      for (let i = 0; i <= n; i += 1) {
        const d = (i / n) * len - 12;
        const p = scene.add.image(ax + ux * d + rnd.between(-1, 1), ay + uy * d, 'plank').setScale(s * rnd.realInRange(0.97, 1.05), s * 0.86)
          .setAngle(ang + rnd.between(-2, 2)).setDepth(-7).setTint(rnd.pick([0xffffff, 0xe8dcc8, 0xd8ccb8]));
        scene.cullable(p);
      }
    }
  });
}
