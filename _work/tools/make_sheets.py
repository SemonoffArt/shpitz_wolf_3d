"""Build presentation sheets for the Shpitz WOLF / PETSUN exterior model.

Outputs:
  deliverables/Shpitz_Wolf_profile_check.png   reference profile + our contour + render
  deliverables/Shpitz_Wolf_dimensions.png      annotated dimension / spec sheet
  deliverables/Shpitz_Wolf_contact_sheet.png   cover / contact sheet
"""
from __future__ import annotations

import ast
import math
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(r"D:\7Art\shptz")
BUILD = ROOT / "_work" / "build"
REFS = ROOT / "_work" / "refs"
REND = ROOT / "deliverables" / "renders"
OUT = ROOT / "deliverables"
WORK = ROOT / "_work"

PAPER = (243, 239, 231)
CARD = (251, 249, 244)
INK = (29, 33, 38)
SOFT = (84, 80, 74)
MUTED = (126, 119, 110)
ACCENT = (201, 76, 50)
ACCENT_DARK = (150, 52, 34)
CREAM = (255, 244, 224)
GOLD = (255, 211, 150)
HAIR = (210, 204, 193)

FONT_DISPLAY = r"C:\Windows\Fonts\bahnschrift.ttf"
FONT_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_SEMI = r"C:\Windows\Fonts\seguisb.ttf"
FONT_REG = r"C:\Windows\Fonts\segoeui.ttf"
FONT_LIGHT = r"C:\Windows\Fonts\segoeuil.ttf"

_fonts = {}


def F(path, size):
    key = (path, size)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(path, size)
    return _fonts[key]


# ---------------------------------------------------------------------------
# profile data from wolf_common.py (AST only, no bpy needed)
# ---------------------------------------------------------------------------
SRC = (BUILD / "wolf_common.py").read_text(encoding="utf-8")


sys.path.insert(0, str(BUILD))
from profile_smooth_data import (REAR_LOWER_BREAKS, REAR_LOWER_COEFFS, REAR_UPPER_BREAKS,
                                 REAR_UPPER_COEFFS, FRONT_BREAKS, FRONT_COEFFS)


def _pp_eval(br, c, z):
    import bisect
    z = min(max(z, br[0]), br[-1])
    i = min(bisect.bisect_right(br, z) - 1, len(br) - 2)
    t = z - br[i]
    return float(((c[0, i] * t + c[1, i]) * t + c[2, i]) * t + c[3, i])


def x_rear(z):
    if z <= 0.930:
        return max(0.0, _pp_eval(REAR_LOWER_BREAKS, REAR_LOWER_COEFFS, z))
    if z >= 1.985:
        return max(0.0, _pp_eval(REAR_UPPER_BREAKS, REAR_UPPER_COEFFS, z))
    return 0.0


def x_front(z):
    return _pp_eval(FRONT_BREAKS, FRONT_COEFFS, z)


ROWS = [(50, 172, 672), (54, 141, 681), (66, 127, 710), (86, 102, 734), (110, 83, 753), (146, 67, 770),
        (194, 65, 782), (254, 63, 797), (302, 63, 809), (350, 63, 821), (398, 63, 833), (410, 63, 835),
        (434, 64, 844), (458, 67, 847), (470, 71, 847), (482, 75, 847), (494, 82, 845), (506, 90, 842),
        (518, 100, 837), (532, 116, 830), (544, 136, 820), (550, 148, 815), (556, 166, 809), (562, 185, 800),
        (568, 219, 790), (574, 253, 774), (580, 272, 762)]


def deviation():
    worst = 0.0
    for py, L, R in ROWS:
        z = 0.33 + (584 - py) * 0.003985
        worst = max(worst, abs(x_rear(z) - (L - 63) * 0.003954), abs(x_front(z) - (R - 63) * 0.003954))
    return worst


MAXDEV = deviation()


# ---------------------------------------------------------------------------
# drawing helpers
# ---------------------------------------------------------------------------
def rounded(draw, box, r, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def paste_cover(canvas, img, box, radius=22, border=None):
    """Paste img cropped to fill box (cover), rounded corners."""
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    img = img.convert("RGB")
    sw, sh = img.size
    scale = max(w / sw, h / sh)
    nw, nh = int(sw * scale + 0.5), int(sh * scale + 0.5)
    img = img.resize((nw, nh), Image.LANCZOS)
    left, top = (nw - w) // 2, (nh - h) // 2
    img = img.crop((left, top, left + w, top + h))
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), radius=radius, fill=255)
    canvas.paste(img, (x0, y0), mask)
    if border:
        ImageDraw.Draw(canvas).rounded_rectangle(box, radius=radius, outline=border, width=2)


def paste_fit(canvas, img, box, radius=18, bg=None):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    if bg:
        ImageDraw.Draw(canvas).rounded_rectangle(box, radius=radius, fill=bg)
    img = img.convert("RGB")
    sw, sh = img.size
    scale = min(w / sw, h / sh)
    nw, nh = int(sw * scale + 0.5), int(sh * scale + 0.5)
    img = img.resize((nw, nh), Image.LANCZOS)
    x, y = x0 + (w - nw) // 2, y0 + (h - nh) // 2
    if radius:
        mask = Image.new("L", (nw, nh), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, nw - 1, nh - 1), radius=radius, fill=255)
        canvas.paste(img, (x, y), mask)
    else:
        canvas.paste(img, (x, y))
    return x, y, nw, nh


def card_shadow(canvas, box, r=26, blur=18, offset=8, opacity=46):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(sh)
    d.rounded_rectangle((box[0] + 2, box[1] + offset, box[2] + 2, box[3] + offset), radius=r, fill=(40, 32, 24, opacity))
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(sh)


def pill(draw, xy, text, font, fg=CREAM, bg=(25, 28, 32, 225), pad=(12, 6), anchor="mm", border=None, r=None):
    x, y = xy
    bb = draw.textbbox((0, 0), text, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    w, h = tw + 2 * pad[0], th + 2 * pad[1] + 3
    if anchor == "mm":
        box = (x - w / 2, y - h / 2, x + w / 2, y + h / 2)
    elif anchor == "lm":
        box = (x, y - h / 2, x + w, y + h / 2)
    elif anchor == "rm":
        box = (x - w, y - h / 2, x, y + h / 2)
    elif anchor == "la":
        box = (x, y, x + w, y + h)
    else:
        box = (x - w / 2, y - h / 2, x + w / 2, y + h / 2)
    r = h / 2 if r is None else r
    draw.rounded_rectangle(box, radius=r, fill=bg, outline=border, width=2 if border else 1)
    draw.text((box[0] + w / 2, box[1] + h / 2 - 2), text, font=font, fill=fg, anchor="mm")
    return box


def arrow_dim(draw, p1, p2, color=CREAM, width=3, head=13, both=True, shadow=True):
    """Dimension line with filled triangular arrowheads and small end ticks."""
    x1, y1 = p1
    x2, y2 = p2

    def line(pp1, pp2, col, w, hh):
        draw.line([pp1, pp2], fill=col, width=w)
        ang = math.atan2(pp2[1] - pp1[1], pp2[0] - pp1[0])

        def tri(tip, a):
            l = (tip[0] - hh * math.cos(a - 0.42), tip[1] - hh * math.sin(a - 0.42))
            r = (tip[0] - hh * math.cos(a + 0.42), tip[1] - hh * math.sin(a + 0.42))
            draw.polygon([tip, l, r], fill=col)

        tri(pp2, ang)
        if both:
            tri(pp1, ang + math.pi)

    if shadow:
        line((x1 + 2, y1 + 2), (x2 + 2, y2 + 2), (15, 17, 20), width + 2, head + 2)
    line(p1, p2, color, width, head)
    # end ticks perpendicular
    ang = math.atan2(y2 - y1, x2 - x1) + math.pi / 2
    for px, py in (p1, p2):
        draw.line([(px - 9 * math.cos(ang), py - 9 * math.sin(ang)),
                   (px + 9 * math.cos(ang), py + 9 * math.sin(ang))], fill=color, width=width)


def dashed(draw, p1, p2, color, width=2, dash=10, gap=8, shadow=True):
    x1, y1 = p1
    x2, y2 = p2
    d = math.hypot(x2 - x1, y2 - y1)
    if d < 1:
        return
    ux, uy = (x2 - x1) / d, (y2 - y1) / d
    t = 0.0
    while t < d:
        e = min(d, t + dash)
        if shadow:
            draw.line([(x1 + ux * t + 1.5, y1 + uy * t + 1.5), (x1 + ux * e + 1.5, y1 + uy * e + 1.5)],
                      fill=(15, 17, 20), width=width + 1)
        draw.line([(x1 + ux * t, y1 + uy * t), (x1 + ux * e, y1 + uy * e)], fill=color, width=width)
        t += dash + gap


# ---------------------------------------------------------------------------
# 1. profile check
# ---------------------------------------------------------------------------
def make_profile_check():
    W, H = 2440, 1260
    c = Image.new("RGBA", (W, H), PAPER + (255,))
    d = ImageDraw.Draw(c)

    # header
    d.rectangle((0, 0, W, 10), fill=ACCENT)
    d.text((60, 42), "SHPITZ WOLF / PETSUN  ·  ЭКСТЕРЬЕР  ·  ПРОВЕРКА ФОРМЫ", font=F(FONT_BOLD, 22), fill=ACCENT_DARK)
    d.text((60, 80), "Профиль борта — точно по рисунку заказчика", font=F(FONT_DISPLAY, 54), fill=INK)
    d.text((60, 148), "Боковина оболочки — чистый силуэт с рисунка; кузов вытянут по ширине 2000 мм. "
                       "Стыки с крышей, полом, передом и задом — 90° без скруглений; контур борта чёрный по всему периметру.",
           font=F(FONT_REG, 25), fill=SOFT)

    # left card: sketch + contour overlay
    lbox = (60, 210, 1220, 1210)
    card_shadow(c, lbox, r=26)
    rounded(d, lbox, 26, fill=CARD, outline=HAIR, width=2)
    ref = Image.open(REFS / "user_side_clean.png").convert("RGB")
    x0, y0, tw, th = 95, 250, 1090, int(1090 * ref.height / ref.width)
    ref_r = ref.resize((tw, th), Image.LANCZOS)
    c.paste(ref_r, (x0, y0))

    # overlay: map world (x,z) -> reference pixel -> resized sketch pixel
    def map_pt(x, z):
        px = 63 + (x / 3.10) * (847 - 63)
        py = 584 - ((z - 0.33) / 2.14) * (584 - 47)
        return x0 + px * tw / ref.width, y0 + py * th / ref.height

    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    zs = [0.33 + i * (2.47 - 0.33) / 160 for i in range(161)]
    parts = []
    parts.append([(x_rear(z), z) for z in zs])
    parts.append([(x_rear(2.47) + (x_front(2.47) - x_rear(2.47)) * i / 12, 2.47) for i in range(13)])
    parts.append([(x_front(z), z) for z in reversed(zs)])
    parts.append([(x_front(0.33) + (x_rear(0.33) - x_front(0.33)) * i / 16, 0.33) for i in range(17)])
    for pts in parts:
        pp = [map_pt(x, z) for x, z in pts]
        od.line(pp, fill=(255, 255, 255, 210), width=8, joint="curve")
    for pts in parts:
        pp = [map_pt(x, z) for x, z in pts]
        od.line(pp, fill=(214, 62, 40, 255), width=4, joint="curve")
    c.alpha_composite(ov)
    d = ImageDraw.Draw(c)

    # legend on sketch
    pill(d, (x0 + 18, y0 + 18), "●  красный контур — геометрия нашей модели", F(FONT_SEMI, 21), fg=CREAM,
         bg=(29, 33, 38, 232), anchor="la", border=ACCENT)
    d.text((95, 1160), "Рисунок заказчика и наложенный профиль оболочки. "
                        "Масштаб: 3100 мм по длине, 2140 мм по высоте.",
           font=F(FONT_REG, 21), fill=SOFT)

    # right card: actual render
    rbox = (1260, 210, 2380, 1210)
    card_shadow(c, rbox, r=26)
    rounded(d, rbox, 26, fill=CARD, outline=HAIR, width=2)
    side = Image.open(REND / "Side_Right.png").convert("RGB")
    # crop from the finished 1800x1200 side render (body + drawbar, margins trimmed)
    crop = side.crop((105, 85, 1730, 1100))
    iw = 1060
    ih = int(iw * crop.height / crop.width)
    img = crop.resize((iw, ih), Image.LANCZOS)
    mask = Image.new("L", (iw, ih), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, iw - 1, ih - 1), radius=18, fill=255)
    c.paste(img, (1290, 250), mask)
    d = ImageDraw.Draw(c)
    pill(d, (1302, 262), "МОДЕЛЬ  ·  Side_Right", F(FONT_SEMI, 21), fg=CREAM, bg=(29, 33, 38, 225), anchor="la")

    y = 250 + ih + 22
    d.text((1292, y), "Совпадение профиля", font=F(FONT_DISPLAY, 32), fill=INK)
    d.text((1292, y + 42), f"27 контрольных сечений; максимальное отклонение контура — {MAXDEV * 1000:.0f} мм "
                           f"(≈{MAXDEV / 3.10 * 100:.1f}% длины кузова).",
           font=F(FONT_REG, 23), fill=SOFT)
    # three metric chips
    chips = [("90°", "стыки бортов"), ("2000", "ширина кузова, мм"), ("3100 × 2140", "длина × высота, мм")]
    cx = 1292
    for big, small in chips:
        wbox = 330
        rounded(d, (cx, y + 96, cx + wbox, y + 192), 16, fill=(238, 233, 224), outline=HAIR, width=2)
        d.text((cx + 20, y + 112), big, font=F(FONT_DISPLAY, 38), fill=ACCENT_DARK)
        d.text((cx + 20, y + 158), small, font=F(FONT_REG, 20), fill=SOFT)
        cx += wbox + 14

    c.convert("RGB").save(OUT / "Shpitz_Wolf_profile_check.png", optimize=True)
    print("WROTE profile check", OUT / "Shpitz_Wolf_profile_check.png", "maxdev_mm", round(MAXDEV * 1000, 1))


# ---------------------------------------------------------------------------
# 2. dimension sheet
# ---------------------------------------------------------------------------
SIDE_CAM = dict(pos=(2.12, -13.0, 1.68), target=(2.12, 0.0, 1.28), lens=86, res=(1800, 1200))


def make_projector(cam, out_w, out_h, scale=1.0):
    px, py, pz = cam["pos"]
    tx, ty, tz = cam["target"]
    dx, dy, dz = tx - px, ty - py, tz - pz
    dl = math.sqrt(dx * dx + dy * dy + dz * dz)
    d = (dx / dl, dy / dl, dz / dl)
    # right = d x up_world ; up = right x d
    rx, ry, rz = d[1] * 1 - d[2] * 0, d[2] * 0 - d[0] * 1, d[0] * 0 - d[1] * 0
    # d x (0,0,1) = (dy, -dx, 0)
    rx, ry, rz = dy, -dx, 0.0
    rl = math.sqrt(rx * rx + ry * ry + rz * rz)
    rx, ry, rz = rx / rl, ry / rl, rz / rl
    ux = ry * d[2] - rz * d[1]
    uy = rz * d[0] - rx * d[2]
    uz = rx * d[1] - ry * d[0]
    # camera up is right x d? ensure positive z
    if uz < 0:
        ux, uy, uz = -ux, -uy, -uz
    rw, rh = cam["res"]
    f = rw * cam["lens"] / 36.0
    cx, cy = rw / 2.0, rh / 2.0

    def proj(x, y, z):
        vx, vy, vz = x - px, y - py, z - pz
        dep = vx * d[0] + vy * d[1] + vz * d[2]
        sx = cx + f * (vx * rx + vy * ry + vz * rz) / dep
        sy = cy - f * (vx * ux + vy * uy + vz * uz) / dep
        return sx * scale, sy * scale, dep

    return proj


def make_dimensions():
    W, H = 2600, 1920
    c = Image.new("RGBA", (W, H), PAPER + (255,))
    d = ImageDraw.Draw(c)

    # header band
    d.rectangle((0, 0, W, 150), fill=(32, 36, 41))
    d.rectangle((0, 146, W, 152), fill=ACCENT)
    d.text((60, 30), "SHPITZ WOLF / PETSUN", font=F(FONT_DISPLAY, 68), fill=CREAM)
    d.text((64, 108), "Габаритный лист  ·  экстерьер  ·  конфигурация Camp (с аксессуарами)", font=F(FONT_REG, 26), fill=(208, 201, 189))
    rounded(d, (2060, 38, 2540, 116), 14, fill=ACCENT)
    d.text((2300, 77), "3100 × 2000 × 2140 мм", font=F(FONT_SEMI, 34), fill=CREAM, anchor="mm")

    # ---- side render card, scaled 0.88 on the left
    side = Image.open(REND / "Side_Right.png").convert("RGB")
    sscale = 0.88
    sw, sh = int(1800 * sscale), int(1200 * sscale)
    sx0, sy0 = 0, 190
    # card background / border around image
    sbox = (40, sy0, 40 + sw + 80, sy0 + sh + 50)
    card_shadow(c, sbox, r=26)
    rounded(d, sbox, 26, fill=(250, 247, 241), outline=HAIR, width=2)
    side_r = side.resize((sw, sh), Image.LANCZOS)
    mask = Image.new("L", (sw, sh), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, sw - 1, sh - 1), radius=18, fill=255)
    ix, iy = 40 + 40, sy0 + 25
    c.paste(side_r, (ix, iy), mask)
    d = ImageDraw.Draw(c)

    proj = make_projector(SIDE_CAM, 1800, 1200, sscale)

    def P(x, y, z):
        px, py, _ = proj(x, y, z)
        return ix + px, iy + py

    # dimension annotations drawn over the studio render
    linecol = (255, 238, 208)
    accent = (255, 176, 132)
    # 3100 body length, above the awning
    rear_pt = P(0.0, -1.0, 2.35)
    nose_pt = P(3.10, -1.0, 0.80)
    ytop = iy + 68
    dashed(d, (rear_pt[0], ytop + 8), (rear_pt[0], rear_pt[1] - 8), linecol, 2)
    dashed(d, (nose_pt[0], ytop + 8), (nose_pt[0], nose_pt[1] - 8), linecol, 2)
    arrow_dim(d, (rear_pt[0], ytop), (nose_pt[0], ytop), color=linecol, width=3, head=14)
    pill(d, ((rear_pt[0] + nose_pt[0]) / 2, ytop - 26), "3100 — длина кузова", F(FONT_SEMI, 24), fg=CREAM,
         bg=(25, 29, 34, 228), border=(255, 238, 208, 140))
    # 2140 body height, right side
    roof_pt = P(0.95, -1.0, 2.47)
    belly_pt = P(0.95, -1.0, 0.33)
    x_h = ix + 1350 * sscale
    dashed(d, (roof_pt[0] + 8, roof_pt[1]), (x_h + 10, roof_pt[1]), linecol, 2)
    dashed(d, (belly_pt[0] + 8, belly_pt[1]), (x_h + 10, belly_pt[1]), linecol, 2)
    arrow_dim(d, (x_h, roof_pt[1]), (x_h, belly_pt[1]), color=linecol, width=3, head=14)
    pill(d, (x_h + 16, (roof_pt[1] + belly_pt[1]) / 2), "2140", F(FONT_DISPLAY, 26), fg=CREAM,
         bg=(25, 29, 34, 228), anchor="lm", border=(255, 238, 208, 140))
    pill(d, (x_h + 16, (roof_pt[1] + belly_pt[1]) / 2 + 34), "высота кузова", F(FONT_REG, 18), fg=(231, 223, 210),
         bg=(25, 29, 34, 210), anchor="lm")
    # 2497 overall height at the side-mounted awning roll (no roof hatch)
    aw_top = P(1.20, -1.085, 2.496)
    tyre_bot = P(1.385, -1.03, 0.0)
    x_h2 = ix + 1555 * sscale
    dashed(d, (aw_top[0] + 6, aw_top[1]), (x_h2 + 10, aw_top[1]), linecol, 2)
    dashed(d, (tyre_bot[0] + 6, tyre_bot[1]), (x_h2 + 10, tyre_bot[1]), linecol, 2)
    arrow_dim(d, (x_h2, aw_top[1]), (x_h2, tyre_bot[1]), color=accent, width=3, head=14)
    pill(d, (x_h2 + 15, (aw_top[1] + tyre_bot[1]) / 2 - 18), "2497", F(FONT_DISPLAY, 26), fg=(34, 28, 24),
         bg=(255, 198, 148, 240), anchor="lm")
    pill(d, (x_h2 + 15, (aw_top[1] + tyre_bot[1]) / 2 + 16), "полная высота", F(FONT_REG, 18), fg=CREAM,
         bg=(25, 29, 34, 210), anchor="lm")
    # 4340 overall length to coupling, bottom
    rear_low = P(0.0, -1.0, 1.30)
    tow_tip = P(4.339, 0.02, 0.36)
    ybot = iy + 1135 * sscale
    dashed(d, (rear_low[0], rear_low[1] + 8), (rear_low[0], ybot - 8), linecol, 2)
    dashed(d, (tow_tip[0], tow_tip[1] + 8), (tow_tip[0], ybot - 8), linecol, 2)
    arrow_dim(d, (rear_low[0], ybot), (tow_tip[0], ybot), color=linecol, width=3, head=14)
    pill(d, ((rear_low[0] + tow_tip[0]) / 2, ybot - 25), "4340 — от задней стенки до сцепного шара",
         F(FONT_SEMI, 24), fg=CREAM, bg=(25, 29, 34, 228), border=(255, 238, 208, 140))
    # 330 clearance, near the rear underbody
    under_rear = P(0.86, -1.0, 0.33)
    x_cl = under_rear[0] - 22
    dashed(d, (x_cl - 8, under_rear[1]), (under_rear[0] - 3, under_rear[1]), linecol, 2)
    dashed(d, (x_cl - 8, tyre_bot[1]), (tyre_bot[0] - 32, tyre_bot[1]), linecol, 2)
    arrow_dim(d, (x_cl, under_rear[1]), (x_cl, tyre_bot[1]), color=linecol, width=3, head=12)
    pill(d, (x_cl - 14, (under_rear[1] + tyre_bot[1]) / 2), "330", F(FONT_SEMI, 22), fg=CREAM,
         bg=(25, 29, 34, 228), anchor="rm", border=(255, 238, 208, 140))
    pill(d, (x_cl - 14, (under_rear[1] + tyre_bot[1]) / 2 + 30), "клиренс", F(FONT_REG, 17), fg=(231, 223, 210),
         bg=(25, 29, 34, 200), anchor="rm")
    # wheel callout
    wc = P(1.385, -1.03, 0.334)
    wl = (wc[0] + 125, wc[1] + 42)
    d.line([(wc[0] + 68, wc[1] + 22), wl], fill=linecol, width=2)
    d.ellipse((wc[0] + 62, wc[1] + 16, wc[0] + 76, wc[1] + 30), outline=linecol, width=2)
    pill(d, wl, "Ø 668 × 205 · 1 ось", F(FONT_SEMI, 22), fg=CREAM, bg=(25, 29, 34, 228),
         anchor="lm", border=(255, 238, 208, 140))

    # ---- right column cards
    rx0, ry0, rx1, ry1 = 1745, 190, 2555, 1290
    card_shadow(c, (rx0, ry0, rx1, ry1), r=24)
    rounded(d, (rx0, ry0, rx1, ry1), 24, fill=CARD, outline=HAIR, width=2)
    tx = rx0 + 36
    d.text((tx, ry0 + 30), "Ключевые размеры", font=F(FONT_DISPLAY, 38), fill=INK)
    d.text((tx, ry0 + 78), "номинал, миллиметры", font=F(FONT_REG, 20), fill=MUTED)
    rows = [
        ("Кузов Д × Ш × В", "3100 × 2000 × 2140"),
        ("Полная высота Camp (маркиза)", "2497"),
        ("Полная высота Base (крыша + контур)", "2483"),
        ("Длина до сцепного шара", "4340"),
        ("Длина с задним велобагажником", "4497"),
        ("Ширина по кузову / по ручкам", "2000 / 2125"),
        ("Ширина со ступенью", "2355"),
        ("Клиренс / колея", "330 / 1720"),
        ("Колёса: 1 ось, Ø × ширина", "668 × 205"),
        ("Переднее окно: выпукл. / полное", "600×350 / 640×390"),
    ]
    y = ry0 + 126
    for i, (k, v) in enumerate(rows):
        if i % 2 == 0:
            rounded(d, (tx - 12, y - 3, rx1 - 30, y + 47), 8, fill=(243, 238, 229))
        d.text((tx + 4, y + 8), k, font=F(FONT_REG, 23), fill=SOFT)
        d.text((rx1 - 42, y + 6), v, font=F(FONT_SEMI, 26), fill=INK, anchor="ra")
        y += 54
    d.line((tx, y + 8, rx1 - 36, y + 8), fill=HAIR, width=2)
    y += 28
    d.text((tx, y), "Профиль и геометрия", font=F(FONT_DISPLAY, 34), fill=INK)
    y += 48
    bullets = [
        "Борт плоский; чёрный контур по всему периметру борта.",
        "Стыки борта с крышей, полом, передом и задом — 90°, без скруглений.",
        "Только крыша и пол плавно переходят в нос и корму.",
        "Профиль борта снят с рисунка заказчика: 27 сечений, отклонение ≤ 10 мм.",
        "Крыша без люка (2470 мм); плоский пол на отметке 330 мм.",
    ]
    for b in bullets:
        d.ellipse((tx + 2, y + 10, tx + 10, y + 18), fill=ACCENT)
        # wrap manually to ~46 chars
        words = b.split()
        lines, cur = [], ""
        for wd in words:
            if len(cur) + len(wd) + 1 > 43:
                lines.append(cur)
                cur = wd
            else:
                cur = (cur + " " + wd).strip()
        if cur:
            lines.append(cur)
        for ln in lines:
            d.text((tx + 24, y), ln, font=F(FONT_REG, 22), fill=SOFT)
            y += 31
        y += 7

    # ---- bottom row: front/rear elevations + note card
    by = 1360
    for i, (nm, cap) in enumerate((("Front_Elevation", "Вид спереди"), ("Rear_Elevation", "Вид сзади"))):
        bx = 40 + i * 500
        bbox = (bx, by, bx + 460, by + 460)
        card_shadow(c, bbox, r=22, offset=6, blur=12)
        rounded(d, bbox, 22, fill=(250, 247, 241), outline=HAIR, width=2)
        im = Image.open(REND / f"{nm}.png").convert("RGB")
        im = im.resize((436, 436), Image.LANCZOS)
        mk = Image.new("L", (436, 436), 0)
        ImageDraw.Draw(mk).rounded_rectangle((0, 0, 435, 435), radius=16, fill=255)
        c.paste(im, (bx + 12, by + 12), mk)
        d = ImageDraw.Draw(c)
        pill(d, (bx + 26, by + 26), cap, F(FONT_SEMI, 21), fg=CREAM, bg=(29, 33, 38, 228), anchor="la")
        d.text((bx + 230, by + 482), f"{cap}  ·  {1800 if False else ''}".strip(" ·"), font=F(FONT_SEMI, 23), fill=SOFT, anchor="ma")

    nx0, ny0, nx1, ny1 = 1050, 1360, 2555, 1850
    card_shadow(c, (nx0, ny0, nx1, ny1), r=24, offset=6, blur=14)
    rounded(d, (nx0, ny0, nx1, ny1), 24, fill=CARD, outline=HAIR, width=2)
    d.text((nx0 + 36, ny0 + 28), "Что важно знать о модели", font=F(FONT_DISPLAY, 36), fill=INK)
    notes = [
        ("Форма", "Новый кузов: чистый боковой силуэт с рисунка; плоские борта, 90° на всех стыках борта, "
                  "плавные переходы только по линии крыши и пола в нос и корму."),
        ("Окна", "Выпуклая часть + чёрная окантовка 20 мм: заднее 1200×400, переднее 600×350, "
                 "боковые 700×400 (оба на одной высоте), левое вертикальное 300×500; полный размер больше на 40 мм. "
                 "Интерьер не моделируется."),
        ("Аксессуары", "Маркиза UseRoof на борту, задний велобагажник, номер «ВС 6584 66» и алюминиевая "
                       "ступень — отдельные коллекции; в Base-версии они скрыты/исключены из экспорта."),
        ("Материалы", "Белый глянцевый стеклопластик, чёрный резиновый декор, оцинкованная рама, "
                      "тёмное стекло, текстуры номера и брызговиков встроены в файлы."),
    ]
    y = ny0 + 88
    for head, body in notes:
        d.text((nx0 + 36, y), head, font=F(FONT_SEMI, 23), fill=ACCENT_DARK)
        words = body.split()
        lines, cur = [], ""
        for wd in words:
            if len(cur) + len(wd) + 1 > 94:
                lines.append(cur)
                cur = wd
            else:
                cur = (cur + " " + wd).strip()
        if cur:
            lines.append(cur)
        for ln in lines:
            d.text((nx0 + 178, y), ln, font=F(FONT_REG, 22), fill=SOFT)
            y += 31
        y += 10

    # footer
    d.text((60, H - 46), "Shpitz WOLF / PETSUN  ·  экстерьер  ·  единицы: миллиметры  ·  Blender 4.5 / GLB / FBX  ·  рендер: студия, Cycles",
           font=F(FONT_REG, 20), fill=MUTED)
    d.text((W - 60, H - 46), "Габаритный лист · Shpitz_Wolf_dimensions.png", font=F(FONT_REG, 20), fill=MUTED, anchor="ra")

    c.convert("RGB").save(OUT / "Shpitz_Wolf_dimensions.png", optimize=True)
    print("WROTE dimensions", OUT / "Shpitz_Wolf_dimensions.png")


# ---------------------------------------------------------------------------
# 3. contact sheet
# ---------------------------------------------------------------------------
def make_contact():
    W, H = 2400, 1600
    c = Image.new("RGBA", (W, H), PAPER + (255,))
    d = ImageDraw.Draw(c)
    d.rectangle((0, 0, W, 150), fill=(32, 36, 41))
    d.rectangle((0, 146, W, 152), fill=ACCENT)
    d.text((60, 26), "SHPITZ WOLF / PETSUN", font=F(FONT_DISPLAY, 70), fill=CREAM)
    d.text((64, 108), "Прицеп-кемпер  ·  3D-модель экстерьера  ·  Blender · GLB · FBX  ·  конфигурация Camp",
           font=F(FONT_REG, 26), fill=(208, 201, 189))
    rounded(d, (1908, 42, 2340, 112), 12, outline=(255, 238, 208, 150), width=2)
    d.text((2124, 77), "3100 × 2000 × 2140 мм", font=F(FONT_SEMI, 29), fill=CREAM, anchor="mm")

    # hero
    hb = (50, 185, 1480, 1135)
    card_shadow(c, hb, r=26)
    paste_cover(c, Image.open(REND / "Hero_FrontRight_Camp.png"), hb, radius=24, border=HAIR)
    d = ImageDraw.Draw(c)
    pill(d, (80, 215), "ГЛАВНЫЙ ВИД  ·  Hero_FrontRight_Camp", F(FONT_SEMI, 22), fg=CREAM, bg=(29, 33, 38, 228), anchor="la")
    pill(d, (80, 1072), "Профиль борта — по рисунку заказчика  ·  стыки бортов 90°  ·  переднее окно горизонтальное",
         F(FONT_REG, 22), fg=(255, 246, 230), bg=(29, 33, 38, 232), anchor="la")

    # right column 2x2 thumbs
    thumbs = [("Hero_RearLeft_Camp", "Сзади-слева"), ("Hero_FrontLeft_Camp", "Спереди-слева"),
              ("Side_Right", "Справа (профиль)"), ("Base_Hero_RearLeft", "Base · без аксессуаров")]
    for i, (nm, cap) in enumerate(thumbs):
        x = 1520 + (i % 2) * 420
        y = 185 + (i // 2) * 300
        box = (x, y, x + 400, y + 250)
        card_shadow(c, box, r=18, offset=5, blur=10, opacity=36)
        im = Image.open(REND / f"{nm}.png").convert("RGB")
        paste_cover(c, im, box, radius=16, border=HAIR)
        d = ImageDraw.Draw(c)
        pill(d, (x + 14, y + 14), cap, F(FONT_SEMI, 19), fg=CREAM, bg=(29, 33, 38, 222), anchor="la")

    # right bottom info card
    ib = (1520, 800, 2340, 1135)
    card_shadow(c, ib, r=22, offset=6, blur=12, opacity=36)
    rounded(d, ib, 22, fill=CARD, outline=HAIR, width=2)
    d.text((1548, 820), "В комплекте", font=F(FONT_DISPLAY, 34), fill=INK)
    lines = [
        "•  Точный профиль; 90° стыки; чёрный контур борта по периметру",
        "•  Маркиза на борту, люк убран; фонари и номер под окном; без подсумка",
        "•  Base-версия: чистая база без аксессуаров и ступени; опоры удалены",
        "•  Текстуры номера и брызговиков встроены; только экстерьер",
    ]
    yy = 870
    for ln in lines:
        d.text((1548, yy), ln, font=F(FONT_REG, 21), fill=SOFT)
        yy += 34

    # bottom strip: 5 details
    strip = [("Detail_Front_Nose", "Нос · WOLF и окно"), ("Detail_Wheel_Step", "Колесо · арка · ступень"),
             ("Detail_Awning", "Крыша · маркиза на борту"), ("Detail_Rear_Rack", "Корма · багажник · окно"),
             ("Detail_Left_Front", "Левый борт · лючок")]
    for i, (nm, cap) in enumerate(strip):
        x = 50 + i * 462
        y = 1200
        box = (x, y, x + 430, y + 287)
        card_shadow(c, box, r=18, offset=5, blur=10, opacity=36)
        im = Image.open(REND / f"{nm}.png").convert("RGB")
        paste_cover(c, im, box, radius=16, border=HAIR)
        d = ImageDraw.Draw(c)
        d.text((x + 4, y + 300), cap, font=F(FONT_SEMI, 23), fill=INK)

    d.text((60, H - 38), "Shpitz WOLF / PETSUN  ·  контактный лист  ·  рендеры: deliverables/renders/  ·  Shpitz_Wolf.blend · .glb · .fbx  ·  Shpitz_Wolf_Base.*",
           font=F(FONT_REG, 20), fill=MUTED)
    c.convert("RGB").save(OUT / "Shpitz_Wolf_contact_sheet.png", optimize=True)
    print("WROTE contact sheet", OUT / "Shpitz_Wolf_contact_sheet.png")


if __name__ == "__main__":
    which = sys.argv[1:] or ["profile", "dimensions", "contact"]
    if "profile" in which:
        make_profile_check()
    if "dimensions" in which:
        make_dimensions()
    if "contact" in which:
        make_contact()
