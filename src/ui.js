// 공통 UI 도우미: 패널, 버튼, 글꼴 스타일
// 패널과 버튼은 직접 그린 9-slice 그림(ui_panel, ui_button…)을 2배로 키워 쓴다.
// 글꼴은 한글 픽셀 글꼴 Galmuri11 Bold (OFL, public/assets/fonts).

import { VIEW_W, VIEW_H, RES } from './view.js';
import { isHD, artScale } from './sprites.js';

export const PIXEL_FONT = 'Galmuri11';
export const FONT = `"${PIXEL_FONT}", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;

// 도트 그림 9-slice: 8px 모서리를 2배로. 고화질(Canva) 그림: 모서리 픽셀 수(tools/art/make_hd.py UI 와 같음)를 1/RES 배로.
const UI_SCALE = 2;
const SLICE = 8;
const UI_SLICES = { ui_panel: 36, ui_button: 22, ui_button_hover: 22, ui_button_disabled: 22 };

// Galmuri11 은 12px 기준 글꼴이라, 정수배(12/24)에 가까울수록 또렷하다.
// 본문은 18px(1.5배), 제목은 24px 이상으로 맞춘다.
function pixelSize(size) {
  if (size >= 28) return 36;
  if (size >= 20) return 24;
  if (size >= 13) return 18;
  return 12;
}

export function textStyle(size = 18, color = '#f4ead5', extra = {}) {
  return {
    fontFamily: FONT,
    fontSize: `${pixelSize(size)}px`,
    color,
    shadow: { offsetX: 2, offsetY: 2, color: '#120e0c', fill: true },
    resolution: RES, // 카메라가 RES 배로 확대하므로 글자도 그만큼 촘촘히 그린다
    ...extra,
  };
}

// 뒤에 깔린 화면을 어둡게 덮는다 (겹친 메뉴가 비쳐 보이지 않게)
export function dim(scene, alpha = 0.6) {
  return scene.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x0b0907, alpha)
    .setOrigin(0, 0).setInteractive();
}

function slice(scene, key, x, y, w, h) {
  const hd = isHD(key);
  const sc = hd ? artScale(key) : UI_SCALE;
  const m = hd ? UI_SLICES[key] : SLICE;
  return scene.add.nineslice(x, y, key, null, w / sc, h / sc, m, m, m, m)
    .setOrigin(0, 0).setScale(sc);
}

// 패널 크기를 논리 크기(w, h)로 다시 잡는다
export function resizePanel(box, w, h) {
  return box.setSize(w / box.scaleX, h / box.scaleY);
}

export function panel(scene, x, y, w, h, alpha = 1) {
  return slice(scene, 'ui_panel', x, y, w, h).setAlpha(alpha);
}

// 클릭 가능한 글자 버튼. disabled면 흐리게 보이고 눌리지 않는다.
export function button(scene, x, y, label, onClick, { width = 260, disabled = false, size = 18, height } = {}) {
  const h = height || Math.max(36, size + 18);
  const bg = slice(scene, disabled ? 'ui_button_disabled' : 'ui_button', x, y, width, h);
  const t = scene.add.text(x + 16, y + h / 2, label, textStyle(size, disabled ? '#7d7266' : '#f4ead5'))
    .setOrigin(0, 0.5);
  if (!disabled) {
    bg.setInteractive({ useHandCursor: true })
      .on('pointerover', () => { bg.setTexture('ui_button_hover'); t.setColor('#ffe9a8'); })
      .on('pointerout', () => { bg.setTexture('ui_button'); t.setColor('#f4ead5'); })
      .on('pointerdown', onClick);
  }
  return { bg, t, height: h, destroy() { bg.destroy(); t.destroy(); } };
}
