// 임시 그림: 코드로 그린 도형 텍스처. sprites.js 가 만든 키는 건너뛴다.
// 무료 에셋(예: Kenney Tiny Town, CC0)을 받으면 public/assets/ 에 넣고
// Boot 씬에서 같은 키 이름으로 load 하면 이 함수 대신 그 그림이 쓰인다. public/assets/README.md 참고.

import { ITEMS } from './data.js';

function tex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0, add: false });
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

export function makeArt(scene) {
  tex(scene, 'grass', 32, 32, (g) => {
    g.fillStyle(0x4f7a3a).fillRect(0, 0, 32, 32);
    g.fillStyle(0x5a8842).fillRect(4, 6, 3, 3).fillRect(20, 14, 3, 3).fillRect(10, 24, 3, 3);
  });
  tex(scene, 'mossground', 32, 32, (g) => {
    g.fillStyle(0x34503a).fillRect(0, 0, 32, 32);
    g.fillStyle(0x3f6146).fillRect(6, 4, 4, 4).fillRect(22, 18, 4, 4).fillRect(12, 26, 3, 3);
  });
  tex(scene, 'path', 32, 32, (g) => {
    g.fillStyle(0x8a7350).fillRect(0, 0, 32, 32);
    g.fillStyle(0x7a6446).fillRect(5, 9, 4, 3).fillRect(19, 21, 5, 3);
  });
  tex(scene, 'tree', 48, 64, (g) => {
    g.fillStyle(0x5b3d24).fillRect(20, 40, 8, 24);
    g.fillStyle(0x2d5a2a).fillCircle(24, 26, 22);
    g.fillStyle(0x3a7034).fillCircle(18, 20, 10);
  });
  tex(scene, 'darktree', 48, 64, (g) => {
    g.fillStyle(0x3d2a1a).fillRect(20, 40, 8, 24);
    g.fillStyle(0x1f3b2a).fillCircle(24, 26, 22);
    g.fillStyle(0x2b4f38).fillCircle(30, 18, 9);
  });
  tex(scene, 'hut', 128, 112, (g) => {
    g.fillStyle(0x6e4b2f).fillRect(14, 46, 100, 66);
    g.fillStyle(0x4b6b3a).fillTriangle(0, 52, 64, 0, 128, 52);
    g.fillStyle(0x2f2016).fillRect(54, 74, 22, 38);
    g.fillStyle(0xf3c75f).fillRect(26, 64, 16, 14).fillRect(88, 64, 16, 14);
  });
  tex(scene, 'witch', 28, 40, (g) => {
    g.fillStyle(0x3b2a5a).fillTriangle(2, 38, 14, 12, 26, 38);
    g.fillStyle(0xf1d2b6).fillCircle(14, 16, 6);
    g.fillStyle(0x2a1d40).fillTriangle(4, 14, 14, 0, 24, 14);
    g.fillStyle(0xf3c75f).fillCircle(24, 28, 3);
  });
  tex(scene, 'herb', 24, 24, (g) => {
    g.fillStyle(0x7ccf5b).fillEllipse(8, 14, 8, 14).fillEllipse(16, 12, 8, 14);
    g.fillStyle(0x4f9a3a).fillRect(11, 14, 2, 10);
  });
  tex(scene, 'water', 40, 28, (g) => {
    g.fillStyle(0x3f7fb6).fillEllipse(20, 14, 40, 26);
    g.fillStyle(0x8fc3ea).fillEllipse(14, 10, 10, 4);
  });
  tex(scene, 'twig', 24, 24, (g) => {
    g.lineStyle(3, 0x7a5532).lineBetween(3, 20, 21, 4).lineBetween(12, 12, 18, 16);
  });
  tex(scene, 'moss', 26, 20, (g) => {
    g.fillStyle(0x6fae4f).fillEllipse(13, 12, 26, 14);
    g.fillStyle(0x9ad16e).fillCircle(8, 9, 3).fillCircle(17, 8, 3);
  });
  tex(scene, 'mushroom', 24, 24, (g) => {
    g.fillStyle(0xeee2c8).fillRect(9, 12, 6, 12);
    g.fillStyle(0xc0503a).fillEllipse(12, 11, 22, 12);
    g.fillStyle(0xffffff).fillCircle(8, 9, 2).fillCircle(15, 8, 2);
  });
  tex(scene, 'dust', 24, 24, (g) => {
    g.fillStyle(0xf5e27a, 0.35).fillCircle(12, 12, 11);
    g.fillStyle(0xfff3a0).fillCircle(12, 12, 4);
  });
  tex(scene, 'blob', 36, 32, (g) => {
    g.fillStyle(0xffffff).fillEllipse(18, 20, 34, 24);
    g.fillStyle(0x222222).fillCircle(12, 18, 3).fillCircle(24, 18, 3);
  });
  tex(scene, 'turtle', 72, 52, (g) => {
    g.fillStyle(0x6b6e5c).fillEllipse(36, 30, 60, 36);
    g.fillStyle(0x8c8f7a).fillEllipse(36, 26, 46, 24);
    g.fillStyle(0x5a5c4c).fillCircle(66, 30, 9);
    g.fillStyle(0x111111).fillCircle(69, 28, 2);
  });
  tex(scene, 'gate', 64, 64, (g) => {
    g.fillStyle(0x9fe3a0, 0.25).fillCircle(32, 32, 30);
    g.lineStyle(3, 0x9fe3a0).strokeCircle(32, 32, 22);
  });
  tex(scene, 'spark', 8, 8, (g) => {
    g.fillStyle(0xffffff).fillCircle(4, 4, 4);
  });
  // 아직 그림이 없는 재료/아이템: 색 구슬, 마법서는 책 모양 (그림이 생기면 그것을 쓴다)
  Object.entries(ITEMS).forEach(([key, it]) => {
    const book = it.kind === 'book' || it.kind === 'rbook';
    tex(scene, key, 24, 24, (g) => {
      if (book) {
        g.fillStyle(0x3a2418).fillRoundedRect(3, 4, 18, 17, 2);
        g.fillStyle(it.kind === 'book' ? 0x7a3fb0 : 0x2f7a5a).fillRoundedRect(4, 3, 17, 16, 2);
        g.fillStyle(0xf3c75f).fillRect(7, 7, 11, 2).fillCircle(12, 13, 2);
        return;
      }
      const c = it.color || 0xcccccc;
      g.fillStyle(0x120e0c, 0.6).fillEllipse(12, 20, 16, 5);
      g.fillStyle(c).fillCircle(12, 12, 8);
      g.fillStyle(0xffffff, 0.45).fillCircle(9, 9, 3);
      g.lineStyle(1.5, 0x2a1d14, 0.9).strokeCircle(12, 12, 8);
    });
  });
}
