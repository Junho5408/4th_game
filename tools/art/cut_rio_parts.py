"""Cuts the Canva-generated Rio art (art/rio-canva) into the rig parts
used by live2d-test/index.html (the hat is split in two).

  back_hair.png  <- hair_back.png (as is)
  body.png       <- body.png with the viewer-right arm removed
  arm.png        <- that arm (sleeve + hand), same canvas as body.png
  cape_front.png <- the cape over that shoulder, drawn again over the arm, same canvas as body.png
  head.png       <- face_open.png without hair; forehead and irises filled
  front_hair.png <- the hair of face_open.png, same canvas as head.png
  pupil.png      <- both irises of face_open.png, same canvas as head.png
  eyelid.png     <- closed eyes taken from face_closed.png, same canvas as head.png
  hat_front.png  <- hat.png without its dark inside (crown, band, brim top, rim)
  hat_back.png   <- the dark inside of the hat, drawn behind the head
  lantern.png    <- as is

Usage: python3 tools/art/cut_rio_parts.py [src_dir] [out_dir]
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = sys.argv[1] if len(sys.argv) > 1 else 'art/rio-canva'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'live2d-test/parts'

# measured on face_open.png (824x1042) / face_closed.png (831x1019)
EYES_OPEN = [(297, 516), (537, 516)]
EYES_CLOSED = [(285, 522), (545, 522)]
IRIS = (41, 47)            # iris ellipse radii
FOREHEAD = (215, 230, 615, 640)   # area inside the face where hair gets replaced by skin
# viewer-right arm on body.png (667x1056)
ARM_POLY = [(405, 92), (470, 112), (540, 200), (600, 290), (667, 340), (667, 430), (590, 430),
            (540, 372), (490, 322), (440, 262), (410, 232), (402, 170)]


def load(name):
    return np.array(Image.open(os.path.join(SRC, name)).convert('RGBA'))


def save(arr, name):
    Image.fromarray(arr.astype(np.uint8), 'RGBA').save(os.path.join(OUT, name))


def hsv(arr):
    rgb = arr[..., :3].astype(float) / 255
    mx = rgb.max(-1)
    mn = rgb.min(-1)
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    return s, mx


def dilate(mask, r):
    m = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(r * 2 + 1))
    return np.array(m) > 127


def ellipse_mask(shape, cx, cy, rx, ry, feather=0):
    h, w = shape
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
    if feather:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    return np.array(m).astype(float) / 255


def poly_mask(shape, pts):
    h, w = shape
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.array(m) > 0


def cut_face():
    face = load('face_open.png')
    h, w = face.shape[:2]
    a = face[..., 3] > 20
    s, v = hsv(face)
    yy, xx = np.mgrid[0:h, 0:w]
    in_eyes = np.zeros((h, w), bool)
    for cx, cy in EYES_OPEN:
        in_eyes |= ellipse_mask((h, w), cx + 2, cy - 4, 92, 64) > 0.5
    colored_hair = a & (s > 0.42) & (v < 0.82) & ~in_eyes
    # keep only big hair areas (drops blush, lips and small specks)
    colored_hair = np.array(Image.fromarray((colored_hair * 255).astype(np.uint8))
                            .filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(5))) > 127
    near_hair = dilate(colored_hair, 5)
    dark_line = a & (v < 0.35) & ~in_eyes
    hair = a & (colored_hair | (dark_line & near_hair) | (near_hair & (s > 0.3) & ~in_eyes))

    front_hair = face.copy()
    front_hair[~hair, 3] = 0
    save(front_hair, 'front_hair.png')

    head = face.copy()
    head[hair, 3] = 0
    # fill the forehead under the bangs with skin so moving bangs reveal skin, not holes
    x0, y0, x1, y1 = FOREHEAD
    box = (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
    face_shape = ellipse_mask((h, w), (x0 + x1) / 2, y1 - 20, (x1 - x0) / 2, (y1 - y0) - 10) > 0.5
    fill = hair & box & face_shape
    top, bottom = np.array([246, 205, 186]), np.array([253, 226, 210])
    t = np.clip((yy - y0) / (y1 - y0), 0, 1)[..., None]
    skin = top * (1 - t) + bottom * t
    head[fill, :3] = skin[fill]
    head[fill, 3] = 255

    # irises -> pupil layer; leave white eyeballs behind in the head
    pupil = np.zeros_like(face)
    for cx, cy in EYES_OPEN:
        m = ellipse_mask((h, w), cx, cy, *IRIS) > 0.5
        lash = v < 0.22
        iris = m & ~(lash & (yy < cy - IRIS[1] * 0.7))
        pupil[iris] = face[iris]
        sclera_top, sclera_bottom = np.array([214, 204, 212]), np.array([253, 250, 250])
        tt = np.clip((yy - (cy - IRIS[1])) / (IRIS[1] * 1.2), 0, 1)[..., None]
        col = sclera_top * (1 - tt) + sclera_bottom * tt
        head[iris, :3] = col[iris]
    save(head, 'head.png')
    save(pupil, 'pupil.png')

    # eyelids: closed eyes from face_closed.png moved onto the open-eye positions
    closed = Image.open(os.path.join(SRC, 'face_closed.png')).convert('RGBA')
    scale = (EYES_OPEN[1][0] - EYES_OPEN[0][0]) / (EYES_CLOSED[1][0] - EYES_CLOSED[0][0])
    eyelid = np.zeros_like(face, dtype=float)
    rx, ry = 108, 76
    for (ox, oy), (cx, cy) in zip(EYES_OPEN, EYES_CLOSED):
        bw, bh = int(rx / scale) + 4, int(ry / scale) + 4
        patch = closed.crop((cx - bw, cy - bh, cx + bw, cy + bh))
        patch = patch.resize((int(patch.width * scale), int(patch.height * scale)), Image.LANCZOS)
        p = np.array(patch).astype(float)
        px, py = ox - patch.width // 2, oy - patch.height // 2
        m = ellipse_mask((patch.height, patch.width), patch.width / 2, patch.height / 2 - 12, rx - 14, ry - 22, feather=5)
        p[..., 3] *= m
        eyelid[py:py + patch.height, px:px + patch.width] = np.maximum(
            eyelid[py:py + patch.height, px:px + patch.width], p)
    save(eyelid, 'eyelid.png')


def cut_body():
    body = load('body.png')
    h, w = body.shape[:2]
    s, v = hsv(body)
    rgb = body[..., :3].astype(int)
    green = (rgb[..., 1] > rgb[..., 0] + 25) & (rgb[..., 1] > rgb[..., 2] - 10)
    olive = (s > 0.25) & (v < 0.55) & (rgb[..., 0] > rgb[..., 2] + 15)
    region = poly_mask((h, w), ARM_POLY)
    arm_m = region & (body[..., 3] > 20) & ~green & ~olive
    arm_m = dilate(arm_m, 1) & region & (body[..., 3] > 20) & ~green
    # the cape outline is dark too, so thin lines get caught in the mask: keep only the solid arm
    core = Image.fromarray((arm_m * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))
    seed = np.array(core) > 127
    grown = seed
    while True:                       # stay connected to the sleeve and the hand
        nxt = dilate(grown, 2) & arm_m & dilate(seed, 4)
        if nxt.sum() == grown.sum():
            break
        grown = nxt
    arm_m = grown
    arm = body.copy()
    arm[~arm_m, 3] = 0
    save(arm, 'arm.png')
    save(paint_behind_arm(body, dilate(arm_m, 2)), 'body.png')
    # the shoulder part of the cape once more, drawn over the arm so a raised arm comes out from under it
    cape = body.copy()
    keep = dilate(green, 2) & (body[..., 3] > 20) & poly_mask((h, w), CAPE_FRONT) & ~arm_m
    cape[~keep, 3] = 0
    save(cape, 'cape_front.png')


CAPE_FRONT = [(372, 30), (420, 0), (480, 60), (560, 240), (500, 236), (440, 150), (392, 96)]
# what a lifted arm uncovers on body.png: the green edge of the cape, its lining and the side of the dress
CAPE_EDGE = [(500, 190), (527, 222), (543, 280), (566, 350), (609, 436), (570, 436), (538, 340), (530, 285), (518, 232)]
CAPE_LINING = [(398, 100), (470, 150), (518, 226), (532, 285), (540, 340), (572, 440), (505, 440), (430, 270), (396, 225)]
DRESS_SIDE = [(380, 100), (408, 104), (413, 128), (405, 165), (398, 200), (397, 226), (412, 228), (441, 262),
              (470, 305), (492, 350), (508, 392), (508, 420), (380, 420)]


def paint_behind_arm(body, hole):
    """Repaints the pixels the arm used to cover (3x supersampled so the edges stay smooth)."""
    h, w = hole.shape
    k = 3
    pic = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0))
    d = ImageDraw.Draw(pic)
    up = lambda pts: [(x * k, y * k) for x, y in pts]
    line = (38, 24, 14, 255)
    d.polygon(up(CAPE_LINING), fill=(84, 62, 26, 255))
    # soft folds in the lining
    for x0, x1, tone in ((452, 520, (72, 52, 20, 255)), (490, 548, (98, 74, 34, 255))):
        d.polygon(up([(x0 - 26, 170), (x0 - 14, 170), (x1 + 8, 440), (x1 - 16, 440)]), fill=tone)
    pic = pic.filter(ImageFilter.GaussianBlur(7 * k))
    solid = Image.new('L', pic.size, 0)
    ImageDraw.Draw(solid).polygon(up(CAPE_LINING), fill=255)
    pic.putalpha(255)
    base = Image.new('RGBA', pic.size, (0, 0, 0, 0))
    base.paste(pic, (0, 0), solid)
    d = ImageDraw.Draw(base)
    d.polygon(up(CAPE_EDGE), fill=(16, 96, 76, 255))
    d.polygon(up([(518, 215), (527, 222), (543, 280), (566, 350), (609, 436), (594, 436), (554, 340), (536, 280)]), fill=(20, 112, 88, 255))
    d.line(up(CAPE_EDGE[:5]), fill=(12, 22, 20, 255), width=3 * k, joint='curve')
    d.line(up([(518, 226)] + CAPE_EDGE[7:4:-1]), fill=(12, 34, 28, 255), width=2 * k, joint='curve')
    d.polygon(up(DRESS_SIDE), fill=(247, 238, 220, 255))
    d.polygon(up([(398, 200), (397, 226), (412, 228), (441, 262), (470, 305), (492, 350), (508, 392), (508, 420),
                  (488, 392), (458, 318), (428, 266), (402, 236), (388, 226)]), fill=(228, 211, 184, 255))
    d.line(up(DRESS_SIDE[1:-1]), fill=line, width=2 * k, joint='curve')
    pic = np.array(base.resize((w, h), Image.LANCZOS)).astype(float)
    soft = np.array(Image.fromarray((hole * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))).astype(float) / 255
    soft = np.where(hole, np.maximum(soft, 0.98), soft * 0.6)[..., None]
    src = body.astype(float)
    a0, a1 = src[..., 3:] / 255, pic[..., 3:] / 255
    alpha = a0 * (1 - soft) + a1 * soft
    rgb = (src[..., :3] * a0 * (1 - soft) + pic[..., :3] * a1 * soft) / np.maximum(alpha, 1e-4)
    return np.concatenate([rgb, alpha * 255], -1).clip(0, 255)


# brim edge between the top surface and the dark inside of the hat (hat.png 1011x693)
HAT_LINE = [(0, 540), (15, 530), (120, 490), (250, 480), (500, 495), (750, 500), (900, 505), (990, 530), (1011, 540)]


def cut_hat():
    hat = load('hat.png')
    h, w = hat.shape[:2]
    a = hat[..., 3] > 20
    xs = np.arange(w)
    line = np.interp(xs, [p[0] for p in HAT_LINE], [p[1] for p in HAT_LINE])
    yy = np.mgrid[0:h, 0:w][0]
    below = yy > line[None, :] + 4
    back = a & below                  # inside and lower rim of the hat: behind the head
    front = hat.copy()
    front[back, 3] = 0                # crown, band and brim top: in front of the head
    rear = hat.copy()
    rear[~back, 3] = 0
    save(front, 'hat_front.png')
    save(rear, 'hat_back.png')


def main():
    os.makedirs(OUT, exist_ok=True)
    cut_face()
    cut_body()
    cut_hat()
    for src, dst in (('hair_back.png', 'back_hair.png'), ('lantern.png', 'lantern.png')):
        Image.open(os.path.join(SRC, src)).save(os.path.join(OUT, dst))
    print('parts written to', OUT)


if __name__ == '__main__':
    main()
