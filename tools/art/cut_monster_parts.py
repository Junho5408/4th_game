"""Cuts the Canva monster art (art/monsters-canva) into simple rig parts for
live2d-test/monsters.html.

  slime   -> slime_body.png, slime_drop.png
  wisp    -> wisp_body.png, wisp_sparks.png  (eye highlights restored)
  shroom  -> shroom_stem.png, shroom_cap.png
  turtle  -> turtle_body.png, turtle_head.png

Every part keeps its source image's canvas, so parts of one monster line up at 0,0.
Usage: python3 tools/art/cut_monster_parts.py [src_dir] [out_dir]
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

SRC = sys.argv[1] if len(sys.argv) > 1 else 'art/monsters-canva'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'live2d-test/parts/monsters'


def load(name):
    return np.array(Image.open(os.path.join(SRC, name)).convert('RGBA'))


def save(arr, name):
    Image.fromarray(arr.astype(np.uint8), 'RGBA').save(os.path.join(OUT, name))


def poly(shape, pts):
    m = Image.new('L', (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.array(m) > 0


def component(mask, seed):
    """Pixels of `mask` connected to `seed` (x, y), 4-neighbour flood fill."""
    from collections import deque
    h, w = mask.shape
    out = np.zeros_like(mask)
    x0, y0 = seed
    if not mask[y0, x0]:
        return out
    q = deque([(y0, x0)])
    out[y0, x0] = True
    while q:
        y, x = q.popleft()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not out[ny, nx]:
                out[ny, nx] = True
                q.append((ny, nx))
    return out


def fill_holes(arr, color=(255, 255, 255)):
    """Background removal punched out some white highlights: fill enclosed holes."""
    a = arr[..., 3] > 0
    outside = component(~a, (0, 0))
    holes = ~a & ~outside
    arr[holes, :3] = color
    arr[holes, 3] = 255
    return arr


def split(arr, mask):
    part, rest = arr.copy(), arr.copy()
    part[~mask, 3] = 0
    rest[mask, 3] = 0
    return part, rest


def main():
    os.makedirs(OUT, exist_ok=True)

    slime = fill_holes(load('slime.png'))
    drop = poly(slime.shape[:2], [(255, 0), (420, 0), (420, 172), (380, 186), (337, 192), (292, 186), (255, 172)])
    d, b = split(slime, drop & (slime[..., 3] > 0))
    save(b, 'slime_body.png')
    save(d, 'slime_drop.png')

    wisp = fill_holes(load('wisp.png'))
    body = component(wisp[..., 3] > 0, (300, 700))
    w, s = split(wisp, body)
    save(w, 'wisp_body.png')
    save(s, 'wisp_sparks.png')

    shroom = load('shroom.png')
    h, wd = shroom.shape[:2]
    yy = np.mgrid[0:h, 0:wd][0]
    stem_top = poly((h, wd), [(238, 418), (300, 395), (400, 388), (500, 395), (566, 418), (575, 560), (230, 560)])
    cap = (yy < 560) & ~stem_top & (shroom[..., 3] > 0)
    c, st = split(shroom, cap)
    save(st, 'shroom_stem.png')
    save(c, 'shroom_cap.png')

    turtle = load('turtle.png')
    head = poly(turtle.shape[:2], [(20, 430), (110, 395), (250, 380), (320, 395), (318, 520),
                                   (300, 610), (255, 690), (140, 705), (30, 650)]) & (turtle[..., 3] > 0)
    hd, bd = split(turtle, head)
    bd[head, :3] = (88, 86, 80)   # shadow behind the head, seen only when it moves
    bd[head, 3] = 255
    save(bd, 'turtle_body.png')
    save(hd, 'turtle_head.png')
    print('parts written to', OUT)


if __name__ == '__main__':
    main()
