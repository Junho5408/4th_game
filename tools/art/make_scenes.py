"""Canva 장면 그림(전투 배경, 오두막 안, 마을, 엔딩)과 아이콘 시트를 게임용으로 만든다.

원화: art/scenes-canva/*.webp (목록과 Canva id 는 그 폴더의 README)
결과: public/assets/scenes/*.webp (화면 가득, 2272x1280), public/assets/train/*.webp, public/assets/hd/<물건>.webp
실행: python3 tools/art/make_scenes.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'scenes-canva'
PUB = ROOT / 'public' / 'assets'
FULL = (2272, 1280)  # 화면 1136x640 의 두 배
SMALL = {'end_', 'map_'}  # 이 이름으로 시작하면 원화 크기만큼만 (1680 너비)
ICONS = {
    'items_1': ['potion', 'hipotion', 'ether', 'bomb', 'icebottle', 'venom', 'guardcharm', 'speedcharm', 'stone'],
    'items_2': ['vitalis', 'manalis', 'sagelis', 'windlis', 'senselis', 'wick', 'lampshade', 'lampcore', 'jelly'],
    'items_3': ['sachet', 'dye', 'cookie', 'tea', 'pie', 'stew', 'soup', 'coin', 'scroll'],
}
ICON = 192
CARDS = ['chop', 'meditate', 'read', 'firefly', 'listen', 'offer']


def cover(img, size):
    k = max(size[0] / img.width, size[1] / img.height)
    img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
    x, y = (img.width - size[0]) // 2, (img.height - size[1]) // 2
    return img.crop((x, y, x + size[0], y + size[1]))


def scenes():
    out = PUB / 'scenes'
    out.mkdir(parents=True, exist_ok=True)
    for f in sorted(SRC.glob('*.webp')):
        if f.stem in ICONS or f.stem == 'training':
            continue
        small = any(f.stem.startswith(p) for p in SMALL)
        cover(Image.open(f).convert('RGB'), (1704, 960) if small else FULL).save(out / f.name, 'WEBP', quality=82, method=5)
        print(f.name)


def icons():
    """흰 바탕 3x3 시트. 바깥에서 이어진 흰색만 지운다 (흰 찻잔이나 종이는 남는다)."""
    for name, keys in ICONS.items():
        img = Image.open(SRC / f'{name}.webp').convert('RGB')
        near_white = Image.fromarray(((np.asarray(img).min(axis=2) > 236) * 255).astype(np.uint8)).copy()
        ImageDraw.floodfill(near_white, (2, 2), 128)
        solid = np.asarray(near_white) != 128
        # 이어진 덩어리를 가운데가 놓인 칸으로 모은다 (칸 경계를 넘은 그림도 온전히)
        q = 6
        small = Image.fromarray((solid * 255).astype(np.uint8)).resize((img.width // q, img.height // q), Image.BOX)
        small = small.point(lambda v: 255 if v > 30 else 0).filter(ImageFilter.MaxFilter(3)).copy()
        owner = np.full((small.height, small.width), -1)
        while True:
            ys, xs = np.nonzero(np.asarray(small) == 255)
            if not len(xs):
                break
            ImageDraw.floodfill(small, (int(xs[0]), int(ys[0])), 100)
            blob = np.asarray(small) == 100
            by, bx = np.nonzero(blob)
            cell = min(2, int(by.mean() * 3 / small.height)) * 3 + min(2, int(bx.mean() * 3 / small.width))
            owner[blob] = cell
            small = Image.fromarray(np.where(blob, 0, np.asarray(small)).astype(np.uint8)).copy()
        big = np.asarray(Image.fromarray((owner + 1).astype(np.uint8)).resize(img.size, Image.NEAREST)).astype(int) - 1
        for i, key in enumerate(keys):
            a = Image.fromarray(((solid & (big == i)) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
            one = img.convert('RGBA')
            one.putalpha(a)
            one = one.crop(a.point(lambda v: 255 if v > 20 else 0).getbbox())
            one.thumbnail((ICON, ICON), Image.LANCZOS)
            tile = Image.new('RGBA', (ICON, ICON))
            tile.paste(one, ((ICON - one.width) // 2, (ICON - one.height) // 2))
            tile.save(PUB / 'hd' / f'{key}.webp', 'WEBP', quality=88, method=5)
        print(name)


def cards():
    out = PUB / 'train'
    out.mkdir(parents=True, exist_ok=True)
    img = Image.open(SRC / 'training.webp').convert('RGB')
    white = np.asarray(img).min(axis=2) > 235

    def runs(line):
        spans, start = [], None
        for i, v in enumerate(list(~line) + [False]):
            if v and start is None:
                start = i
            if not v and start is not None:
                if i - start > 200:
                    spans.append((start, i))
                start = None
        return spans
    cols = runs(white.mean(axis=0) > 0.9)
    rows = runs(white.mean(axis=1) > 0.9)
    assert len(cols) == 3 and len(rows) == 2, (cols, rows)
    for i, key in enumerate(CARDS):
        (x0, x1), (y0, y1) = cols[i % 3], rows[i // 3]
        card = img.crop((x0 + 10, y0 + 10, x1 - 10, y1 - 10))
        cover(card, (460, 460)).save(out / f'{key}.webp', 'WEBP', quality=86, method=5)
    print('training')


if __name__ == '__main__':
    scenes()
    icons()
    cards()
