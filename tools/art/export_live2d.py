"""live2d-test/parts 의 파츠 PNG 를 게임용 WebP 로 바꿔 public/assets/live2d 에 넣는다.

PNG 원본(약 9MB)은 테스트 페이지용으로 두고, 게임은 같은 크기의 WebP(약 0.9MB)를 쓴다.
크기를 바꾸지 않으므로 src/live2d.js 의 좌표는 그대로 맞는다.
실행: python3 tools/art/export_live2d.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'live2d-test' / 'parts'
OUT = ROOT / 'public' / 'assets' / 'live2d'

for sub, dst in (('', 'rio'), ('monsters', 'monsters')):
    out = OUT / dst
    out.mkdir(parents=True, exist_ok=True)
    for f in sorted((SRC / sub).glob('*.png')):
        Image.open(f).save(out / (f.stem + '.webp'), 'WEBP', quality=90, method=4)
        print(out / (f.stem + '.webp'))
