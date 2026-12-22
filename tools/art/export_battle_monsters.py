"""2차 몬스터(안개 늪, 고목의 심장)의 전투용 한 장짜리 그림을 만든다.

원화: art/monsters-canva/<종류>.png (Canva AI, 배경 제거)
결과: public/assets/live2d/monsters/<종류>_full.webp (높이 최대 720px)
src/live2d.js 의 MONSTER_RIGS 에서 w, h 를 이 결과 크기로 맞춘다 (출력에 찍힘).
실행: python3 tools/art/export_battle_monsters.py
"""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'assets' / 'live2d' / 'monsters'
TYPES = ['toad', 'moth', 'fox', 'rootling', 'shade', 'oldtree', 'heartkeeper',
         'hedgehog', 'crab', 'tome', 'bat', 'sentinel', 'beetle']
MAX_H = 720

OUT.mkdir(parents=True, exist_ok=True)
for t in sys.argv[1:] or TYPES:
    img = Image.open(ROOT / 'art' / 'monsters-canva' / f'{t}.png').convert('RGBA')
    k = min(1, MAX_H / img.height)
    img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
    img.save(OUT / f'{t}_full.webp', 'WEBP', quality=90, method=4)
    print(t, img.size)
