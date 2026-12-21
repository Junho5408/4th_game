"""맵에서 걷는 리오: 앞/뒤/옆 그림을 '몸'과 '다리 두 개'로 나눈다.

원화: art/canva-map/rio_map.png(앞), rio_map_back.png(뒤), rio_map_side.png(옆, 오른쪽을 봄)
결과: public/assets/hd/witch_<방향>_{body,leg_a,leg_b}.webp (셋 다 같은 크기, 0,0 에 겹침)
      src/walkRig.js (엉덩이 높이, 다리 위치 등 숫자)

다리 자르기: 아래에서부터 올라가며 불투명한 폭이 좁은 줄(다리만 있는 줄)을 찾고,
치마 끝 바로 아래를 자른다. 앞/뒤는 두 다리 사이 빈 세로줄로 왼/오를 나눈다.
옆모습은 다리가 하나만 보여서 같은 다리를 뒤쪽 다리로 한 번 더 쓴다(조금 어둡게).
실행: python3 tools/art/make_walk.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'assets' / 'hd'
HEIGHT = 66  # 논리 키 (make_hd.py 의 witch 와 같음)
DENSITY = 3
SRC = {'down': 'rio_map.png', 'up': 'rio_map_back.png', 'side': 'rio_map_side.png'}


def load(name):
    img = Image.open(ROOT / 'art' / 'canva-map' / name).convert('RGBA')
    img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    k = HEIGHT * DENSITY / img.height
    return img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)


def main():
    info = {}
    for d, name in SRC.items():
        img = load(name)
        a = np.asarray(img).copy()
        alpha = a[..., 3] > 40
        h, w = alpha.shape
        width = np.array([(int(np.ptp(np.nonzero(r)[0])) + 1) if r.any() else 0 for r in alpha])
        # 아래에서 위로: 폭이 이미지 폭의 45% 를 넘는 첫 줄 = 치마 끝
        y = h - 1
        while y > h * 0.5 and width[y] < w * 0.45:
            y -= 1
        cut = y + 4  # 레이스 조각이 다리에 붙지 않게 조금 아래
        legs = np.zeros_like(alpha)
        legs[cut:] = alpha[cut:]
        cols = np.nonzero(legs.any(axis=0))[0]
        x0, x1 = cols.min(), cols.max()
        if d == 'side':
            split = None
        else:
            # 두 다리 사이: 다리 영역 가운데쯤에서 불투명 픽셀이 가장 적은 세로줄
            mid = slice(x0 + (x1 - x0) // 4, x1 - (x1 - x0) // 4)
            counts = legs[:, mid].sum(axis=0)
            split = int(mid.start + int(np.argmin(counts)))
        body = a.copy()
        body[cut:, :, 3] = 0
        Image.fromarray(body, 'RGBA').save(OUT / f'witch_{d}_body.webp', 'WEBP', quality=92)
        la = np.zeros_like(a)
        lb = np.zeros_like(a)
        if split is None:
            la[cut:] = a[cut:]
            lb[cut:] = a[cut:]
            lb[..., :3] = (lb[..., :3] * 0.72).astype(np.uint8)  # 뒤쪽 다리는 어둡게
        else:
            la[cut:, :split] = a[cut:, :split]
            lb[cut:, split:] = a[cut:, split:]
        Image.fromarray(la, 'RGBA').save(OUT / f'witch_{d}_leg_a.webp', 'WEBP', quality=92)
        Image.fromarray(lb, 'RGBA').save(OUT / f'witch_{d}_leg_b.webp', 'WEBP', quality=92)
        info[d] = {'w': w, 'h': h, 'hip': cut, 'split': split, 'legX': [int(x0), int(x1)]}
        print(d, info[d])
    js = ('// tools/art/make_walk.py 가 만든 파일. 고치지 말고 스크립트를 다시 실행하세요.\n'
          '// 그림 픽셀 단위 (밀도 3). hip: 다리를 자른 높이(엉덩이), split: 왼/오 다리 경계\n'
          f'export const WALK_RIG = {json.dumps(info)};\n')
    (ROOT / 'src' / 'walkRig.js').write_text(js, encoding='utf-8')


if __name__ == '__main__':
    main()
