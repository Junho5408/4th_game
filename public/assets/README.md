# 그림 에셋

`art/` 폴더의 그림은 모두 이 프로젝트를 위해 직접 그린 픽셀아트입니다 (외부 에셋 없음).
`tools/art/make_art.py` 가 코드로 그려서 PNG로 저장합니다.

## 그림 고치기

1. `tools/art/make_art.py` 에서 해당 함수(예: `witch()`, `hut()`)나 색 팔레트를 고칩니다.
2. 저장소 맨 위 폴더에서 실행합니다. Python 3, numpy, Pillow 가 필요합니다.
   `python3 tools/art/make_art.py --preview preview.png`
3. `public/assets/art/*.png` 가 새로 만들어지고, `preview.png` 에서 한눈에 확인할 수 있습니다.

## 키 이름

| 키 | 크기 | 설명 |
|---|---|---|
| witch | 32×48 | 주인공 리오 (등불을 든 견습 마녀) |
| tree / darktree | 64×80 | 앞뜰 활엽수 / 이끼 골짜기 전나무 |
| grass / mossground / path | 32×32 | 이어 붙여도 이음새가 없는 바닥 타일 |
| hut | 128×112 | 이끼 지붕 통나무 오두막 |
| gate | 64×64 | 돌 고리 관문 |
| enemy_slime / enemy_wisp / enemy_shroom | 약 32~36 | 이슬 젤리 / 도깨비불 / 심술 버섯 |
| turtle | 84×60 | 수문장 돌거북 |
| herb, water, twig, moss, mushroom, dust | 24×24 | 채집물 |
| ui_panel, ui_button(_hover/_disabled) | 24×24 | 9-slice 패널·버튼 (게임에서 2배로 키움) |
| icon_day, icon_ap, icon_hp, icon_mp | 16×16 | 상단 바 아이콘 |

다른 PNG로 바꾸고 싶으면 같은 이름으로 `art/` 에 덮어쓰면 됩니다.
`art.js` 의 임시 도형은 그림 파일을 못 불러왔을 때만 쓰입니다.

## 글꼴

`fonts/Galmuri11-Bold.woff2` 는 이소연(quiple)의 한글 픽셀 글꼴 Galmuri11 Bold 입니다.
SIL Open Font License 1.1 이며, 라이선스 전문은 `fonts/Galmuri-OFL.txt` 에 있습니다.
