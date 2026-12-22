// 게임 그림 불러오기.
// - 고화질 그림 (Canva 일러스트): public/assets/hd/<키>.webp. tools/art/make_hd.py 가 만든다.
//   '논리 크기 x RES' 픽셀로 만들어 두었으니 화면에는 artScale(키) 배로 놓는다.
// - 아직 바꾸지 않은 도트 그림: public/assets/art/<키>.png (tools/art/make_art.py). 또렷하게 NEAREST 로 그린다.
// 둘 다 없으면 art.js 의 임시 도형을 쓴다.
import Phaser from 'phaser';
import { RES } from './view.js';

export const HD_KEYS = [
  'grass', 'path', 'tree', 'hut', 'witch', 'gate',
  'herb', 'water', 'twig', 'moss', 'mushroom', 'dust',
  'enemy_slime', 'enemy_wisp', 'enemy_shroom', 'turtle',
  'mossground', 'darktree', 'title_bg',
  'deco_flowers', 'deco_bush', 'deco_rocks', 'deco_grass', 'deco_stump', 'deco_fern', 'deco_glowshroom', 'deco_log',
  'witch_down_body', 'witch_down_leg_a', 'witch_down_leg_b',
  'witch_up_body', 'witch_up_leg_a', 'witch_up_leg_b',
  'witch_side_body', 'witch_side_leg_a', 'witch_side_leg_b',
  'witch_front34_body', 'witch_front34_leg_a', 'witch_front34_leg_b',
  'witch_back34_body', 'witch_back34_leg_a', 'witch_back34_leg_b',
  'swampground', 'swamptree', 'heartground', 'hearttree',
  'watertile', 'cavefloor', 'caverock', 'ruinfloor',
  'lamp', 'cavegate', 'well', 'fence', 'boat', 'scarecrow', 'pillar', 'ruinwall', 'owl', 'crystals', 'stalagmite', 'thorns',
  'reeds', 'lilypad', 'bigshroom', 'rootarch', 'shrine', 'plank', 'elder',
  'signpost', 'bane', 'crystal', 'wing', 'seed', 'sap', 'gloom', 'petal', 'berry', 'acorn', 'frost',
  'book_moss', 'book_mist', 'book_star', 'rbook_1', 'rbook_2',
  'enemy_hedgehog', 'enemy_crab', 'enemy_tome', 'enemy_bat', 'enemy_sentinel', 'enemy_beetle',
  'enemy_toad', 'enemy_moth', 'enemy_rootling', 'enemy_shade', 'map_fox', 'map_oldtree', 'map_heartkeeper',
  'fx_light', 'fx_groundvar', 'fx_petal', 'fx_dust',
  'ui_panel', 'ui_button', 'ui_button_hover', 'ui_button_disabled',
  'icon_day', 'icon_ap', 'icon_hp', 'icon_mp',
];
// 계절 그림 (tools/art/make_seasons.py): 앞뜰, 언덕, 호숫가의 나무와 풀이 가을에는 물들고 겨울에는 눈에 덮인다
const SEASONAL = ['tree', 'grass', 'deco_bush', 'deco_grass', 'deco_flowers', 'deco_fern'];
const SEASON_LOOK = ['', '', '_autumn', '_winter'];
HD_KEYS.push(...SEASONAL.flatMap((k) => [`${k}_autumn`, `${k}_winter`]));
export const seasonKey = (key, i) => (SEASONAL.includes(key) ? key + SEASON_LOOK[i] : key);
const HD = new Set(HD_KEYS);
// 반투명 그림자/얼룩은 손실 압축(WebP)에서 알파가 깨져 PNG 로 둔다
const PNG_KEYS = new Set(['fx_groundvar']);

export const ART_KEYS = [
  'witch', 'tree', 'darktree', 'grass', 'mossground', 'path', 'hut', 'gate',
  'enemy_slime', 'enemy_wisp', 'enemy_shroom', 'turtle',
  'herb', 'water', 'twig', 'moss', 'mushroom', 'dust',
  'ui_panel', 'ui_button', 'ui_button_hover', 'ui_button_disabled',
  'icon_day', 'icon_ap', 'icon_hp', 'icon_mp',
];

export function loadArt(scene) {
  HD_KEYS.forEach((key) => scene.load.image(key, `assets/hd/${key}.${PNG_KEYS.has(key) ? 'png' : 'webp'}`));
  ART_KEYS.filter((k) => !HD.has(k)).forEach((key) => scene.load.image(key, `assets/art/${key}.png`));
}

// 불러온 뒤 한 번: 도트 그림은 계단 그대로 또렷하게
export function setupArtFilters(scene) {
  ART_KEYS.filter((k) => !HD.has(k) && scene.textures.exists(k))
    .forEach((k) => scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST));
}

export const isHD = (key) => HD.has(key);

// 고화질 그림의 밀도 (논리 1px 당 그림 픽셀 수). tools/art/make_hd.py 의 density 와 같아야 한다.
// 필드 그림은 카메라가 더 가까이 가므로(MAP_ZOOM) 3배, UI 와 타이틀은 2배.
const DENSITY2 = new Set(['title_bg', 'ui_panel', 'ui_button', 'ui_button_hover', 'ui_button_disabled',
  'icon_day', 'icon_ap', 'icon_hp', 'icon_mp']);
export const density = (key) => (DENSITY2.has(key) ? RES : 3);

// 그림을 논리 크기로 놓기 위한 배율 (고화질 그림은 1/밀도, 도트 그림은 1)
export function artScale(key) {
  return HD.has(key) ? 1 / density(key) : 1;
}

// 몬스터 종류별 그림이 있으면 그것을, 없으면 색을 입히는 임시 'blob'을 쓴다.
export function enemyTexture(scene, type) {
  const key = `enemy_${type}`;
  return scene.textures.exists(key) ? key : 'blob';
}
