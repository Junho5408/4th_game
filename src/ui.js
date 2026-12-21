// 공통 UI 도우미: 패널, 버튼, 글꼴 스타일

export const FONT = '"Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

export function textStyle(size = 18, color = '#f4ead5', extra = {}) {
  return { fontFamily: FONT, fontSize: `${size}px`, color, ...extra };
}

// 뒤에 깔린 화면을 어둡게 덮는다 (겹친 메뉴가 비쳐 보이지 않게)
export function dim(scene, alpha = 0.6) {
  return scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, alpha)
    .setOrigin(0, 0).setInteractive();
}

export function panel(scene, x, y, w, h, alpha = 0.92) {
  const g = scene.add.graphics();
  g.fillStyle(0x1f1a17, alpha).fillRoundedRect(x, y, w, h, 12);
  g.lineStyle(2, 0xc9a96b, 1).strokeRoundedRect(x, y, w, h, 12);
  return g;
}

// 클릭 가능한 글자 버튼. disabled면 흐리게 보이고 눌리지 않는다.
export function button(scene, x, y, label, onClick, { width = 260, disabled = false, size = 18 } = {}) {
  const h = size + 18;
  const bg = scene.add.rectangle(x, y, width, h, disabled ? 0x2a2522 : 0x3b302a)
    .setOrigin(0, 0).setStrokeStyle(1, 0x8a7350);
  const t = scene.add.text(x + 12, y + h / 2, label, textStyle(size, disabled ? '#7d7266' : '#f4ead5'))
    .setOrigin(0, 0.5);
  if (!disabled) {
    bg.setInteractive({ useHandCursor: true })
      .on('pointerover', () => bg.setFillStyle(0x56463b))
      .on('pointerout', () => bg.setFillStyle(0x3b302a))
      .on('pointerdown', onClick);
  }
  return { bg, t, height: h, destroy() { bg.destroy(); t.destroy(); } };
}
