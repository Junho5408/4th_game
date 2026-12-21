// 직접 그린 픽셀아트 (public/assets/art/*.png) 를 불러온다.
// 그림은 tools/art/make_art.py 가 만든다. 고치려면 그 파일을 수정하고 다시 실행.
// 여기서 불러온 키는 art.js 의 임시 도형보다 우선한다 (art.js 는 이미 있는 키를 건너뜀).

export const ART_KEYS = [
  'witch', 'tree', 'darktree', 'grass', 'mossground', 'path', 'hut', 'gate',
  'enemy_slime', 'enemy_wisp', 'enemy_shroom', 'turtle',
  'herb', 'water', 'twig', 'moss', 'mushroom', 'dust',
  'ui_panel', 'ui_button', 'ui_button_hover', 'ui_button_disabled',
  'icon_day', 'icon_ap', 'icon_hp', 'icon_mp',
];

export function loadArt(scene) {
  ART_KEYS.forEach((key) => scene.load.image(key, `assets/art/${key}.png`));
}

// 몬스터 종류별 그림이 있으면 그것을, 없으면 색을 입히는 임시 'blob'을 쓴다.
export function enemyTexture(scene, type) {
  const key = `enemy_${type}`;
  return scene.textures.exists(key) ? key : 'blob';
}
