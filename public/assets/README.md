# 그림 에셋

## 지금 쓰는 에셋

| 폴더 | 에셋 | 만든 이 | 라이선스 |
|---|---|---|---|
| `kenney-tiny-town/` | Tiny Town 1.1 | Kenney (www.kenney.nl) | CC0 (출처 표기 불필요, 상업 이용 가능) |
| `kenney-tiny-dungeon/` | Tiny Dungeon 1.0 | Kenney (www.kenney.nl) | CC0 (출처 표기 불필요, 상업 이용 가능) |

받은 곳: OpenGameArt에 Kenney가 올린 공식 업로드
(https://opengameart.org/content/tiny-town, https://opengameart.org/content/tiny-dungeon).
각 폴더의 `License.txt`가 원본 라이선스 파일입니다.

`tilemap_packed.png`는 16×16 타일 12×11칸짜리 시트입니다 (타일 번호는 왼쪽 위 0부터 가로로 셉니다).
`src/sprites.js`가 이 시트에서 타일을 잘라 2배로 키워 게임 텍스처를 만듭니다.

## 어떤 키에 어떤 타일을 쓰나

| 게임 키 | 시트 | 타일 번호 |
|---|---|---|
| grass, mossground (어둡게) | town | 0, 1, 2 |
| path | town | 25 |
| tree / darktree (어둡게) | town | 16 / 28 |
| hut | town | 52–54, 64–66, 72, 84, 85 |
| witch (리오) | dungeon | 99 |
| herb, twig, moss, mushroom | town | 17, 106, 5, 29 |
| water | dungeon | 116 |
| blob (몬스터, 색은 data.js의 tint) | dungeon | 121 |

아직 코드로 그린 임시 그림: turtle(수문장 돌거북, 맞는 타일이 없음), gate, dust, spark.

## 바꾸거나 더 넣는 법

- 다른 타일로 바꾸기: `src/sprites.js`에서 타일 번호만 고치면 됩니다.
- 따로 받은 PNG 쓰기: 이 폴더에 넣고 `src/scenes/Boot.js`의 `preload()`에서 같은 키로 불러옵니다.
  예: `this.load.image('turtle', 'assets/turtle.png');` 이미 있는 키는 `sprites.js`와 `art.js`가 덮어쓰지 않습니다.
- 새 에셋을 넣을 때는 라이선스 파일도 함께 넣어 주세요.
