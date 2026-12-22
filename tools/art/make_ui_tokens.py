"""UI 에 쓰는 작은 얼굴 그림(초상화, 전투 차례 표시 토큰)을 만든다.

    python3 tools/art/make_ui_tokens.py

- 리오 초상화: art/rio-canva/base_full.png 의 얼굴 부분을 잘라 256px 로.
- 몬스터 토큰: art/monsters-canva/<종류>.png 의 위쪽(머리) 정사각형을 잘라 128px 로.
결과는 public/assets/ui/*.webp.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/assets/ui'
OUT.mkdir(parents=True, exist_ok=True)

rio = Image.open(ROOT / 'art/rio-canva/base_full.png').convert('RGBA')
rio.crop((330, 200, 820, 690)).resize((256, 256), Image.LANCZOS).save(OUT / 'rio_portrait.webp', quality=90)

# 머리가 위쪽에 있지 않은 것은 잘라낼 정사각형의 세로 위치(0~1)를 따로 준다
FOCUS = {'turtle': 0.35, 'heartkeeper': 0.05, 'oldtree': 0.0, 'fox': 0.0, 'hedgehog': 0.0, 'crab': 0.1, 'bat': 0.5, 'beetle': 0.0}
for src in sorted((ROOT / 'art/monsters-canva').glob('*.png')):
    im = Image.open(src).convert('RGBA')
    l, t, r, b = im.getbbox()
    w, hgt = r - l, b - t
    side = min(w, hgt)
    if w > hgt:  # 가로로 긴 그림: 가운데 쪽 정사각형
        x0 = l + int((w - side) * FOCUS.get(src.stem, 0.5))
        box = (x0, t, x0 + side, t + side)
    else:
        y0 = t + int((hgt - side) * FOCUS.get(src.stem, 0.0))
        box = (l, y0, l + side, y0 + side)
    im.crop(box).resize((128, 128), Image.LANCZOS).save(OUT / f'token_{src.stem}.webp', quality=90)
    print(src.stem, box)

# 이야기 장면의 얼굴 그림과 여는 그림
STORY = ROOT / 'art/story-canva'
for name in ('teacher', 'hana', 'elder'):
    Image.open(STORY / f'{name}.png').convert('RGB').resize((256, 256), Image.LANCZOS).save(OUT / f'face_{name}.webp', quality=90)
Image.open(STORY / 'opening.png').convert('RGB').resize((1440, 960), Image.LANCZOS).save(OUT / 'story_opening.webp', quality=86)
