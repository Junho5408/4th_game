# 적 몬스터 원화 (Canva AI)

Canva AI(generate-image)로 뽑고, 배경 제거 후 투명 PNG로 원본 해상도 그대로 내보낸 그림입니다.
여백 8px만 남기고 잘라냈습니다. 파츠는 `tools/art/cut_monster_parts.py` 가
`live2d-test/parts/monsters/` 로 잘라 냅니다.

| 파일 | 몬스터 | 크기 | Canva media id (배경 제거본 / 원본) |
|---|---|---|---|
| slime.png | 이슬 젤리 | 672x715 | MAHeVm18YqA / MAHeVoUbBeo |
| wisp.png | 길 잃은 도깨비불 | 599x937 | MAHeVvidlYU / MAHeVq1R7QA |
| shroom.png | 심술 버섯 | 804x927 | MAHeVhlzFJ8 / MAHeVnwWCIw |
| turtle.png | 수문장 돌거북 | 1024x958 | MAHeVhGry4g / MAHeVvZcCFs |

## 프롬프트 형식

"2D game monster illustration, <몬스터 설명>. Fantasy RPG enemy, front view, clean crisp dark-brown
lineart, soft cel shading, high quality mobile game art. Isolated on a solid pure white background,
no background elements, no text, no watermark, full body."

돌거북은 처음 그림이 너무 사실적이라 다시 뽑았습니다. 추가 문구:
"2D anime-style, cute but imposing chibi stone guardian turtle, stylized cartoon look, not realistic,
simple shapes, three-quarter front view facing left".

## 파츠

- 이슬 젤리: slime_body, slime_drop (머리 위 물방울, 스프링으로 흔들림)
- 도깨비불: wisp_body, wisp_sparks (불꽃 조각, 따로 깜빡임) + 가산 합성 빛
- 심술 버섯: shroom_stem, shroom_cap (갓, 스프링으로 흔들림)
- 수문장 돌거북: turtle_body, turtle_head (머리가 따로 끄덕임)

## 2차 몬스터 (안개 늪, 고목의 심장)

전투에서는 한 장짜리 그림을 통째로 움직입니다 (`tools/art/export_battle_monsters.py` → `public/assets/live2d/monsters/<종류>_full.webp`).
맵에서는 `tools/art/make_hd.py` 가 enemy_<종류> 또는 map_<종류> 로 줄여 씁니다.

| 파일 | 몬스터 | Canva media id (배경 제거본 / 원본) |
|---|---|---|
| toad.png | 안개 두꺼비 | MAHeWMOwVNo / MAHeWHICDoU |
| moth.png | 등불 나방 | MAHeWImiaUo / MAHeWCbqASU |
| fox.png | 수문장 늪안개 여우 | MAHeWOd3uEU / MAHeWG6lF0U |
| rootling.png | 뿌리 꼬마 | MAHeWBg_f4k / MAHeWPwNgNU |
| shade.png | 등불 먹는 그림자 | MAHeWFjSRVw / MAHeWDVzTJA |
| oldtree.png | 수문장 잠든 고목 | MAHeWI3tT5s / MAHeWCqf0Zs |
| heartkeeper.png | 숲의 심장지기 | MAHeWM7HjTY / MAHeWPsD6IU |

## 3차 몬스터 (버릇이 있는 6종)

2차와 같은 방식입니다.

| 파일 | 몬스터 | Canva media id (배경 제거본 / 원본) |
|---|---|---|
| hedgehog.png | 꽃가시 고슴도치 | MAHeahO3gyk / MAHeakWiZeY |
| crab.png | 달소라 집게 | MAHeaqVs6kw / MAHealITMJM |
| tome.png | 굶주린 마법책 | MAHearZikps / MAHearIluB0 |
| bat.png | 수정 박쥐 | MAHeagJPPk8 / MAHeansW8Kk |
| sentinel.png | 이끼 석상 | MAHeaiNDoF8 / MAHeai7au2k |
| beetle.png | 불씨 딱정벌레 | MAHeakWELXA / MAHearfpR0U |
