"""Draws all of the game's original pixel art and writes PNGs.

Usage:  python3 tools/art/make_art.py [out_dir] [--preview preview.png]
Default out_dir: public/assets/art
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pix import (BAYER4, canvas, darken, fill, from_ascii, hexc, mask_ellipse, mask_poly,  # noqa: E402
                 mask_rect, outline, paste, put, ramp, save, shade_sphere, tile_noise)

RNG = np.random.default_rng(7)

# ---------------------------------------------------------------- palettes
LEAF = ramp('1d3b2e', '275237', '356b3c', '4f8a43', '74a94d', 'a5c95e')
LEAF_DARK = ramp('112428', '173434', '1f4640', '2b5c4c', '3f765a', '5e9466')
BARK = ramp('2e1f1a', '4a3024', '6b4630', '8a5f3d')
GRASS = ramp('467a3d', '4d8442', '548c46', '5b944a')
MOSSG = ramp('20403a', '24473d', '284e41', '2d5545')
DIRT = ramp('7a5a3c', '8a6745', '9b774f', 'ad895c')
STONE = ramp('3a3f3d', '525a55', '6c7670', '8a948c', 'a9b2a8')
MOSS = ramp('2f5a2e', '467a38', '64a046', '8fc45a')
WOOD = ramp('3d2619', '5a3a24', '7a5232', '9a6c42')
THATCH = ramp('3c4a2a', '506134', '687b3e', '86984c', 'a4b25e')
GLOW = ramp('c9792e', 'f0a842', 'ffd56b', 'fff2b0')
RED = ramp('5c1f24', '8a2b2b', 'b8413a', 'de6a4e', 'f09a6a')
CREAM = ramp('a8957a', 'cdbd9c', 'eadcbc', 'fbf3dc')
BLUE = ramp('1f3c6e', '2f5f9e', '4c8bd0', '8cc4f0')
GLASS = ramp('6f8c96', 'a6c3c8', 'dff0ee')
FLAME = ramp('b4532a', 'e08a35', 'f7c04e', 'ffe98a', 'fffbe0')


# ---------------------------------------------------------------- witch (Rio)
WITCH_PAL = {
    'H': hexc('2a1f45'), 'h': hexc('3f2d66'), 'j': hexc('5b4392'),
    'g': hexc('4f8a43'), 'G': hexc('8fc45a'), 'L': hexc('ffd56b'),
    'r': hexc('5a2e1c'), 'R': hexc('8a4a2a'), 'q': hexc('b06a3a'),
    's': hexc('f6d8bd'), 'S': hexc('dcae92'), 'p': hexc('ec9c8c'),
    'e': hexc('2a1d40'), 'w': hexc('ffffff'), 'm': hexc('b85a52'),
    'k': hexc('4f9a7a'), 'C': hexc('2f6b5a'), 'c': hexc('22483f'),
    'd': hexc('eadcbc'), 'D': hexc('cdbd9c'), 'b': hexc('3d2619'),
    'l': hexc('7a5232'), 'y': hexc('f0a842'),
}

WITCH_HEAD = [
    '                   jH',
    '                  jhH',
    '                 jhhH',
    '                jjhH',
    '               jjhhH',
    '              jjhhhH',
    '             jjhhhhH',
    '             jhhhhhhH',
    '            jjhhhhhhH',
    '           jjhhhhhhhHH',
    '          gGGgggggLggg',
    '          hjjhhhhhhhhH',
    '    jjjjjjjhhhhhhhhhhhhhhhhH',
    '  HjjhhhhhhhhhhhhhhhhhhhhhhhHH',
    '      rrrrrrrrrrrrrrrrrrrr',
    '      rRRRSSSSSSSSSSSSRRRr',
    '      rRRqssssssssssssqRRr',
    '      rRRqsswesssswessqRRr',
    '      rRRqsseesssseessqRRr',
    '      rRRRspsssmmssspsRRRr',
    '      rRRRRRSssssssSRRRRRr',
    '      rRRRRqkkSSSSkkqRRRRr',
]


def witch():
    img = canvas(32, 48)
    paste(img, from_ascii(WITCH_HEAD, WITCH_PAL), 0, 0)
    P = WITCH_PAL
    for y in range(22, 44):
        t = (y - 22) / 21
        half = 7.5 + t * 3.5
        L = int(round(15.5 - half))
        R = int(round(15.5 + half)) - 1
        for x in range(L, R + 1):
            rel = (x - L) / max(1, R - L)
            img[y, x] = P['k'] if rel < 0.2 else P['c'] if rel > 0.75 else P['C']
        if y < 42:
            for x in (14, 15, 16, 17):
                img[y, x] = P['D'] if x == 17 else P['d']
            if y >= 24:
                img[y, 13] = P['c']
                img[y, 18] = P['c']
        else:
            for x in range(L, R + 1):
                img[y, x] = P['c'] if y == 43 else P['C']
    for x in range(14, 18):
        img[31, x] = P['b']
    img[31, 15] = img[31, 16] = P['L']
    img[23, 15] = img[23, 16] = P['L']
    # hair over the shoulders
    for y in range(22, 27):
        img[y, 7] = P['R']
        img[y, 8] = P['r'] if y > 23 else P['R']
        img[y, 23] = P['r'] if y > 23 else P['R']
        img[y, 24] = P['R']
    # left hand
    for y in range(25, 34):
        img[y, 6] = P['k']
    img[34, 6] = P['s']
    img[35, 6] = P['S']
    # right arm holding the lantern
    for y in range(27, 31):
        img[y, 26] = P['c']
    img[31, 26] = P['s']
    img[31, 27] = P['S']
    img[32, 27] = P['l']
    for x in range(25, 30):
        img[33, x] = P['l']
        img[39, x] = P['l']
    for y in range(34, 39):
        img[y, 25] = P['l']
        img[y, 29] = P['l']
        img[y, 26] = P['y']
        img[y, 28] = P['y']
        img[y, 27] = P['L']
    img[40, 27] = P['l']
    # boots
    for y in (44, 45):
        for x in (11, 12, 13, 18, 19, 20):
            img[y, x] = P['b']
    img = outline(img, 0.3)
    return img


# ---------------------------------------------------------------- trees
def leafy_tree(leaf, bark, w=64, h=80, seed=1, berries=None):
    rng = np.random.default_rng(seed)
    img = canvas(w, h)
    # trunk with a little root flare
    trunk = mask_poly(w, h, [(27, 50), (36, 50), (37, 72), (40, 76), (23, 76), (26, 72)])
    xs = np.arange(w)[None, :].repeat(h, 0)
    for i, c in enumerate(bark):
        band = trunk & (xs >= 26 + (3 - i) * 3) if i < 3 else trunk & (xs < 30)
        img[band] = c
    img[trunk & (xs >= 34)] = bark[0]
    # canopy: bumpy clusters, back to front
    blobs = [(24, 22, 13, 12), (41, 20, 13, 12), (32, 14, 12, 10), (15, 36, 12, 11),
             (49, 36, 12, 11), (32, 32, 18, 16), (24, 46, 11, 8), (41, 46, 11, 8)]
    for cx, cy, rx, ry in blobs:
        m = mask_ellipse(w, h, cx, cy, rx, ry)
        shade_sphere(img, m, cx - 1, cy - 2, rx + 3, ry + 3, leaf, bias=-0.05)
    # leaf speckles: a few light pixels on the lit side, dark pixels on the shaded side
    a = img[..., 3] > 0
    for _ in range(70):
        x, y = rng.integers(4, w - 4), rng.integers(2, 52)
        if a[y, x] and trunk[y, x] == False:  # noqa: E712
            c = img[y, x]
            lum = int(c[:3].sum())
            if lum > 330:
                img[y, x] = leaf[-1]
            elif lum < 230:
                img[y, x] = leaf[0]
    if berries:
        for _ in range(6):
            x, y = rng.integers(10, w - 10), rng.integers(10, 48)
            if a[y, x]:
                img[y, x] = berries
    img = outline(img, 0.35)
    return img


def fir_tree(w=64, h=80, seed=2):
    rng = np.random.default_rng(seed)
    img = canvas(w, h)
    trunk = mask_rect(w, h, 29, 62, 35, 77)
    img[trunk] = BARK[1]
    img[mask_rect(w, h, 29, 62, 31, 77)] = BARK[2]
    tiers = [(6, 30, 24), (20, 46, 27), (36, 66, 30)]
    for top, bottom, half in tiers:
        pts = [(32, top), (32 + half, bottom), (32 - half, bottom)]
        m = mask_poly(w, h, pts)
        yy, xx = np.mgrid[0:h, 0:w]
        # light on the left, darker at the bottom of each tier
        t = 0.75 - (xx - 32) / (2.2 * half) - (yy - top) / (bottom - top) * 0.35
        d = BAYER4[yy % 4, xx % 4] * 0.7
        idx = np.clip((t * len(LEAF_DARK) + d).astype(int), 0, len(LEAF_DARK) - 1)
        for i, c in enumerate(LEAF_DARK):
            img[m & (idx == i)] = c
        # jagged lower edge of the tier
        for x in range(32 - half + 2, 32 + half - 1, 4):
            put(img, x, bottom, LEAF_DARK[1])
            put(img, x + 1, bottom, LEAF_DARK[1])
    # hanging moss strands
    for _ in range(9):
        x = int(rng.integers(12, 52))
        col = np.where(img[:, x, 3] > 0)[0]
        if len(col) == 0:
            continue
        y0 = col.max() - int(rng.integers(0, 10))
        for k in range(int(rng.integers(3, 7))):
            put(img, x, y0 + k, MOSS[2] if k < 2 else MOSS[1])
    img = outline(img, 0.4)
    # a tiny glowing lantern-moss bulb
    for _ in range(3):
        x, y = int(rng.integers(14, 50)), int(rng.integers(26, 64))
        if img[y, x, 3] > 0:
            img[y, x] = hexc('c8f59a')
    return img


# ---------------------------------------------------------------- ground tiles
def ground_tile(rmp, seed, tufts, tuft_hi, tuft_lo, extras=()):
    rng = np.random.default_rng(seed)
    w = h = 32
    n = tile_noise(w, h, 4, seed) * 0.65 + tile_noise(w, h, 8, seed + 1) * 0.35
    yy, xx = np.mgrid[0:h, 0:w]
    d = BAYER4[yy % 4, xx % 4] * 0.6
    idx = np.clip(((n - 0.15) / 0.7 * len(rmp) + d).astype(int), 0, len(rmp) - 1)
    img = canvas(w, h)
    for i, c in enumerate(rmp):
        img[idx == i] = c
    for _ in range(tufts):
        x, y = int(rng.integers(0, w)), int(rng.integers(0, h))
        img[y % h, x % w] = tuft_hi
        img[(y + 1) % h, x % w] = tuft_lo
        img[(y + 1) % h, (x + 1) % w] = tuft_hi if rng.random() < 0.5 else tuft_lo
    for color, count in extras:
        for _ in range(count):
            x, y = int(rng.integers(0, w)), int(rng.integers(0, h))
            img[y, x] = color
    return img


def grass():
    return ground_tile(GRASS, 11, 16, hexc('77ad55'), hexc('3a6334'),
                       extras=[(hexc('f2e7a8'), 1)])


def mossground():
    return ground_tile(MOSSG, 21, 14, hexc('3f7258'), hexc('172f2a'),
                       extras=[(hexc('8fd27a'), 2)])


def path():
    img = ground_tile(DIRT, 31, 0, None, None)
    rng = np.random.default_rng(31)
    for _ in range(7):
        x, y = int(rng.integers(0, 31)), int(rng.integers(0, 31))
        img[y, x] = STONE[3]
        img[y, x + 1] = STONE[2]
        img[y + 1, x] = STONE[1]
        img[y + 1, x + 1] = STONE[1]
    return img


# ---------------------------------------------------------------- hut
def hut():
    w, h = 128, 112
    img = canvas(w, h)
    # chimney behind the roof
    img[mask_rect(w, h, 88, 12, 100, 40)] = STONE[2]
    img[mask_rect(w, h, 88, 12, 91, 40)] = STONE[3]
    img[mask_rect(w, h, 97, 12, 100, 40)] = STONE[1]
    img[mask_rect(w, h, 86, 10, 102, 14)] = STONE[3]
    # log walls
    for row, y in enumerate(range(58, 104, 6)):
        for k, c in enumerate((WOOD[3], WOOD[2], WOOD[2], WOOD[2], WOOD[1], WOOD[0])):
            img[y + k, 16:112] = c
        # log ends
        for cx in (16, 111):
            m = mask_ellipse(w, h, cx + 0.5, y + 3, 3.2, 3)
            img[m] = WOOD[3] if cx == 16 else WOOD[1]
            put(img, cx, y + 3, WOOD[0])
        # wood grain flecks
        for _ in range(5):
            x = int(RNG.integers(20, 108))
            img[y + 2, x:x + 3] = WOOD[1]
    # stone footing
    for x in range(14, 114, 8):
        m = mask_ellipse(w, h, x + 4, 106, 4.5, 3.5)
        shade_sphere(img, m, x + 4, 106, 4.5, 3.5, STONE[1:], dither=0.3)
    # roof shadow on the wall
    img[58:62, 16:112] = darken(WOOD[0], 0.8)
    # mossy thatch roof
    roof = mask_poly(w, h, [(2, 64), (20, 40), (64, 4), (108, 40), (126, 64), (118, 66), (10, 66)])
    shade_sphere(img, roof, 52, 46, 80, 50, THATCH, bias=0.05, dither=0.8)
    yy, xx = np.mgrid[0:h, 0:w]
    stripes = roof & (((yy + (xx // 6) % 2) % 5) == 0)
    img[stripes] = THATCH[1]
    # drooping thatch fringe
    for x in range(4, 124, 3):
        L = 66 + int(RNG.integers(0, 3))
        for y in range(64, L + 1):
            img[y, x] = THATCH[1]
            img[y, x + 1] = THATCH[2]
    # moss patches and a few flowers on the roof
    n = tile_noise(w, h, 10, 5)
    moss = roof & (n > 0.62) & (yy < 60)
    img[moss] = MOSS[2]
    img[moss & (n > 0.72)] = MOSS[3]
    for x, y in ((40, 30), (70, 22), (90, 46), (30, 52)):
        put(img, x, y, hexc('f6d1e8'))
        put(img, x + 1, y, hexc('f9e7f2'))
    # door
    door = mask_rect(w, h, 55, 78, 73, 104) | mask_ellipse(w, h, 64, 79, 9, 6)
    img[door] = WOOD[1]
    for x in (58, 63, 68):
        img[door & (xx == x)] = WOOD[0]
    img[door & (xx < 57)] = WOOD[2]
    put(img, 70, 92, GLOW[2])
    put(img, 70, 93, GLOW[0])
    # round windows with warm light
    for cx in (34, 94):
        frame = mask_ellipse(w, h, cx, 80, 9, 9)
        img[frame] = WOOD[0]
        pane = mask_ellipse(w, h, cx, 80, 7, 7)
        shade_sphere(img, pane, cx + 2, 82, 8, 8, GLOW, bias=0.1, dither=0.5)
        img[pane & (xx == cx)] = WOOD[1]
        img[pane & (yy == 80)] = WOOD[1]
        img[mask_rect(w, h, cx - 9, 89, cx + 10, 91)] = WOOD[3]
    # hanging lantern by the door
    put(img, 79, 74, BARK[0])
    put(img, 79, 75, BARK[0])
    lant = mask_rect(w, h, 77, 76, 82, 82)
    img[lant] = GLOW[2]
    img[mask_rect(w, h, 78, 77, 81, 81)] = GLOW[3]
    img[mask_rect(w, h, 77, 76, 82, 77)] = BARK[0]
    img = outline(img, 0.35)
    return img


# ---------------------------------------------------------------- monsters
def slime():
    w, h = 34, 28
    img = canvas(w, h)
    mint = ramp('2e7f78', '47a597', '6fcbb4', 'a6e8d2', 'e2fff4')
    yy = np.mgrid[0:h, 0:w][0]
    body = mask_ellipse(w, h, 17, 19, 15, 13) & (yy < 26)
    shade_sphere(img, body, 14, 15, 16, 14, mint, dither=0.7)
    img[body & (yy == 25)] = mint[0]
    # shine and a dew drop on top
    for x, y in ((9, 12), (10, 11), (11, 11), (9, 13)):
        put(img, x, y, mint[4])
    drop = mask_ellipse(w, h, 21, 6, 2.5, 3) | mask_poly(w, h, [(19, 6), (21, 1), (23, 6)])
    shade_sphere(img, drop, 20, 5, 3, 4, BLUE[1:])
    # face
    ink = hexc('1d4a45')
    for x, y in ((12, 17), (12, 18), (21, 17), (21, 18)):
        img[y, x] = ink
    for x in (15, 16, 17, 18):
        put(img, x, 21 if x in (15, 18) else 22, ink)
    put(img, 10, 20, hexc('f2a6a0'))
    put(img, 23, 20, hexc('f2a6a0'))
    return outline(img, 0.4)


def wisp():
    w, h = 32, 34
    img = canvas(w, h)
    body = mask_ellipse(w, h, 16, 21, 10, 10) | mask_poly(w, h, [(7, 18), (13, 6), (16, 11), (20, 1), (25, 18)])
    shade_sphere(img, body, 14, 18, 13, 15, FLAME, bias=0.05, dither=0.7)
    core = mask_ellipse(w, h, 16, 23, 5, 5)
    img[core] = FLAME[4]
    # face
    for x, y in ((12, 20), (12, 21), (19, 20), (19, 21)):
        img[y, x] = hexc('5c2a1a')
    put(img, 15, 25, hexc('5c2a1a'))
    put(img, 16, 25, hexc('5c2a1a'))
    img = outline(img, 0.45)
    # floating sparks (no outline)
    for x, y in ((3, 10), (28, 6), (27, 26)):
        put(img, x, y, FLAME[3])
    return img


def shroom():
    w, h = 36, 38
    img = canvas(w, h)
    stem = mask_ellipse(w, h, 18, 26, 8, 9)
    shade_sphere(img, stem, 15, 24, 10, 11, CREAM)
    cap = mask_ellipse(w, h, 18, 16, 16, 12) & (np.mgrid[0:h, 0:w][0] < 21)
    shade_sphere(img, cap, 14, 12, 17, 14, RED, dither=0.6)
    img[mask_rect(w, h, 3, 19, 33, 21) & cap] = RED[0]
    for cx, cy, r in ((10, 11, 2.2), (19, 7, 2.6), (27, 13, 2.2), (17, 15, 1.6)):
        img[mask_ellipse(w, h, cx, cy, r, r) & cap] = CREAM[3]
    # grumpy face
    ink = hexc('3a2420')
    for x, y in ((13, 24), (14, 25), (22, 24), (21, 25)):
        img[y, x] = ink
    for x in (14, 21):
        img[26, x] = ink
        img[27, x] = ink
    for x in range(16, 20):
        img[30, x] = ink
    # feet
    img[mask_rect(w, h, 11, 34, 16, 37)] = CREAM[0]
    img[mask_rect(w, h, 20, 34, 25, 37)] = CREAM[0]
    img = outline(img, 0.35)
    return img


def turtle():
    w, h = 84, 60
    img = canvas(w, h)
    yy, xx = np.mgrid[0:h, 0:w]
    skin = ramp('3e4a3a', '56664d', '6f8462', '8aa077')
    # legs
    for lx, ly in ((9, 44), (22, 48), (52, 48), (64, 44)):
        m = mask_ellipse(w, h, lx, ly, 6, 7)
        shade_sphere(img, m, lx - 2, ly - 2, 7, 8, skin)
        for k in (-3, 0, 3):
            put(img, lx + k, ly + 6, skin[0])
    # head
    neck = mask_ellipse(w, h, 66, 36, 8, 6)
    shade_sphere(img, neck, 64, 33, 9, 7, skin)
    head = mask_ellipse(w, h, 73, 30, 10, 9)
    shade_sphere(img, head, 70, 26, 11, 10, skin)
    img[mask_rect(w, h, 75, 25, 79, 29)] = hexc('ffd56b')
    put(img, 77, 26, hexc('3a2420'))
    put(img, 77, 27, hexc('3a2420'))
    for x in range(73, 82):
        put(img, x, 34, skin[0])
    for x in (72, 74):
        put(img, x, 22, skin[0])
    # shell
    shell = mask_ellipse(w, h, 38, 34, 32, 26) & (yy < 42)
    shade_sphere(img, shell, 34, 28, 34, 28, STONE, dither=0.6)
    # plate cracks
    cracks = shell & ((((xx + (yy // 11) * 9) % 18) == 0) | ((yy % 11) == 0))
    img[cracks] = STONE[1]
    # moss on top
    n = tile_noise(w, h, 9, 3)
    moss = shell & (n > 0.5) & (yy < 30)
    shade_sphere(img, moss, 34, 18, 30, 16, MOSS)
    # rim
    rim = shell & (yy >= 38)
    img[rim] = STONE[1]
    img[rim & (yy == 38)] = STONE[3]
    # little sprout
    for x, y, c in ((36, 7, MOSS[3]), (35, 6, MOSS[3]), (37, 6, MOSS[2]), (36, 8, MOSS[1])):
        put(img, x, y, c)
    img = outline(img, 0.35)
    return img


# ---------------------------------------------------------------- items (24x24)
def item_herb():
    img = canvas(24, 24)
    for cx, cy, rx, ry in ((8, 11, 4, 7), (16, 10, 4, 7), (12, 7, 4, 6)):
        m = mask_ellipse(24, 24, cx, cy, rx, ry)
        shade_sphere(img, m, cx - 1, cy - 2, rx + 2, ry + 2, LEAF[2:])
    for y in range(12, 22):
        put(img, 12, y, LEAF[1])
    return outline(img, 0.4)


def item_water():
    img = canvas(24, 24)
    body = mask_ellipse(24, 24, 12, 15, 7, 7)
    shade_sphere(img, body, 11, 13, 8, 8, GLASS)
    water = body & (np.mgrid[0:24, 0:24][0] >= 14)
    shade_sphere(img, water, 10, 14, 8, 8, BLUE)
    img[mask_rect(24, 24, 10, 4, 14, 9)] = GLASS[1]
    img[mask_rect(24, 24, 10, 3, 14, 5)] = WOOD[2]
    put(img, 9, 12, GLASS[2])
    put(img, 9, 13, GLASS[2])
    return outline(img, 0.4)


def item_twig():
    img = canvas(24, 24)
    for i in range(16):
        x, y = 4 + i, 19 - i
        put(img, x, y, BARK[2])
        put(img, x, y + 1, BARK[1])
    for i in range(5):
        put(img, 12 - i, 12 - i, BARK[2])
    m = mask_ellipse(24, 24, 18, 9, 3, 2)
    shade_sphere(img, m, 17, 8, 4, 3, LEAF[2:])
    return outline(img, 0.4)


def item_moss():
    img = canvas(24, 24)
    for cx, cy, r in ((8, 15, 6), (15, 14, 6), (12, 11, 6)):
        m = mask_ellipse(24, 24, cx, cy, r, r * 0.8)
        shade_sphere(img, m, cx - 1, cy - 2, r + 2, r + 1, MOSS)
    for x, y in ((9, 9), (14, 8), (17, 12), (7, 13)):
        put(img, x, y, hexc('c8f59a'))
    return outline(img, 0.4)


def item_mushroom():
    img = canvas(24, 24)
    stem = mask_rect(24, 24, 10, 12, 15, 21)
    shade_sphere(img, stem, 11, 15, 5, 8, CREAM)
    cap = mask_ellipse(24, 24, 12, 11, 8, 6) & (np.mgrid[0:24, 0:24][0] < 13)
    shade_sphere(img, cap, 10, 8, 9, 7, RED)
    put(img, 9, 8, CREAM[3])
    put(img, 14, 7, CREAM[3])
    put(img, 16, 10, CREAM[3])
    return outline(img, 0.4)


def item_dust():
    img = canvas(24, 24)
    halo = mask_ellipse(24, 24, 12, 12, 10, 10)
    img[halo] = (255, 226, 122, 60)
    img[mask_ellipse(24, 24, 12, 12, 6, 6)] = (255, 236, 150, 110)
    for i in range(-5, 6):
        put(img, 12 + i, 12, GLOW[2] if abs(i) > 2 else GLOW[3])
        put(img, 12, 12 + i, GLOW[2] if abs(i) > 2 else GLOW[3])
    for d in (-2, 2):
        put(img, 12 + d, 12 + d, GLOW[2])
        put(img, 12 + d, 12 - d, GLOW[2])
    for x, y in ((4, 5), (19, 6), (18, 19)):
        put(img, x, y, GLOW[3])
    return img


def gate():
    w = h = 64
    img = canvas(w, h)
    for i in range(8):
        ang = i / 8 * 2 * np.pi
        cx, cy = 32 + 24 * np.cos(ang), 34 + 16 * np.sin(ang)
        m = mask_ellipse(w, h, cx, cy - 2, 4, 5)
        shade_sphere(img, m, cx - 1, cy - 3, 5, 6, STONE[1:])
        put(img, int(cx), int(cy - 4), MOSS[2])
    img = outline(img, 0.4)
    ring = mask_ellipse(w, h, 32, 34, 18, 11) & ~mask_ellipse(w, h, 32, 34, 15, 8)
    img[ring & (img[..., 3] == 0)] = (159, 227, 160, 150)
    img[mask_ellipse(w, h, 32, 34, 15, 8) & (img[..., 3] == 0)] = (159, 227, 160, 50)
    return img


# ---------------------------------------------------------------- UI (nine-slice pieces and icons)
UI_INK = hexc('120e0c')
BRASS = ramp('6b4f2a', '9a7740', 'c9a96b', 'f0d79a')


def ui_frame(size, fill_top, fill, fill_bottom, border, hi, lo, ornament=True):
    """A bordered box meant for nine-slice scaling (corners = 8px)."""
    w = h = size
    img = canvas(w, h)
    img[:, :] = UI_INK
    img[1:h - 1, 1:w - 1] = border
    img[1, 2:w - 2] = hi
    img[2:h - 2, 1] = hi
    img[h - 2, 2:w - 2] = lo
    img[2:h - 2, w - 2] = lo
    img[3:h - 3, 3:w - 3] = UI_INK
    img[4:h - 4, 4:w - 4] = fill
    img[4, 4:w - 4] = fill_top
    img[h - 5, 4:w - 4] = fill_bottom
    # round the outer corners
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        img[y, x] = (0, 0, 0, 0)
    if ornament:
        for cx, cy in ((2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3)):
            img[cy, cx] = BRASS[3]
    return img


def ui_panel():
    return ui_frame(24, hexc('2b2420'), hexc('1f1a17'), hexc('17130f'),
                    BRASS[2], BRASS[3], BRASS[0])


def ui_button():
    return ui_frame(24, hexc('6a4c36'), hexc('4a3527'), hexc('3a291e'),
                    hexc('7a5a3c'), hexc('a07a52'), hexc('4a3527'), ornament=False)


def ui_button_hover():
    return ui_frame(24, hexc('8a6646'), hexc('634733'), hexc('4e3828'),
                    BRASS[2], BRASS[3], BRASS[0], ornament=False)


def ui_button_disabled():
    return ui_frame(24, hexc('34302c'), hexc('2a2623'), hexc('221f1c'),
                    hexc('4a443e'), hexc('5a534b'), hexc('38332e'), ornament=False)


def icon(draw):
    img = canvas(16, 16)
    draw(img)
    return outline(img, 0.3, color=UI_INK)


def icon_day(img):  # sun
    m = mask_ellipse(16, 16, 8, 8, 4, 4)
    shade_sphere(img, m, 7, 7, 5, 5, GLOW)
    for x, y in ((8, 1), (8, 14), (1, 8), (14, 8), (3, 3), (12, 3), (3, 12), (12, 12)):
        put(img, x - (1 if x > 8 else 0), y - (1 if y > 8 else 0), GLOW[1])


def icon_ap(img):  # little lantern
    img[mask_rect(16, 16, 5, 2, 11, 3)] = BRASS[1]
    img[mask_rect(16, 16, 4, 3, 12, 13)] = BRASS[1]
    img[mask_rect(16, 16, 5, 4, 11, 12)] = GLOW[2]
    img[mask_rect(16, 16, 7, 6, 9, 11)] = GLOW[3]
    img[mask_rect(16, 16, 4, 13, 12, 14)] = BRASS[0]
    put(img, 7, 1, BRASS[0])
    put(img, 8, 1, BRASS[0])


def icon_hp(img):  # heart
    m = mask_ellipse(16, 16, 5.5, 6, 3.5, 3.5) | mask_ellipse(16, 16, 10.5, 6, 3.5, 3.5) | \
        mask_poly(16, 16, [(2, 7), (14, 7), (8, 14)])
    shade_sphere(img, m, 6, 5, 7, 7, RED[1:])
    put(img, 4, 5, CREAM[3])


def icon_mp(img):  # magic drop
    m = mask_ellipse(16, 16, 8, 10, 4.5, 4.5) | mask_poly(16, 16, [(4, 9), (8, 1), (12, 9)])
    shade_sphere(img, m, 7, 8, 6, 6, BLUE)
    put(img, 6, 8, CREAM[3])


ART = {
    'witch': witch, 'tree': lambda: leafy_tree(LEAF, BARK, seed=1, berries=hexc('f2d0e4')),
    'darktree': fir_tree, 'grass': grass, 'mossground': mossground, 'path': path,
    'hut': hut, 'enemy_slime': slime, 'enemy_wisp': wisp, 'enemy_shroom': shroom, 'turtle': turtle,
    'herb': item_herb, 'water': item_water, 'twig': item_twig, 'moss': item_moss,
    'mushroom': item_mushroom, 'dust': item_dust, 'gate': gate,
    'ui_panel': ui_panel, 'ui_button': ui_button, 'ui_button_hover': ui_button_hover,
    'ui_button_disabled': ui_button_disabled,
    'icon_day': lambda: icon(icon_day), 'icon_ap': lambda: icon(icon_ap),
    'icon_hp': lambda: icon(icon_hp), 'icon_mp': lambda: icon(icon_mp),
}


def preview(images, path):
    """A small mock-up scene + a line-up, scaled x3, for reviewing the style."""
    from PIL import Image
    W, H = 400, 230
    scene = canvas(W, H)
    for y in range(0, H, 32):
        for x in range(0, W, 32):
            paste(scene, images['grass'], x, y)
    for y in range(0, H, 32):
        for x in range(260, W, 32):
            paste(scene, images['mossground'], x, y)
    for x in range(0, 260, 32):
        paste(scene, images['path'], x, 150)
    for y in range(110, 150, 32):
        paste(scene, images['path'], 96, y)
    paste(scene, images['hut'], 48, 6)
    paste(scene, images['tree'], 196, 20)
    paste(scene, images['tree'], 0, 120)
    paste(scene, images['darktree'], 282, -10)
    paste(scene, images['darktree'], 336, 60)
    paste(scene, images['darktree'], 270, 130)
    paste(scene, images['witch'], 120, 120)
    paste(scene, images['enemy_wisp'], 222, 160)
    paste(scene, images['enemy_shroom'], 330, 170)
    paste(scene, images['enemy_slime'], 150, 100)
    paste(scene, images['turtle'], 160, 170)
    paste(scene, images['gate'], 2, 160)
    items = ['herb', 'water', 'twig', 'moss', 'mushroom', 'dust']
    for i, k in enumerate(items):
        paste(scene, images[k], 214 + (i % 3) * 18, 96 + (i // 3) * 22)
    big = Image.fromarray(scene, 'RGBA').resize((W * 3, H * 3), Image.NEAREST)
    bg = Image.new('RGBA', big.size, (20, 17, 15, 255))
    bg.alpha_composite(big)
    bg.convert('RGB').save(path)


def main():
    args = sys.argv[1:]
    prev = None
    if '--preview' in args:
        i = args.index('--preview')
        prev = args[i + 1]
        del args[i:i + 2]
    out = args[0] if args else os.path.join('public', 'assets', 'art')
    os.makedirs(out, exist_ok=True)
    images = {k: f() for k, f in ART.items()}
    for k, img in images.items():
        save(img, os.path.join(out, f'{k}.png'))
    if prev:
        preview(images, prev)
    print('wrote', len(images), 'images to', out)


if __name__ == '__main__':
    main()
