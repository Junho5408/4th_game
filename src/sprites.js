// 게임 그림 불러오기.
// - 고화질 그림 (Canva 일러스트): public/assets/hd/<키>.webp. tools/art/make_hd.py 가 만든다.
//   '논리 크기 x RES' 픽셀로 만들어 두었으니 화면에는 artScale(키) 배로 놓는다.
// - 아직 바꾸지 않은 도트 그림: public/assets/art/<키>.png (tools/art/make_art.py). 또렷하게 NEAREST 로 그린다.
// 둘 다 없으면 art.js 의 임시 도형을 쓴다.
import Phaser from 'phaser';
import { RES } from './view.js';

export const HD_KEYS = [
  'grass', 'path', 'yard_paths', 'tree', 'hut', 'witch', 'gate',
  'herb', 'water', 'twig', 'moss', 'mushroom', 'dust',
  'enemy_slime', 'enemy_wisp', 'enemy_shroom', 'turtle',
  'mossground', 'darktree', 'title_bg',
  'ui_panel', 'ui_button', 'ui_button_hover', 'ui_button_disabled',
  'icon_day', 'icon_ap', 'icon_hp', 'icon_mp',
];
const HD = new Set(HD_KEYS);

export const ART_KEYS = [
  'witch', 'tree', 'darktree', 'grass', 'mossground', 'path', 'hut', 'gate',
  'enemy_slime', 'enemy_wisp', 'enemy_shroom', 'turtle',
  'herb', 'water', 'twig', 'moss', 'mushroom', 'dust',
  'ui_panel', 'ui_button', 'ui_button_hover', 'ui_button_disabled',
  'icon_day', 'icon_ap', 'icon_hp', 'icon_mp',
];

export function loadArt(scene) {
  HD_KEYS.forEach((key) => scene.load.image(key, `assets/hd/${key}.webp`));
  ART_KEYS.filter((k) => !HD.has(k)).forEach((key) => scene.load.image(key, `assets/art/${key}.png`));
}

// 불러온 뒤 한 번: 도트 그림은 계단 그대로 또렷하게
export function setupArtFilters(scene) {
  ART_KEYS.filter((k) => !HD.has(k) && scene.textures.exists(k))
    .forEach((k) => scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST));
}

export const isHD = (key) => HD.has(key);

// 그림을 논리 크기로 놓기 위한 배율 (고화질 그림은 1/RES, 도트 그림은 1)
export function artScale(key) {
  return HD.has(key) ? 1 / RES : 1;
}

// 몬스터 종류별 그림이 있으면 그것을, 없으면 색을 입히는 임시 'blob'을 쓴다.
export function enemyTexture(scene, type) {
  const key = `enemy_${type}`;
  return scene.textures.exists(key) ? key : 'blob';
}
