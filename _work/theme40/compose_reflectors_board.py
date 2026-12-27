"""Preview board: rear red triangle reflectors before/after turn 40 (same Dune WOLF rear framing)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\7Art\shptz")
WEB = ROOT / "deliverables" / "web"
T40 = ROOT / "_work" / "theme40"
FONTS = Path(r"C:\Windows\Fonts")
PAGE, INK, MUTED, ACCENT, CARD = (243, 238, 227), (36, 46, 38), (108, 98, 80), (157, 100, 26), (236, 230, 217)


def font(sz):
    return ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), sz)


def wrap(d, text, f, maxw):
    out, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= maxw:
            cur = t
        else:
            out.append(cur); cur = w
    if cur:
        out.append(cur)
    return out


def rp(board, im, xy, radius=18):
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=radius, fill=255)
    board.paste(im.convert("RGB"), xy, mask)


W, M, GAP = 2400, 44, 26
board = Image.new("RGB", (W, 1780), PAGE)
d = ImageDraw.Draw(board)
d.text((M, M - 6), "Задние красные светоотражатели — ровно ×2 (площадь ×4)", font=font(46), fill=INK)
d.text((M, M + 60), "WOLF + GROSS · те же пивоты y=±0,515, z=0,990 · подложка + красная линза + 3 хром-заклёпки масштабируются вместе · малый отражатель сдвинут к центру на 35 мм", font=font(23), fill=MUTED)
d.text((W - M, M + 8), "«Дюна» WOLF, одинаковая камера · до / после", font=font(22), fill=ACCENT, anchor="ra")
y = M + 116

old = Image.open(T40 / "old_dune_rear.png").convert("RGB")
new = Image.open(WEB / "preview_theme_dune_rear.png").convert("RGB")
CW = (W - 2 * M - GAP) // 2
CB = (330, 490, 1110, 675)
CH = int(round(CW * (CB[3] - CB[1]) / (CB[2] - CB[0])))
for i, (im, title, col) in enumerate(((old, "БЫЛО · треугольники 94,64 × 87,52 мм", MUTED), (new, "СТАЛО · 189,28 × 175,04 мм (×2,000; площадь ×4)", ACCENT))):
    x = M + i * (CW + GAP)
    rp(board, im.crop(CB).resize((CW, CH), Image.LANCZOS), (x, y), 18)
    d.rounded_rectangle((x, y, x + CW - 1, y + CH - 1), radius=18, outline=(207, 196, 176), width=2)
    d.text((x + 2, y + CH + 10), title, font=font(27), fill=col)
y += CH + 54

# zoomed left-side comparison
d.text((M, y), "КРУПНЕЕ · левый треугольник и малый прямоугольный отражатель", font=font(22), fill=ACCENT)
y += 38
ZO = (350, 505, 625, 655)
ZW = 560
ZH = int(round(ZW * (ZO[3] - ZO[1]) / (ZO[2] - ZO[0])))
for i, (im, label) in enumerate(((old, "БЫЛО: малый отражатель y-центр 0,400"), (new, "СТАЛО: треугольник ×2, малый отражатель y-центр 0,365"))):
    x = M + i * (ZW + 24)
    rp(board, im.crop(ZO).resize((ZW, ZH), Image.LANCZOS), (x, y), 16)
    d.rounded_rectangle((x, y, x + ZW - 1, y + ZH - 1), radius=16, outline=(207, 196, 176), width=2)
    d.text((x + 2, y + ZH + 8), label, font=font(21), fill=INK)

# right text block: measured table
tx = M + 2 * (ZW + 24) + 36
ty = y + 4
d.text((tx, ty), "ИЗМЕРЕНО (WOLF = GROSS)", font=font(22), fill=ACCENT)
ty += 34
rows = [
    ("параметр", "было", "стало"),
    ("размах по ширине (Y)", "94,64 мм", "189,28 мм"),
    ("размах по высоте (Z)", "87,52 мм", "175,04 мм"),
    ("центр Z", "0,99596 м", "1,00192 м"),
    ("bbox L / R по Y", "0,4677…0,5623", "0,4204…0,6096"),
    ("bbox Z", "0,9522…1,0397", "0,9144…1,0894"),
    ("зазор до фонаря", "29,9 мм*", "12,4 мм"),
    ("малый отражатель: центр Y", "0,400 м", "0,365 м"),
    ("зазор малый – треугольник", "—", "13,4 мм"),
    ("зазор площадка – малый", "—", "53,0 мм"),
]
colx = [tx, tx + 355, tx + 555]
for ri, row in enumerate(rows):
    yy = ty + ri * 33
    if ri == 0:
        d.line((tx, yy + 29, tx + 770, yy + 29), fill=(180, 168, 148), width=2)
    for ci, cell in enumerate(row):
        d.text((colx[ci], yy), cell, font=font(23 if ri == 0 else 22), fill=INK if ri == 0 or ci == 2 else MUTED)
ty += len(rows) * 33 + 16
for line in wrap(d, "* Зазор «до фонаря» = от края красного треугольника до кромки корпуса заднего фонаря; после увеличения треугольник остаётся в пределах штатного места, не касается фонаря и не перекрывает площадку номера. Правый треугольник и правый фонарь симметричны левым.", font(20), 770):
    d.text((tx, ty), line, font=font(20), fill=MUTED); ty += 25

H = max(y + ZH + 80, ty + 20) + 10
board = board.crop((0, 0, W, H))
out = WEB / "preview_rear_reflectors40.png"
board.save(out, optimize=True)
print("WROTE", out.name, board.size, out.stat().st_size)
