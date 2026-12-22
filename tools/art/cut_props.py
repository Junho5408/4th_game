"""Canva 소품 시트(흰 바탕, 3x2 칸)를 소품 하나씩으로 자르고 흰 바탕을 지운다.

입력: Canva 에서 PNG 로 내보낸 폴더 (1.png 물 ... 8.png 소품 시트 3)
결과: art/canva-map/props/*.png, art/canva-map/{water_tile,cavefloor,caverock,ruinfloor}.png
실행: python3 tools/art/cut_props.py <내보낸 폴더>
다음: python3 tools/art/make_hd.py <키...>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
MAP = ROOT / 'art' / 'canva-map'
TILES = {1: 'water_tile', 2: 'cavefloor', 3: 'caverock', 4: 'ruinfloor'}
SHEETS = {
    6: ['lamp', 'cavegate', 'well', 'fence', 'boat', 'scarecrow'],
    7: ['pillar', 'ruinwall', 'owl', 'crystals', 'stalagmite', 'thorns'],
    8: ['reeds', 'lilypad', 'bigshroom', 'rootarch', 'shrine', 'plank'],
}


# 가지나 기둥 사이 작은 틈까지 비워야 하는 소품
HOLES = {'thorns', 'well', 'lilypad', 'fence'}


def cutout(img, seed=9, step=6):
    """바깥 흰 바탕과, 고리 안쪽처럼 갇힌 큰 흰 부분을 투명하게 (마스크는 절반 크기로 계산)"""
    small = np.asarray(img.convert('RGB').resize((img.width // 2, img.height // 2), Image.BOX))
    white = Image.fromarray(((small.min(axis=2) > 240) * 255).astype(np.uint8)).copy()
    solid = np.asarray(white.filter(ImageFilter.MinFilter(seed)))  # 이만큼 넓게 흰 곳만 바탕의 씨앗
    for y, x in zip(*np.nonzero(solid[::step, ::step])):
        p = (int(x) * step, int(y) * step)
        if white.getpixel(p) == 255:
            ImageDraw.floodfill(white, p, 128)
    bg = Image.fromarray(((np.asarray(white) == 128) * 255).astype(np.uint8))
    # 흰 테두리가 남지 않게 바탕을 조금 넓힌 뒤 부드럽게
    bg = bg.filter(ImageFilter.MaxFilter(3)).resize(img.size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(1))
    out = img.convert('RGBA')
    a = 255 - np.asarray(bg)
    if img.mode == 'RGBA':  # 이미 지운 곳은 그대로 투명하게
        a = np.minimum(a, np.asarray(img.getchannel('A')))
    out.putalpha(Image.fromarray(a))
    return out


def trim(img):
    return img.crop(img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


def split(sheet, names):
    """이어진 덩어리를 찾아 가운데가 속한 칸(3x2)의 소품으로 나눈다 (칸 경계를 살짝 넘은 그림도 온전히)"""
    q = 4
    m = sheet.getchannel('A').resize((sheet.width // q, sheet.height // q), Image.BOX)
    m = m.point(lambda v: 255 if v > 20 else 0).filter(ImageFilter.MaxFilter(5)).copy()
    owner = np.full((m.height, m.width), -1)
    while True:
        ys, xs = np.nonzero(np.asarray(m) == 255)
        if not len(xs):
            break
        ImageDraw.floodfill(m, (int(xs[0]), int(ys[0])), 128)
        blob = np.asarray(m) == 128
        by, bx = np.nonzero(blob)
        owner[blob] = int(bx.mean() * 3 // m.width) + 3 * int(by.mean() * 2 // m.height)
        m = Image.fromarray(np.where(blob, 0, np.asarray(m)).astype(np.uint8)).copy()
    for i, name in enumerate(names):
        keep = Image.fromarray(((owner == i) * 255).astype(np.uint8)).resize(sheet.size, Image.NEAREST)
        part = sheet.copy()
        part.putalpha(Image.fromarray(np.minimum(np.asarray(part.getchannel('A')), np.asarray(keep))))
        part = trim(part)
        if name in HOLES:
            part = cutout(part, 3, 2)
        part.save(MAP / 'props' / f'{name}.png')


def main():
    src = Path(sys.argv[1])
    (MAP / 'props').mkdir(exist_ok=True)
    for n, name in TILES.items():
        Image.open(src / f'{n}.png').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(MAP / f'{name}.png')
    tree = trim(cutout(Image.open(src / '5.png')))
    tree.thumbnail((1400, 1400), Image.LANCZOS)
    tree.save(MAP / 'props' / 'elder.png')
    for n, names in SHEETS.items():
        split(cutout(Image.open(src / f'{n}.png').crop((0, 0, 2160, 1430))), names)


if __name__ == '__main__':
    main()
