"""Tiny pixel-art helpers used by make_art.py.

Everything works on RGBA uint8 numpy arrays at native resolution
(1 texel = 1 screen pixel in the game). Light comes from the top-left.
"""
import numpy as np
from PIL import Image, ImageDraw

LIGHT = np.array([-0.55, -0.65, 0.55])
LIGHT = LIGHT / np.linalg.norm(LIGHT)

BAYER4 = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16 - 0.5


def hexc(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def ramp(*hexes):
    return [hexc(h) for h in hexes]


def canvas(w, h):
    return np.zeros((h, w, 4), np.uint8)


def put(img, x, y, c):
    h, w = img.shape[:2]
    if 0 <= x < w and 0 <= y < h:
        img[y, x] = c


def mask_ellipse(w, h, cx, cy, rx, ry):
    yy, xx = np.mgrid[0:h, 0:w]
    return ((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1.0


def mask_poly(w, h, pts):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.array(m) > 0


def mask_rect(w, h, x0, y0, x1, y1):
    m = np.zeros((h, w), bool)
    m[max(0, y0):y1, max(0, x0):x1] = True
    return m


def fill(img, mask, c):
    img[mask] = c


def shade_sphere(img, mask, cx, cy, rx, ry, rmp, bias=0.0, dither=0.6, light=LIGHT):
    """Fill mask with a ramp, lit like a sphere centred at (cx, cy)."""
    h, w = mask.shape
    yy, xx = np.mgrid[0:h, 0:w]
    nx = (xx + 0.5 - cx) / rx
    ny = (yy + 0.5 - cy) / ry
    nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1))
    n = np.stack([nx, ny, nz], -1)
    n = n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)
    lum = n @ light
    t = np.clip(lum * 0.55 + 0.45 + bias, 0, 0.999)
    d = BAYER4[yy % 4, xx % 4] * dither
    idx = np.clip((t * len(rmp) + d).astype(int), 0, len(rmp) - 1)
    for i, c in enumerate(rmp):
        img[mask & (idx == i)] = c


def tile_noise(w, h, cells, seed):
    """Smooth value noise that wraps around (for seamless tiles)."""
    rng = np.random.default_rng(seed)
    g = rng.random((cells, cells))
    yy, xx = np.mgrid[0:h, 0:w]
    fx = xx / w * cells
    fy = yy / h * cells
    x0 = fx.astype(int) % cells
    y0 = fy.astype(int) % cells
    x1 = (x0 + 1) % cells
    y1 = (y0 + 1) % cells
    sx = fx - np.floor(fx)
    sy = fy - np.floor(fy)
    sx = sx * sx * (3 - 2 * sx)
    sy = sy * sy * (3 - 2 * sy)
    a = g[y0, x0] * (1 - sx) + g[y0, x1] * sx
    b = g[y1, x0] * (1 - sx) + g[y1, x1] * sx
    return a * (1 - sy) + b * sy


def darken(c, k):
    return (int(c[0] * k), int(c[1] * k), int(c[2] * k), 255)


def outline(img, k=0.32, color=None):
    """Sel-out outline: each empty pixel next to a filled one gets a dark
    version of that neighbour's colour (or a fixed colour)."""
    a = img[..., 3] > 0
    out = img.copy()
    h, w = a.shape
    for y in range(h):
        for x in range(w):
            if a[y, x]:
                continue
            best = None
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                X, Y = x + dx, y + dy
                if 0 <= X < w and 0 <= Y < h and a[Y, X]:
                    c = img[Y, X]
                    if best is None or int(c[:3].sum()) < int(best[:3].sum()):
                        best = c
            if best is not None:
                out[y, x] = color if color is not None else darken(best, k)
    return out


def paste(dst, src, x, y):
    """Alpha-over paste of src onto dst at (x, y), clipped."""
    h, w = src.shape[:2]
    H, W = dst.shape[:2]
    for yy in range(h):
        Y = y + yy
        if not 0 <= Y < H:
            continue
        for xx in range(w):
            X = x + xx
            a = int(src[yy, xx, 3])
            if not (0 <= X < W) or a == 0:
                continue
            if a == 255 or dst[Y, X, 3] == 0:
                dst[Y, X] = src[yy, xx]
            else:
                k = a / 255
                rgb = src[yy, xx, :3] * k + dst[Y, X, :3] * (1 - k)
                dst[Y, X, :3] = rgb.astype(np.uint8)
                dst[Y, X, 3] = max(a, int(dst[Y, X, 3]))


def from_ascii(rows, pal):
    w = max(len(r) for r in rows)
    img = canvas(w, len(rows))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in pal:
                img[y, x] = pal[ch]
    return img


def save(img, path):
    Image.fromarray(img, 'RGBA').save(path)
