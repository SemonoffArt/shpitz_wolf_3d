"""Compose the all-sides minimalist livery concept board (4 schemes x 4 views)."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\7Art\shptz")
LIV = ROOT / "deliverables" / "liveries"
OUT = ROOT / "deliverables" / "Shpitz_Wolf_liveries.png"

PAPER = (244, 240, 232)
CARD = (252, 250, 245)
INK = (40, 37, 33)
SOFT = (96, 88, 78)
MUTED = (134, 124, 112)
HAIR = (219, 210, 195)
OCHRE = (176, 126, 46)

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


def wrap(draw, text, font, max_w):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= max_w:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rounded(draw, box, r, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


SCHEMES = [
    dict(
        key="01_dune", name="«Дюна»", sub="Dune · живописный минимализм",
        desc="Ivory-кузов. На обоих бортах у кормы — охра-солнце и три волны дюн (песок → тауп → персик), "
             "как в референсе. Волны огибают низ носа, на носу — своё солнце; на корме солнце встаёт за велобагажником, "
             "а волны идут горизонтом под окном. Маркиза — тауп; дверь, лючки и окна чистые.",
        sw=[("ivory", "#F6F1E6"), ("охра", "#DBA13E"), ("персик", "#F0C9A4"), ("тауп", "#9A8D79"), ("песок", "#D7C49D")],
        note="Солнце на бортах Ø 49 см; на корме Ø 47 см; на носу Ø 40 см.",
    ),
    dict(
        key="02_ochre", name="«Охра»", sub="Ochre Line · графический минимализм",
        desc="Ivory-кузов. Одна широкая охра-полоса (19 см) по нижней трети обходит все четыре стороны: борта, корму и нос; "
             "на правом борту проходит по двери. Над ней — тонкая тауп-линия (3 см). Маленькие солнца — над задним окном "
             "и над номером. Маркиза — тёмный тауп.",
        sw=[("ivory", "#F6F1E6"), ("охра", "#DBA13E"), ("тауп", "#9A8D79"), ("тёмный тауп", "#655C50"), ("ivory", "#F6F1E6")],
        note="Полоса 19 см + линия 3 см по кругу; солнце на корме Ø 15 см.",
    ),
    dict(
        key="03_clay", name="«Глина»", sub="Clay Two-Tone · цветовой блок",
        desc="Двухцветный кузов по всем сторонам: тёплый ivory сверху и персиково-глиняный ниже 1.38 м; на корме и носу "
             "граница проходит за окном и под ним. По стыку — тауп-линия и охра-волосок, огибающие корму и нос. "
             "Солнца — на переднем и заднем бортах, над номером. Маркиза — песок.",
        sw=[("ivory", "#F6F1E6"), ("глина", "#E8BC96"), ("тауп", "#9A8D79"), ("охра", "#DBA13E"), ("песок", "#D2C2A4")],
        note="Стык 1.38 м по кругу; лючки в цвет низа; солнце на корме Ø 15 см.",
    ),
    dict(
        key="04_quiet", name="«Тихий тауп»", sub="Quiet Taupe · земляной премиум",
        desc="Приглушённый двухцвет по всем сторонам: песочный верх и тауповый низ до 1.24 м; по стыку — тонкая ivory-линия "
             "и охра-волосок, огибающие корму и нос. Маленькие солнца — над задним окном и над номером. "
             "Маркиза — тёмный тауп; самый спокойный вариант.",
        sw=[("песок", "#D9C7A3"), ("тауп", "#958875"), ("ivory", "#F3EDE0"), ("охра", "#D79E3C"), ("тёмный тауп", "#5D554B")],
        note="Стык 1.24 м по кругу; лючки в цвет низа; солнце на корме Ø 15 см.",
    ),
]

REF_PALETTE = [("sky", "#F6F1E6"), ("охра", "#DBA13E"), ("персик", "#F0C9A4"), ("тауп", "#9A8D79"), ("песок", "#D7C49D")]
VIEWS = [("right", "Правый борт", "Side_Right"), ("left", "Левый борт", "Side_Left"),
         ("rear", "Корма", "Rear_Elevation"), ("front", "Перед", "Front_Elevation")]

W = 2560
CARD_X0, CARD_X1 = 60, 2500
CARD_H = 510
ROW_Y = [250 + i * 530 for i in range(4)]
H = ROW_Y[-1] + CARD_H + 90

img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)

# header
d.rectangle((0, 0, W, 214), fill=(250, 247, 241))
d.rectangle((0, 214, W, 218), fill=hex2rgb("#D79E3C"))
d.text((64, 44), "SHPITZ WOLF / PETSUN", font=F(FONT_DISPLAY, 30), fill=OCHRE)
d.text((62, 82), "Минималистичные раскраски — все стороны", font=F(FONT_DISPLAY, 60), fill=INK)
d.text((64, 162), "4 концепта × 4 стороны: правый и левый борта, корма, перед · только экстерьер · Camp",
       font=F(FONT_LIGHT, 27), fill=SOFT)

px = 1580
d.text((px, 48), "Палитра референса", font=F(FONT_SEMI, 22), fill=SOFT)
for i, (lab, hx) in enumerate(REF_PALETTE):
    x = px + i * 186
    rounded(d, (x, 86, x + 168, 144), 16, fill=hex2rgb(hx), outline=(212, 203, 188), width=2)
    d.text((x + 2, 152), f"{hx}  {lab}", font=F(FONT_REG, 17), fill=MUTED)

IMG = 424
for idx, s in enumerate(SCHEMES):
    cy = ROW_Y[idx]
    sh = Image.new("RGBA", (CARD_X1 - CARD_X0 + 40, CARD_H + 40), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.rounded_rectangle((14, 16, CARD_X1 - CARD_X0 + 26, CARD_H + 26), radius=34, fill=(74, 62, 44, 34))
    img.paste(Image.new("RGB", sh.size, PAPER), (CARD_X0 - 12, cy - 12))
    img.paste(sh, (CARD_X0 - 16, cy - 12), sh)
    rounded(d, (CARD_X0, cy, CARD_X1, cy + CARD_H), 30, fill=CARD, outline=HAIR, width=2)

    # ---------------- text column ----------------
    tx = CARD_X0 + 30
    d.text((tx, cy + 24), s["name"], font=F(FONT_DISPLAY, 44), fill=INK)
    d.text((tx, cy + 80), s["sub"], font=F(FONT_SEMI, 22), fill=OCHRE)
    df = F(FONT_REG, 21)
    lines = wrap(d, s["desc"], df, 590)
    ty = cy + 120
    for ln in lines[:5]:
        d.text((tx, ty), ln, font=df, fill=SOFT)
        ty += 29

    # swatches: 3 + 2
    sy = cy + CARD_H - 152
    sx0 = tx
    for i, (lab, hx) in enumerate(s["sw"]):
        col = i % 3
        row = i // 3
        sx = sx0 + col * 196
        yy = sy + row * 46
        rounded(d, (sx, yy, sx + 40, yy + 32), 9, fill=hex2rgb(hx), outline=(205, 196, 180), width=2)
        d.text((sx + 48, yy - 4), lab, font=F(FONT_SEMI, 17), fill=INK)
        d.text((sx + 48, yy + 16), hx, font=F(FONT_REG, 15), fill=MUTED)
    d.text((tx, cy + CARD_H - 44), s["note"], font=F(FONT_LIGHT, 18), fill=MUTED)

    # ---------------- 4 view thumbnails ----------------
    ix = CARD_X0 + 640
    for v_i, (vkey, vlabel, vcam) in enumerate(VIEWS):
        vx = ix + v_i * (IMG + 16)
        top = cy + 24
        fname = f"livery_{s['key']}.png" if vkey == "right" else f"livery_{s['key']}_{vkey}.png"
        pil = Image.open(LIV / fname).convert("RGB")
        if pil.width > pil.height:
            nh = round(IMG * pil.height / pil.width)
            pil = pil.resize((IMG, nh), Image.LANCZOS)
            box_top = top + (IMG - nh) // 2
        else:
            pil = pil.resize((IMG, IMG), Image.LANCZOS)
            box_top = top
        mask = Image.new("L", pil.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, pil.width - 1, pil.height - 1), radius=16, fill=255)
        img.paste(pil, (vx, box_top), mask)
        d.text((vx + 4, top + IMG + 10), vlabel, font=F(FONT_SEMI, 22), fill=INK)
        lw = d.textlength(vlabel, font=F(FONT_SEMI, 22))
        d.text((vx + 14 + lw, top + IMG + 13), f"· {vcam}", font=F(FONT_REG, 17), fill=MUTED)

# footer
fy = H - 54
d.line((64, fy - 16, W - 64, fy - 16), fill=HAIR, width=2)
d.text((64, fy - 4), "Все схемы — варианты окраски/графики; базовая модель в поставке остаётся в белом глянцевом исполнении. "
                     "Цвета свотчей — дизайнерские; рендер чуть теплее/светлее из-за студийного света и AgX.",
       font=F(FONT_LIGHT, 20), fill=MUTED)
d.text((W - 64 - 560, fy - 4), "Shpitz WOLF · Camp · 4 sides · Cycles", font=F(FONT_REG, 19), fill=MUTED)

img.save(OUT, optimize=True)
print("LIVERY_BOARD", OUT, img.size)
