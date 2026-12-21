# 그림 에셋 넣는 곳

지금은 `src/art.js`가 코드로 그린 임시 도형을 씁니다.
무료 에셋으로 바꾸려면:

1. 상업적 사용이 가능한 무료 에셋을 받습니다. 추천: Kenney "Tiny Town", "Tiny Dungeon" (CC0, 출처 표기 불필요).
2. PNG 파일을 이 폴더(`public/assets/`)에 넣습니다.
3. `src/scenes/Boot.js`의 `preload()`에서 같은 키 이름으로 불러옵니다. 예:
   `this.load.image('tree', 'assets/tree.png');`
   이미 불러온 키는 `art.js`가 덮어쓰지 않습니다.

쓰는 키 이름: grass, mossground, path, tree, darktree, hut, witch, herb, water, twig, moss, mushroom, dust, blob, turtle, gate

받은 에셋의 라이선스 파일도 이 폴더에 함께 넣어 두세요.
