"""Generate plate_BC6584_66.png -- front albedo map of the Russian licence plate "ВС 6584 | 66 RUS"
seen on the rear of the Shpitz WOLF camper.  2080 x 448 px (520 x 112 mm @ 4 px/mm).
Pure Pillow + numpy, fully procedural vector-style rendering with 4x supersampling.
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
import os

OUT = r"D:\7Art\shptz\_work\textures\plate_BC6584_66.png"
FONTS = r"C:\Windows\Fonts"
HERE = os.path.dirname(os.path.abspath(__file__))
RUBIK_VAR = os.path.join(HERE, "fonts", "Rubik-Variable.ttf")   # Rubik[wght] (OFL), variable weight axis
MAIN_WEIGHT = 620      # bold, slightly softened vs Black: matches stroke weight / open counters of the reference
RUS_WEIGHT = 470       # medium weight for the small "RUS"

W, H, SS = 2080, 448, 4

# ---- palette -------------------------------------------------------------------------------
WHITE = (246, 246, 243)      # clean warm-neutral white reflective field
INK = (19, 19, 21)           # near-black silkscreen ink
FLAG_BLUE = (38, 86, 166)
FLAG_RED = (200, 50, 60)
FLAG_WHITE = (244, 244, 242)
FLAG_EDGE = (32, 32, 36)

def glyph_mask(font_path, ch, target_w, target_h, ss=SS, wght=MAIN_WEIGHT, oversample=1.65):
    """Rasterise one glyph with FreeType at high resolution and fit its ink box to target_w x target_h
    (in final texture pixels, multiplied by ss).  Non-uniform fit reproduces the condensed GOST-like
    proportions of the reference plate while keeping crisp, rounded Rubik outlines."""
    probe = ImageFont.truetype(font_path, 400)
    probe.set_variation_by_axes([wght])
    d = ImageDraw.Draw(Image.new("L", (4, 4)))
    bb = d.textbbox((0, 0), ch, font=probe)
    h0 = bb[3] - bb[1]
    size = int(round(400 * (target_h * ss * oversample) / h0))
    font = ImageFont.truetype(font_path, size)
    font.set_variation_by_axes([wght])
    bb = d.textbbox((0, 0), ch, font=font)
    pad = 40
    img = Image.new("L", (bb[2] - bb[0] + 2 * pad, bb[3] - bb[1] + 2 * pad), 0)
    ImageDraw.Draw(img).text((pad - bb[0], pad - bb[1]), ch, font=font, fill=255)
    a = np.asarray(img)
    ys, xs = np.where(a > 0)
    img = img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    return img.resize((int(round(target_w * ss)), int(round(target_h * ss))), Image.LANCZOS)


def paste_ink(canvas, mask, x, y, color=INK):
    """Paste an L mask as coloured ink at (x, y) in supersampled canvas coordinates."""
    layer = Image.new("RGB", mask.size, color)
    canvas.paste(layer, (int(round(x)), int(round(y))), mask)


def build():
    big = Image.new("RGB", (W * SS, H * SS), WHITE)
    d = ImageDraw.Draw(big)

    # ---- rounded black border (sign's own thin frame, not the holder) -----------------------
    FRAME_INSET, FRAME_W, FRAME_R = 10, 14, 50
    fx0, fy0, fx1, fy1 = FRAME_INSET, FRAME_INSET, W - FRAME_INSET, H - FRAME_INSET
    d.rounded_rectangle((fx0 * SS, fy0 * SS, fx1 * SS, fy1 * SS), radius=FRAME_R * SS,
                        outline=INK, width=FRAME_W * SS)
    inner_x0, inner_y0, inner_x1, inner_y1 = fx0 + FRAME_W, fy0 + FRAME_W, fx1 - FRAME_W, fy1 - FRAME_W

    # ---- vertical divider between main field and region block -------------------------------
    DIV_X, DIV_W = 1570, 14                      # centre x, stroke width
    d.rectangle(((DIV_X - DIV_W // 2) * SS, (inner_y0 - 4) * SS, (DIV_X + DIV_W // 2 - 1) * SS, (inner_y1 + 4) * SS), fill=INK)

    # ---- main inscription "ВС 6584" ----------------------------------------------------------
    # measured from the reference: letters are ~75% of digit height, shared baseline.
    DIGIT_TOP, BASE = 64.0, 380.0
    DIGIT_H = BASE - DIGIT_TOP                 # 316
    LETTER_H = 236.0
    LETTER_TOP = BASE - LETTER_H               # 144
    glyphs = [  # ch, target width, gap after
        ("В", 166.0, 54.0),
        ("С", 179.0, 116.0),
        ("6", 188.0, 42.0),
        ("5", 188.0, 38.0),
        ("8", 188.0, 42.0),
        ("4", 173.0, 0.0),
    ]
    total_w = sum(g[1] for g in glyphs) + sum(g[2] for g in glyphs)
    main_cx = (inner_x0 + (DIV_X - DIV_W / 2)) / 2.0
    x = main_cx - total_w / 2.0
    print(f"main text: width {total_w:.1f}, x {x:.1f}..{x + total_w:.1f}, field {inner_x0}..{DIV_X - DIV_W // 2}, centre {main_cx:.1f}")
    boxes = []
    for ch, tw, gap in glyphs:
        is_digit = ch.isdigit()
        th = DIGIT_H if is_digit else LETTER_H
        top = DIGIT_TOP if is_digit else LETTER_TOP
        m = glyph_mask(RUBIK_VAR, ch, tw, th, wght=MAIN_WEIGHT)
        paste_ink(big, m, x * SS, top * SS)
        boxes.append((ch, x, top, x + tw, top + th))
        x += tw + gap

    # ---- region block: "66" over "RUS" + flag ------------------------------------------------
    reg_left = DIV_X + DIV_W // 2             # 1577
    reg_right = inner_x1                      # 2056
    reg_cx = (reg_left + reg_right) / 2.0     # 1816.5

    # "RUS" + flag group, centred as a unit in the region field
    RUS_TOP, RUS_BOT = 320.0, 394.0
    RUS_H = RUS_BOT - RUS_TOP                 # 74
    rus_specs = [("R", 58.0, 29.0), ("U", 59.0, 28.0), ("S", 58.0, 0.0)]
    rus_w = sum(s[1] + s[2] for s in rus_specs)   # 232
    FLAG_W, FLAG_H = 169.0, 92.0
    FLAG_TOP = 316.0
    FLAG_GAP = 19.0
    group_w = rus_w + FLAG_GAP + FLAG_W       # 420
    gx = reg_cx - group_w / 2.0
    print(f"RUS+flag group: {gx:.1f}..{gx + group_w:.1f}, centre {reg_cx:.1f}")
    rx = gx
    for ch, tw, gap in rus_specs:
        m = glyph_mask(RUBIK_VAR, ch, tw, RUS_H, wght=RUS_WEIGHT)
        paste_ink(big, m, rx * SS, RUS_TOP * SS)
        rx += tw + gap
    flag_x = gx + rus_w + FLAG_GAP

    # "66" is left-aligned with RUS (as on the reference), digits ~76% of main digit height
    R66_H = 240.0
    R66_TOP = 42.0
    r66 = [("6", 143.0, 36.0), ("6", 146.0, 0.0)]
    qx = gx + 3.0
    for ch, tw, gap in r66:
        m = glyph_mask(RUBIK_VAR, ch, tw, R66_H, wght=MAIN_WEIGHT)
        paste_ink(big, m, qx * SS, R66_TOP * SS)
        qx += tw + gap

    # ---- Russian flag (white / blue / red in a thin dark rounded frame) ----------------------
    fw, fh = int(FLAG_W * SS), int(FLAG_H * SS)
    flag = Image.new("RGB", (fw, fh), FLAG_EDGE)
    fd = ImageDraw.Draw(flag)
    border = int(round(3.6 * SS))
    rad_out = int(round(9 * SS))
    # stripes layer clipped by an inner rounded-rect mask
    inner = Image.new("RGB", (fw, fh), FLAG_WHITE)
    di = ImageDraw.Draw(inner)
    ih = fh - 2 * border
    di.rectangle((0, border + ih // 3, fw, border + 2 * ih // 3 - 1), fill=FLAG_BLUE)
    di.rectangle((0, border + 2 * ih // 3, fw, fh), fill=FLAG_RED)
    mask = Image.new("L", (fw, fh), 0)
    ImageDraw.Draw(mask).rounded_rectangle((border, border, fw - border - 1, fh - border - 1), radius=max(2, rad_out - border), fill=255)
    flag.paste(inner, (0, 0), mask)
    # redraw outer rounded silhouette so that corners are dark frame colour, not square
    outer_mask = Image.new("L", (fw, fh), 0)
    ImageDraw.Draw(outer_mask).rounded_rectangle((0, 0, fw - 1, fh - 1), radius=rad_out, fill=255)
    bg = Image.new("RGB", (fw, fh), WHITE)
    bg.paste(flag, (0, 0), outer_mask)
    big.paste(bg, (int(round(flag_x * SS)), int(round(FLAG_TOP * SS))))

    # ---- downsample ---------------------------------------------------------------------------
    out = big.resize((W, H), Image.LANCZOS)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    out.save(OUT, "PNG", optimize=True)
    print("saved", OUT, out.size, out.mode)
    return out, boxes, (gx, FLAG_W, FLAG_TOP, FLAG_H)


if __name__ == "__main__":
    build()
