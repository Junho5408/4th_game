// Kenney "Tiny Town" / "Tiny Dungeon" (CC0) 타일시트에서 게임 텍스처를 만든다.
// 타일 번호는 public/assets/README.md 의 표를 참고.
// 여기서 만든 키는 art.js 의 임시 도형보다 우선한다 (art.js 는 이미 있는 키를 건너뜀).

const T = 16; // 원본 타일 크기
const COLS = 12; // 시트 가로 타일 수

export const SHEETS = {
  town: 'assets/kenney-tiny-town/tilemap_packed.png',
  dungeon: 'assets/kenney-tiny-dungeon/tilemap_packed.png',
};

export function loadSheets(scene) {
  scene.load.image('sheet_town', SHEETS.town);
  scene.load.image('sheet_dungeon', SHEETS.dungeon);
}

function src(scene, sheet) {
  return scene.textures.get(`sheet_${sheet}`).getSourceImage();
}

// w×h 캔버스 텍스처를 만들고, 각 조각을 그린다.
// parts: [{ sheet, tile, x, y, scale }], shade: 위에 덮을 색 (어둡게 할 때)
function build(scene, key, w, h, parts, shade) {
  if (scene.textures.exists(key)) return;
  const canvas = scene.textures.createCanvas(key, w, h);
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = false;
  parts.forEach(({ sheet, tile, x = 0, y = 0, scale = 2 }) => {
    const sx = (tile % COLS) * T;
    const sy = Math.floor(tile / COLS) * T;
    ctx.drawImage(src(scene, sheet), sx, sy, T, T, x, y, T * scale, T * scale);
  });
  if (shade) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  canvas.refresh();
}

const town = (tile, x, y, scale) => ({ sheet: 'town', tile, x, y, scale });
const dungeon = (tile, x, y, scale) => ({ sheet: 'dungeon', tile, x, y, scale });

export function makeSpriteArt(scene) {
  if (!scene.textures.exists('sheet_town') || !scene.textures.exists('sheet_dungeon')) return;

  // 바닥: 96×96 (3×3 타일)로 묶어 반복 무늬가 덜 보이게. 꽃·풀포기는 드문드문.
  const ground = (layout) => layout.map((tile, i) => town(tile, (i % 3) * 32, Math.floor(i / 3) * 32));
  build(scene, 'grass', 96, 96, ground([0, 1, 0, 0, 0, 0, 2, 0, 1]));
  build(scene, 'mossground', 96, 96, ground([1, 0, 1, 0, 1, 0, 0, 0, 1]), 'rgba(18, 52, 44, 0.5)');
  build(scene, 'path', 32, 32, [town(25)]);

  // 나무: 크기와 충돌 박스는 기존 48×64 그대로, 그림은 아래쪽에 맞춤
  build(scene, 'tree', 48, 64, [town(16, 0, 16, 3)]);
  build(scene, 'darktree', 48, 64, [town(28, 0, 16, 3)], 'rgba(16, 40, 48, 0.4)');

  // 오두막 128×112: 빨간 지붕 2줄 + 나무 벽 1줄
  build(scene, 'hut', 128, 112, [
    town(52, 0, 16), town(53, 32, 16), town(53, 64, 16), town(54, 96, 16),
    town(64, 0, 48), town(65, 32, 48), town(65, 64, 48), town(66, 96, 48),
    town(84, 0, 80), town(72, 32, 80), town(85, 64, 80), town(84, 96, 80),
  ]);

  // 주인공 리오 (32×40, 발밑 충돌 박스는 World.js)
  build(scene, 'witch', 32, 40, [dungeon(99, 0, 8)]);

  // 채집물 (32×32)
  build(scene, 'herb', 32, 32, [town(17)]);
  build(scene, 'water', 32, 32, [dungeon(116)]);
  build(scene, 'twig', 32, 32, [town(106)]);
  build(scene, 'moss', 32, 32, [town(5)]);
  build(scene, 'mushroom', 32, 32, [town(29)]);

  // 몬스터: 밝은 유령 그림에 몬스터별 색을 입힌다 (tint)
  build(scene, 'blob', 36, 32, [dungeon(121, 2, 0)]);
}
