# 맵 원화 (Canva AI)

Canva AI 로 뽑고 배경을 지운 원화입니다. `tools/art/make_hd.py` 가 이 그림들을 게임용 크기로 줄여
`public/assets/hd/*.webp` 를 만듭니다 (바닥 그림은 이어지는 타일로, 흙길은 한 장으로 합침).

| 파일 | 쓰임 | Canva media id (배경 제거본 / 원본) |
|---|---|---|
| grass.png | 앞뜰 풀밭 타일 | - / MAHeVnoK7cE |
| path.png | 흙길 타일 | - / MAHeVnib2O8 |
| tree.png | 나무 | MAHeVg9RxlA / MAHeVnJFs3Q |
| hut.png | 오두막 | MAHeVvdcF2Q / MAHeVo62NME |
| rio_map.png | 맵에서 걷는 리오 (2등신) | MAHeVplFvTI / MAHeVuv8Hqk |
| gate.png | 이끼 골짜기 관문 | MAHeVtDr8Gk / MAHeVuxYWVw |
| herb.png, water.png, twig.png | 채집물 (200px 미리보기로 충분) | MAHeVlWi0z4, MAHeVj8axn8, MAHeVl6x3v4 |

프롬프트 공통: "2D game asset illustration of ..., seen from a top-down three-quarter RPG view,
hand-painted anime mobile game style, clean dark-brown lineart, soft cel shading, isolated on a solid pure
white background, no ground, no text". 바닥은 "Seamless tileable top-down ... texture".
