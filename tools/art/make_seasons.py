"""앞뜰, 언덕, 호숫가의 계절 그림: 봄/여름 그림의 색을 바꿔 가을(_autumn)과 겨울(_winter)을 만든다.
python3 tools/art/make_seasons.py  ->  public/assets/hd/<키>_autumn.webp, <키>_winter.webp"""
from pathlib import Path

import numpy as np
from PIL import Image

HD = Path(__file__).resolve().parents[2] / 'public/assets/hd'
KEYS = ['tree', 'grass', 'deco_bush', 'deco_grass', 'deco_flowers', 'deco_fern']


def greens(rgb):
    """초록 정도 0~1 (줄기, 꽃, 흙은 그대로 두려고)"""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return np.clip((g - np.maximum(b, r * 0.86)) / 26, 0, 1)[..., None]


def ramp(lum, stops):
    xs = [s[0] for s in stops]
    return np.stack([np.interp(lum, xs, [s[1][c] for s in stops]) for c in range(3)], -1)


AUTUMN = {
    'tree': [(0, (58, 22, 14)), (90, (172, 74, 28)), (150, (228, 130, 42)), (230, (255, 214, 116))],
    'deco_bush': [(0, (54, 22, 18)), (90, (160, 58, 34)), (150, (214, 104, 48)), (230, (250, 190, 104))],
    'rest': [(0, (52, 38, 14)), (90, (136, 106, 42)), (150, (190, 156, 70)), (230, (240, 214, 130))],
}
WINTER = [(0, (52, 66, 92)), (70, (128, 150, 176)), (130, (204, 218, 232)), (230, (250, 253, 255))]

for key in KEYS:
    im = np.asarray(Image.open(HD / f'{key}.webp').convert('RGBA')).astype(np.float32)
    rgb, a = im[..., :3], im[..., 3:]
    lum = rgb @ np.array([0.3, 0.59, 0.11], np.float32)
    k = greens(rgb)
    out = {'autumn': rgb * (1 - k) + ramp(lum, AUTUMN.get(key, AUTUMN['rest'])) * k}
    # 겨울: 위를 향한 밝은 잎은 눈, 그늘은 푸른 잿빛. 땅은 대비를 낮춰 눈밭처럼
    snow = ramp(lum, WINTER)
    if key == 'grass':
        snow = 206 + (snow - snow.mean((0, 1))) * 0.42 + np.array([-2, 8, 20])
    kw = np.clip(k + 0.12, 0, 1) if key != 'deco_flowers' else np.clip(k + 0.55, 0, 1)
    out['winter'] = rgb * (1 - kw) + snow * kw
    for name, o in out.items():
        px = np.concatenate([np.clip(o, 0, 255), a], -1).astype(np.uint8)
        Image.fromarray(px, 'RGBA').save(HD / f'{key}_{name}.webp', 'WEBP', quality=88, method=4)
        print(f'{key}_{name}')
