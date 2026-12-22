// Phaser 안에서 그리는 UI 도우미 (미니게임처럼 캔버스 위에 직접 그리는 화면용).
// 메뉴, HUD, 전투 UI 는 HTML 층(src/dom.js, src/ui-theme.css)으로 그린다.
// 여기 패널·버튼도 같은 모양(이끼색 판 + 놋쇠 테두리)이 되도록 Boot 에서 그림을 만든다.

import { VIEW_W, VIEW_H, RES, SIDE } from './view.js';

export const UI_FONT = 'PretendardUI';
export const FONT = `"${UI_FONT}", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;

export function textStyle(size = 18, color = '#f6ecd3', extra = {}) {
  return {
    fontFamily: FONT,
    fontSize: `${Math.round(size)}px`,
    color,
    fontStyle: size >= 22 ? 'bold' : '',
    shadow: { offsetX: 0, offsetY: 2, color: '#0a1410', blur: 4, fill: true },
    resolution: RES * 1.5, // 카메라가 RES 배로 확대하고 창도 더 커질 수 있어서 넉넉히
    ...extra,
  };
}

// 뒤에 깔린 화면을 어둡게 덮는다
export function dim(scene, alpha = 0.6) {
  return scene.add.rectangle(-SIDE, 0, VIEW_W, VIEW_H, 0x08120e, alpha)
    .setOrigin(0, 0).setInteractive();
}

// 둥근 사각형 판 그림을 2배 해상도로 만든다 (9-slice 용)
const K = 2; // 그림 해상도 배율
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function makeSlice(scene, key, w, h, r, { top, bottom, border, inner }) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * K, h * K);
  const ctx = tex.getContext();
  ctx.scale(K, K);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  roundRect(ctx, 1, 1, w - 2, h - 2, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = border;
  ctx.stroke();
  if (inner) {
    roundRect(ctx, 4.5, 4.5, w - 9, h - 9, Math.max(2, r - 4));
    ctx.lineWidth = 1;
    ctx.strokeStyle = inner;
    ctx.stroke();
  }
  tex.refresh();
}

// Boot 에서 한 번 부른다
export function makeUiTextures(scene) {
  makeSlice(scene, 'ui2_panel', 64, 64, 14, { top: '#213a31', bottom: '#152820', border: '#d6a54c', inner: 'rgba(214,165,76,0.35)' });
  makeSlice(scene, 'ui2_btn', 48, 40, 10, { top: '#2c4c40', bottom: '#172d25', border: 'rgba(214,165,76,0.6)' });
  makeSlice(scene, 'ui2_btn_hover', 48, 40, 10, { top: '#8a6526', bottom: '#4f3812', border: '#f3d68e' });
  makeSlice(scene, 'ui2_btn_off', 48, 40, 10, { top: '#22302b', bottom: '#18221e', border: 'rgba(214,165,76,0.25)' });
}

const SLICES = { ui2_panel: 18, ui2_btn: 12, ui2_btn_hover: 12, ui2_btn_off: 12 };
function slice(scene, key, x, y, w, h) {
  const m = SLICES[key] * K;
  return scene.add.nineslice(x, y, key, null, w * K, h * K, m, m, m, m)
    .setOrigin(0, 0).setScale(1 / K);
}

export function resizePanel(box, w, h) {
  return box.setSize(w / box.scaleX, h / box.scaleY);
}

export function panel(scene, x, y, w, h, alpha = 1) {
  return slice(scene, 'ui2_panel', x, y, w, h).setAlpha(alpha);
}

// 클릭 가능한 글자 버튼. disabled면 흐리게 보이고 눌리지 않는다.
export function button(scene, x, y, label, onClick, { width = 260, disabled = false, size = 16, height } = {}) {
  const h = height || Math.max(36, size + 20);
  const bg = slice(scene, disabled ? 'ui2_btn_off' : 'ui2_btn', x, y, width, h);
  const t = scene.add.text(x + width / 2, y + h / 2, label, textStyle(size, disabled ? '#7d8778' : '#f6ecd3', { fontStyle: 'bold' }))
    .setOrigin(0.5, 0.5);
  if (!disabled) {
    bg.setInteractive({ useHandCursor: true })
      .on('pointerover', () => { bg.setTexture('ui2_btn_hover'); t.setColor('#fff3d2'); })
      .on('pointerout', () => { bg.setTexture('ui2_btn'); t.setColor('#f6ecd3'); })
      .on('pointerdown', onClick);
  }
  return { bg, t, height: h, destroy() { bg.destroy(); t.destroy(); } };
}
