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
| rio_map_back.png | 리오 뒷모습 (걷기용, rio_map 참고 이미지로 생성) | MAHeV6JKuwY / MAHeV_QtI14 |
| rio_map_side.png | 리오 옆모습 (걷기용, 오른쪽 보기) | MAHeV2T6ts8 / MAHeV0YU25w |
| rio_map_front34.png | 리오 앞쪽 비스듬한 모습 (방향 전환, 대각선 걷기용, 오른쪽 보기) | MAHedYASuU4 / MAHedQoVZyU |
| rio_map_back34.png | 리오 뒤쪽 비스듬한 모습 (방향 전환, 대각선 걷기용, 오른쪽 보기) | MAHedbUCCDQ / MAHedZmMHw0 |
| gate.png | 이끼 골짜기 관문 | MAHeVtDr8Gk / MAHeVuxYWVw |
| herb.png, water.png, twig.png | 채집물 (200px 미리보기로 충분) | MAHeVlWi0z4, MAHeVj8axn8, MAHeVl6x3v4 |

프롬프트 공통: "2D game asset illustration of ..., seen from a top-down three-quarter RPG view,
hand-painted anime mobile game style, clean dark-brown lineart, soft cel shading, isolated on a solid pure
white background, no ground, no text". 바닥은 "Seamless tileable top-down ... texture".

## 이끼 골짜기, 타이틀, UI

| 파일 | 쓰임 | Canva media id |
|---|---|---|
| mossground.png | 이끼 골짜기 바닥 타일 | MAHeVv5aCRU (첫 시도 MAHeVnW4IJ0 은 얼굴처럼 보이는 버섯이 있어 버림) |
| darktree.png | 골짜기 나무 | MAHeVg4SYBI / MAHeVn9u5nM |
| moss.png, mushroom.png, dust.png | 채집물/반딧불 가루 | MAHeVhKYNmw, MAHeVp5505Y, MAHeVp8ax3g |
| title_bg.png | 타이틀 배경 | MAHeVkrj5So |
| ui_panel.png, ui_button.png | 9-slice 패널, 버튼 (hover, disabled 는 밝기만 바꿔 만듦) | MAHeVvL9yIw, MAHeVm4qmKE |
| icons.png | 해, 등불, 하트, 물방울 아이콘 (한 장을 나눔) | MAHeVhpEUAc |

## 장식물 (200px 미리보기로 충분)

deco_flowers MAHeVoHXxkM, deco_bush MAHeVhnSb1E, deco_rocks MAHeViBXG1o, deco_grass MAHeVtOxQUI,
deco_stump MAHeVrwliUI, deco_fern MAHeVgAGUj4, deco_glowshroom MAHeVs8USc4, deco_log MAHeVlz8cKg

## 안개 늪, 고목의 심장, 새 재료 (2차)

swampground MAHeWNS-9WM, swamptree MAHeWG_yOBE (원본 MAHeWHPw6fg), heartground MAHeWGTV0dU,
hearttree MAHeWFy1UpU (원본 MAHeWGeaWKU).
items/ 폴더 (200px 미리보기, 흰 바탕은 직접 지움): bane MAHeWJI0C-s, crystal MAHeWGfiQGY, wing MAHeWCmCYRA,
seed MAHeWFi0DRw, sap MAHeWEFSjwQ, gloom MAHeWFQPJSM, petal MAHeWPOwvGo, berry MAHeWEFkKxw, acorn MAHeWOeiYXI,
frost MAHeWGplN1U, book MAHeWA4-Plk (마법서·연금 노트 공용), signpost MAHeWDPyZ7o.

## 넓은 맵 지형과 소품 (3차)

water_tile MAHeaB6adYs, cavefloor MAHeaE5M65k, caverock MAHeaBKHP14, ruinfloor MAHeaCyGZss, props/elder MAHeaMsTHKI.
소품 시트 (흰 바탕에 3x2 칸): MAHeaMZUFU4 (이정표, 굴 입구, 우물, 울타리, 배, 허수아비), MAHeaJGgrGo (기둥, 돌담, 올빼미,
수정, 바위, 가시덩굴), MAHeaOunKAA (부들, 연잎, 큰 버섯, 뿌리 문, 사당, 널빤지).
한 Canva 디자인(DAHeaM_5Sxg)에 쪽마다 놓고 2160px PNG 로 내보낸 뒤 `tools/art/cut_props.py` 로 자른다.
