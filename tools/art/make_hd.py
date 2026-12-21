"""Canva 원화를 게임용 고화질 그림으로 바꾼다.

원화: art/canva-map/*.png, art/monsters-canva/*.png (Canva AI 로 만들고 배경 제거, 원본 해상도로 내보냄)
결과: public/assets/hd/<키>.webp

게임은 960x640 논리 좌표를 2배(RES=2) 해상도로 그린다. 그래서 그림은 '논리 크기 x 2' 픽셀로 만들고
게임에서는 0.5 배로 놓는다 (src/sprites.js 의 artScale). 화면 픽셀 하나에 그림 픽셀 하나가 맞는다.
바닥 그림(타일)은 가장자리가 이어지도록 반쯤 밀어 겹쳐 섞는다.

실행: python3 tools/art/make_hd.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'assets' / 'hd'
RES = 2

# 키: (원화, 종류, 논리 크기). sprite 는 (긴 쪽 기준 아님) 높이 기준, w 로 시작하면 너비 기준.
ASSETS = {
    'grass': ('canva-map/grass.png', 'tile', 256, {'sat': 0.72, 'bright': 0.9}),
    'path': ('canva-map/path.png', 'tile', 128),
    'tree': ('canva-map/tree.png', 'sprite', 130),
    'hut': ('canva-map/hut.png', 'sprite_w', 220),
    'witch': ('canva-map/rio_map.png', 'sprite', 66),
    'gate': ('canva-map/gate.png', 'sprite', 120),
    'herb': ('canva-map/herb.png', 'sprite', 34),
    'water': ('canva-map/water.png', 'sprite', 32),
    'twig': ('canva-map/twig.png', 'sprite', 32),
    'enemy_slime': ('monsters-canva/slime.png', 'sprite', 40),
    'enemy_wisp': ('monsters-canva/wisp.png', 'sprite', 56),
    'enemy_shroom': ('monsters-canva/shroom.png', 'sprite', 54),
    'turtle': ('monsters-canva/turtle.png', 'sprite', 88),
    'mossground': ('canva-map/mossground.png', 'tile', 256, {'sat': 0.85, 'bright': 0.8}),
    'darktree': ('canva-map/darktree.png', 'sprite', 140),
    'moss': ('canva-map/moss.png', 'sprite', 28),
    'mushroom': ('canva-map/mushroom.png', 'sprite', 32),
    'dust': ('canva-map/dust.png', 'sprite', 32),
}

# UI (9-slice). 원화를 잘라 '모서리 장식이 corner 픽셀'이 되도록 줄인다. 게임에서 slice 값과 같아야 함 (src/ui.js UI_SLICES)
UI = {
    # 키: (원화, 원화에서 모서리 장식 크기(px), 결과 모서리 크기(px), 밝기)
    'ui_panel': ('canva-map/ui_panel.png', 95, 36, 1.0),
    'ui_button': ('canva-map/ui_button.png', 70, 22, 0.78),
}


def tileable(img, size, sat=1.0, bright=1.0):
    """반 칸 밀린 그림과 섞어 상하좌우가 이어지는 타일로 만든다. sat/bright 로 채도와 밝기를 낮춘다."""
    a = np.asarray(img.convert('RGB').resize((size, size), Image.LANCZOS)).astype(np.float32)
    gray = a.mean(axis=2, keepdims=True)
    a = (gray + (a - gray) * sat) * bright
    b = np.roll(a, (size // 2, size // 2), axis=(0, 1))
    r = np.minimum(np.arange(size), size - 1 - np.arange(size)) / (size / 2)  # 0 가장자리 .. 1 가운데
    r = np.clip(r * 1.6, 0, 1)
    w = (r[:, None] * r[None, :])[..., None]
    return Image.fromarray(np.clip(a * w + b * (1 - w), 0, 255).round().astype(np.uint8))


def sprite(img, size, by_width):
    img = img.convert('RGBA')
    img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    w, h = img.size
    k = (size * RES) / (w if by_width else h)
    return img.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for key, (src, kind, size, *opt) in ASSETS.items():
        img = Image.open(ROOT / 'art' / src)
        out = tileable(img, size * RES, **(opt[0] if opt else {})) if kind == 'tile' else sprite(img, size, kind == 'sprite_w')
        out.save(OUT / f'{key}.webp', 'WEBP', quality=90, method=4)
        print(key, out.size)
    paths('yard_paths', 'path', YARD_PATHS)
    ui()
    icons()
    title()


def adjust(img, bright=1.0, sat=1.0):
    a = np.asarray(img.convert('RGBA')).astype(np.float32)
    rgb = a[..., :3]
    gray = rgb.mean(axis=2, keepdims=True)
    a[..., :3] = np.clip((gray + (rgb - gray) * sat) * bright, 0, 255)
    return Image.fromarray(a.round().astype(np.uint8), 'RGBA')


def ui():
    for key, (src, corner_src, corner, bright) in UI.items():
        img = Image.open(ROOT / 'art' / src).convert('RGBA')
        img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
        k = corner / corner_src
        img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
        adjust(img, bright).save(OUT / f'{key}.webp', 'WEBP', quality=92, method=4)
        print(key, img.size)
        if key == 'ui_button':
            adjust(img, 1.0, 1.1).save(OUT / 'ui_button_hover.webp', 'WEBP', quality=92, method=4)
            adjust(img, 0.5, 0.25).save(OUT / 'ui_button_disabled.webp', 'WEBP', quality=92, method=4)


def icons(size=28):
    """아이콘 4개가 한 줄로 있는 그림을 빈 세로줄로 나눈다: 해, 등불(행동력), 하트(HP), 물방울(MP)"""
    img = Image.open(ROOT / 'art' / 'canva-map' / 'icons.png').convert('RGBA')
    alpha = np.asarray(img.getchannel('A')) > 8
    cols = alpha.any(axis=0)
    runs, start = [], None
    for x, c in enumerate(cols):
        if c and start is None:
            start = x
        elif not c and start is not None:
            runs.append((start, x))
            start = None
    runs = [r for r in runs if r[1] - r[0] > 20]
    assert len(runs) == 4, runs
    for key, (x0, x1) in zip(['icon_day', 'icon_ap', 'icon_hp', 'icon_mp'], runs):
        part = img.crop((x0, 0, x1, img.height))
        part = part.crop(part.getbbox())
        k = size * RES / max(part.size)
        part = part.resize((round(part.width * k), round(part.height * k)), Image.LANCZOS)
        part.save(OUT / f'{key}.webp', 'WEBP', quality=92, method=4)
        print(key, part.size)


def title(w=960, h=640):
    img = Image.open(ROOT / 'art' / 'canva-map' / 'title_bg.png').convert('RGB')
    k = max(w * RES / img.width, h * RES / img.height)
    img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
    x = (img.width - w * RES) // 2
    y = (img.height - h * RES) // 2
    img.crop((x, y, x + w * RES, y + h * RES)).save(OUT / 'title_bg.webp', 'WEBP', quality=88, method=4)
    print('title_bg')


# 맵의 흙길: 길 모양(사각형들)을 흐린 가장자리로 합쳐 한 장으로 만든다 (src/scenes/World.js 의 YARD_PATHS 와 같아야 함)
# (왼쪽, 위, 오른쪽, 아래) 논리 좌표
YARD_PATHS = [(766, 320, 834, 630), (766, 566, 1560, 634)]


def paths(key, tile_key, rects, pad=24):
    from PIL import ImageDraw, ImageFilter
    x0 = min(r[0] for r in rects) - pad
    y0 = min(r[1] for r in rects) - pad
    x1 = max(r[2] for r in rects) + pad
    y1 = max(r[3] for r in rects) + pad
    w, h = (x1 - x0) * RES, (y1 - y0) * RES
    tile = Image.open(OUT / f'{tile_key}.webp').convert('RGB')
    tex = Image.new('RGB', (w, h))
    for ty in range(0, h, tile.height):
        for tx in range(0, w, tile.width):
            tex.paste(tile, (tx, ty))
    mask = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(mask)
    for (a, b, c, e) in rects:
        d.rounded_rectangle(((a - x0) * RES, (b - y0) * RES, (c - x0) * RES, (e - y0) * RES), radius=18 * RES, fill=255)
    # 가장자리를 들쭉날쭉하게 한 뒤 흐리게
    rng = np.random.default_rng(7)
    noise = Image.fromarray((rng.random((h // 8, w // 8)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    m = np.asarray(mask.filter(ImageFilter.GaussianBlur(6 * RES))).astype(np.float32)
    m = np.clip((m - 128) * 2.2 + (np.asarray(noise).astype(np.float32) - 128) * 0.9 + 128, 0, 255)
    mask = Image.fromarray(m.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2 * RES))
    out = tex.convert('RGBA')
    out.putalpha(mask)
    out.save(OUT / f'{key}.webp', 'WEBP', quality=90, method=4)
    print(key, out.size, 'at', (x0, y0))


if __name__ == '__main__':
    main()
