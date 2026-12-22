"""맵에서 걷는 리오: 앞/옆/뒤와 그 사이 비스듬한 그림을 '몸'과 '다리 두 개'로 나눈다.

원화: art/canva-map/rio_map.png(앞), rio_map_back.png(뒤), rio_map_side.png(옆, 오른쪽을 봄),
      rio_map_front34.png(비스듬한 앞), rio_map_back34.png(비스듬한 뒤)
결과: public/assets/hd/witch_<방향>_{body,leg_a,leg_b}.webp (셋 다 같은 크기, 0,0 에 겹침)
      src/walkRig.js (엉덩이/무릎/발목 높이, 다리 위치 등 숫자)

다리 자르기: 아래에서부터 올라가며 불투명한 폭이 좁은 줄(다리만 있는 줄)을 찾고,
치마 끝 바로 아래를 자른다. 앞/뒤는 두 다리 사이 빈 세로줄로 왼/오를 나눈다.
옆모습은 다리가 하나만 보여서 같은 다리를 뒤쪽 다리로 한 번 더 쓴다(조금 어둡게).
다리는 치마 속 엉덩이에서부터 움직이도록, 스타킹을 위로 이어 그린다 (치마에 가려지는 부분).
움직임은 src/walker.js.
실행: python3 tools/art/make_walk.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'assets' / 'hd'
HEIGHT = 66  # 논리 키 (make_hd.py 의 witch 와 같음)
DENSITY = 4  # 메시로 휘어 그리므로 화면(3배)보다 조금 넉넉하게
SRC = {'down': 'rio_map.png', 'up': 'rio_map_back.png', 'side': 'rio_map_side.png',
       'front34': 'rio_map_front34.png', 'back34': 'rio_map_back34.png'}
# 그림 높이에 대한 비율: 치마 속 엉덩이, 무릎, 발목
HIP, KNEE, ANKLE = 0.70, 0.835, 0.955


def load(name):
    img = Image.open(ROOT / 'art' / 'canva-map' / name).convert('RGBA')
    img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    k = HEIGHT * DENSITY / img.height
    return img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)


def extend_up(leg, cut, top):
    """잘린 자리(cut) 바로 아래 줄들을 top 까지 위로 이어 붙인다."""
    row = leg[cut + 4:cut + 8].astype(float).mean(axis=0)
    leg[top:cut + 4] = row.astype(np.uint8)


def main():
    info = {}
    for d, name in SRC.items():
        img = load(name)
        a = np.asarray(img).copy()
        alpha = a[..., 3] > 40
        h, w = alpha.shape
        if d.endswith('34'):  # 비스듬한 그림은 두 다리가 벌어져 있어 칠해진 칸 수로 잰다
            width = alpha.sum(axis=1)
        else:
            width = np.array([(int(np.ptp(np.nonzero(r)[0])) + 1) if r.any() else 0 for r in alpha])
        # 아래에서 위로: 폭이 이미지 폭의 45% 를 넘는 첫 줄 = 치마 끝
        y = h - 1
        while y > h * 0.5 and width[y] < w * 0.45:
            y -= 1
        cut = y + 5  # 레이스 조각이 다리에 붙지 않게 조금 아래
        legs = np.zeros_like(alpha)
        legs[cut:] = alpha[cut:]
        cols = np.nonzero(legs.any(axis=0))[0]
        x0, x1 = int(cols.min()), int(cols.max())
        body = a.copy()
        body[cut:, :, 3] = 0
        Image.fromarray(body, 'RGBA').save(OUT / f'witch_{d}_body.webp', 'WEBP', quality=92)
        la = np.zeros_like(a)
        lb = np.zeros_like(a)
        if d == 'side':
            la[cut:] = a[cut:]
            lb[cut:] = a[cut:]
            lb[..., :3] = (lb[..., :3] * 0.72).astype(np.uint8)  # 뒤쪽 다리는 어둡게
        else:
            # 두 다리 사이: 다리 영역 가운데쯤에서 불투명 픽셀이 가장 적은 세로줄
            mid = slice(x0 + (x1 - x0) // 4, x1 - (x1 - x0) // 4)
            split = int(mid.start + int(np.argmin(legs[:, mid].sum(axis=0))))
            la[cut:, :split] = a[cut:, :split]
            lb[cut:, split:] = a[cut:, split:]
        leg_x = []
        for key, leg in (('a', la), ('b', lb)):
            stock = np.nonzero(leg[cut + 6, :, 3] > 40)[0]  # 스타킹 가운데 = 다리 축
            leg_x.append(round(float(stock.mean()), 1))
            extend_up(leg, cut, round(h * HIP) - 10)
            Image.fromarray(leg, 'RGBA').save(OUT / f'witch_{d}_leg_{key}.webp', 'WEBP', quality=92)
        info[d] = {'w': w, 'h': h, 'hip': round(h * HIP), 'knee': round(h * KNEE), 'ankle': round(h * ANKLE), 'legX': leg_x, 'axis': round(sum(leg_x) / 2, 1)}
        print(d, 'cut', cut, info[d])
    lines = ',\n'.join(f'  {d}: {json.dumps(v)}' for d, v in info.items())
    js = ('// tools/art/make_walk.py 가 만든 파일. 고치지 말고 스크립트를 다시 실행하세요.\n'
          '// 그림 픽셀 단위. hip/knee/ankle: 관절 높이, legX: 두 다리의 가로 위치, axis: 몸이 도는 축\n'
          f'export const WALK_DENSITY = {DENSITY};\n'
          f'export const WALK_RIG = {{\n{lines},\n}};\n')
    (ROOT / 'src' / 'walkRig.js').write_text(js, encoding='utf-8')


if __name__ == '__main__':
    main()
