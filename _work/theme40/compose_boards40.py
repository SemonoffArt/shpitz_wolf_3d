"""Turn-40 evidence boards: right-flank photo calibration, themed table lid, rear reflectors, GROSS liveries."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\7Art\shptz")
WEB = ROOT / "deliverables" / "web"
QA = ROOT / "_work" / "test_shape" / "right40_browser"
REFS = ROOT / "deliverables" / "refs"
T40 = ROOT / "_work" / "theme40"
FONTS = Path(r"C:\Windows\Fonts")
PAGE, INK, MUTED, ACCENT, CARD = (243, 238, 227), (36, 46, 38), (108, 98, 80), (157, 100, 26), (236, 230, 217)


def font(sz, bold=False):
    return ImageFont.truetype(str(FONTS / ("bahnschrift.ttf" if not bold else "bahnschrift.ttf")), sz)


def wrap(d, text, f, maxw):
    out, cur = [], ""
    for w in text.split():
        trial = (cur + " " + w).strip()
        if d.textlength(trial, font=f) <= maxw:
            cur = trial
        else:
            out.append(cur); cur = w
    if cur:
        out.append(cur)
    return out


def rounded_paste(board, im, xy, radius=18):
    im = im.convert("RGB")
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=radius, fill=255)
    board.paste(im, xy, mask)


def fit(im, w, h):
    r = min(w / im.width, h / im.height)
    nw, nh = max(1, int(round(im.width * r))), max(1, int(round(im.height * r)))
    return im.resize((nw, nh), Image.LANCZOS)


def draw_header(d, W, title, sub, tag="актуальные web-кадры · 27.12.2026", M=44):
    d.text((M, M - 8), title, font=font(43), fill=INK)
    d.text((M, M + 56), sub, font=font(23), fill=MUTED)
    d.text((W - M, M + 4), tag, font=font(22), fill=ACCENT, anchor="ra")
    return M + 112


# ════════════════════════════════════════════════════════════════════════════
# 1. preview_right_side_fittings40.png  — photo map + new render + rear strip
# ════════════════════════════════════════════════════════════════════════════
W = 2400
M, GAP = 48, 28
board = Image.new("RGB", (W, 1900), PAGE)
d = ImageDraw.Draw(board)
y = draw_header(d, W,
    "SHPITZ / PETSUN — правый борт по фото заказчика и задние светоотражатели ×2",
    "Фото-калибровка 351,6 px/м (колесо Ø667 мм, ось x=1,385, задняя кромка x=0) · 56 новых объектов · WOLF + GROSS")

# — row 1: reference photo vs new WOLF white close render
colw = (W - 2 * M - GAP) // 2
y += 4
d.text((M, y), "ФОТО ЗАКАЗЧИКА · 1–4", font=font(22), fill=ACCENT)
d.text((M + colw + GAP, y), "НОВАЯ МОДЕЛЬ WOLF, белый заводской · те же места", font=font(22), fill=ACCENT)
y += 36
photo = Image.open(REFS / "user_right_side_numbered.png").convert("RGB")
pw, ph = colw, int(round(colw * photo.height / photo.width))
pfit = photo.resize((pw, ph), Image.LANCZOS)
rounded_paste(board, pfit, (M, y), 18)
d.rounded_rectangle((M, y, M + pw - 1, y + ph - 1), radius=18, outline=(207, 196, 176), width=2)

qa = Image.open(QA / "wolf_white_right.png").convert("RGB")
crop_box = (385, 300, 1133, 689)
rc = qa.crop(crop_box)
rw, rh = colw, int(round(colw * rc.height / rc.width))
rc = rc.resize((rw, rh), Image.LANCZOS)
rx0 = M + colw + GAP
rounded_paste(board, rc, (rx0, y), 18)
d.rounded_rectangle((rx0, y, rx0 + rw - 1, y + rh - 1), radius=18, outline=(207, 196, 176), width=2)
# numbered markers on the render (coordinates from the 1440x900 QA shot)
marks = [(665, 462, "1"), (470, 572, "2"), (895, 550, "3"), (781, 598, "4")]
for sx, sy, num in marks:
    px = rx0 + (sx - crop_box[0]) / (crop_box[2] - crop_box[0]) * rw
    py = y + (sy - crop_box[1]) / (crop_box[3] - crop_box[1]) * rh
    r = 27
    d.ellipse((px - r - 3, py - r - 3, px + r + 3, py + r + 3), fill=PAGE)
    d.ellipse((px - r, py - r, px + r, py + r), fill=ACCENT)
    d.text((px, py - 1), num, font=font(31), fill=(255, 250, 238), anchor="mm")
y += max(ph, rh) + 22
d.text((M, y), "1 — откидной столик (закрыт) · 2 — заливная горловина воды · 3 — душевой лючок с замком · 4 — воздухозаборник отопителя", font=font(23), fill=INK)
y += 58

# — row 2: four close-up tiles with dimensions
TILE_W = (W - 2 * M - 3 * 22) // 4
TILE_H = 300
d.text((M, y), "ЧЕТЫРЕ ЭЛЕМЕНТА · размеры и посадка", font=font(22), fill=ACCENT)
y += 38
tiles = [
    ("1 · Откидной столик", "820 × 440 мм, R60 · x 0,215–1,035 · z 0,865–1,305",
     "Белая рамка 40 мм, утопленная крышка 734 × 354 (на 9 мм), 3 петли снизу, 2 винта, утопленная клавиша-ручка.",
     (470, 368, 850, 575)),
    ("2 · Заливная горловина", "Ø114 мм (было Ø66) · x 0,155 · z 0,865",
     "Хром-обод 20 мм, 3 винта, сатиновая крышка Ø90, 6 радиальных прорезей, центральная втулка и шлиц.",
     (432, 528, 555, 640)),
    ("3 · Душевой лючок («лейка»)", "264 × 182 мм (было 220 × 168) · x 1,185 · z 0,858",
     "Белая рамка, светло-серая крышка 238 × 156, замок на крышке, 2 петли; до арки 38,8 мм, до столика 18 мм.",
     (830, 480, 978, 632)),
    ("4 · Воздухозаборник отопителя", "90 × 84 мм (было 80 × 70) · x 0,910 · z 0,798",
     "Белая рамка, тёмная ниша, 4 наклонные ламели, 4 винта; на 25 мм ниже столика и на 30 мм левее арки.",
     (738, 545, 822, 628)),
]
for i, (title, l2, desc, cb) in enumerate(tiles):
    x = M + i * (TILE_W + 22)
    bg = Image.new("RGB", (TILE_W, TILE_H), CARD)
    c = fit(qa.crop(cb), TILE_W - 18, TILE_H - 18)
    bg.paste(c, ((TILE_W - c.width) // 2, (TILE_H - c.height) // 2))
    rounded_paste(board, bg, (x, y), 18)
    d.rounded_rectangle((x, y, x + TILE_W - 1, y + TILE_H - 1), radius=18, outline=(207, 196, 176), width=2)
    d.text((x + 2, y + TILE_H + 12), title, font=font(27), fill=INK)
    d.text((x + 2, y + TILE_H + 46), l2, font=font(19), fill=ACCENT)
    for li, line in enumerate(wrap(d, desc, font(18), TILE_W - 6)[:3]):
        d.text((x + 2, y + TILE_H + 74 + li * 23), line, font=font(18), fill=MUTED)
y += TILE_H + 152

# — row 3: rear reflectors strip
d.line((M, y, W - M, y), fill=(210, 200, 182), width=2)
y += 26
d.text((M, y), "ЗАДНИЕ СВЕТООТРАЖАТЕЛИ · ровно ×2 (площадь ×4)", font=font(22), fill=ACCENT)
y += 36
rear = Image.open(QA / "wolf_white_rear.png").convert("RGB").crop((330, 390, 1110, 630))
rw2 = 1420
rh2 = int(round(rw2 * rear.height / rear.width))
rounded_paste(board, rear.resize((rw2, rh2), Image.LANCZOS), (M, y), 18)
d.rounded_rectangle((M, y, M + rw2 - 1, y + rh2 - 1), radius=18, outline=(207, 196, 176), width=2)
tx = M + rw2 + 40
ty = y + 4
bullets = [
    "Красные треугольники (подложка + линза + 3 хром-заклёпки) увеличены ровно вдвое относительно своих пивотов y=±0,515, z=0,990:",
    "• ширина 94,64 → 189,28 мм; высота 87,52 → 175,04 мм; центр z 0,99596 → 1,00192 м;",
    "• до заднего фонаря — 12,4 мм (зазор сохранён), до малого отражателя — 13,4 мм;",
    "Малый прямоугольный отражатель сдвинут к центру на 35 мм: центр y 0,400 → 0,365 (диапазон 0,323–0,407), z и размеры прежние;",
    "до площадки номера — 53,0 мм. Задние фонари, площадка и номер «2027 | 66 RUS» не менялись; WOLF и GROSS одинаково.",
]
for bi, line in enumerate(bullets):
    for li, ln in enumerate(wrap(d, line, font(21 if bi else 22), W - M - tx)[:3]):
        d.text((tx, ty), ln, font=font(21 if bi else 22), fill=INK if bi == 0 else MUTED)
        ty += 29
    ty += 7
board = board.crop((0, 0, W, y + rh2 + M))
out = WEB / "preview_right_side_fittings40.png"
board.save(out, optimize=True)
print("WROTE", out.name, board.size, out.stat().st_size)

# ════════════════════════════════════════════════════════════════════════════
# 2. preview_table_lid_themes40.png — theme only on the folding-table lid
# ════════════════════════════════════════════════════════════════════════════
W = 2400
M = 44
board = Image.new("RGB", (W, 1700), PAGE)
d = ImageDraw.Draw(board)
y = draw_header(d, W,
    "Тема — только на крышке откидного столика; каёмка остаётся белой",
    "Остальные новые элементы — заливная горловина, душевой лючок, воздухозаборник — темами не окрашиваются · 14 тем + заводской белый")
y += 6
COLS, GAPX, GAPY = 4, 22, 22
TW = (W - 2 * M - (COLS - 1) * GAPX) // COLS
CROP = (430, 352, 1012, 652)  # table + water + louver + shower in the 1440x900 QA close-up
IH = int(round(TW * (CROP[3] - CROP[1]) / (CROP[2] - CROP[0])))
CAP = 108
items = [
    ("white", "Заводской белый", "Крышка #E8E5DE, белая рамка; тема не применяется."),
    ("01_dune", "«Дюна»", "Солнце и дюны обрезаны точно по крышке; белая рамка поверх."),
    ("02_ochre", "«Охра»", "Охряная полоса темы проходит по верхнему краю крышки."),
    ("04_quiet", "«Тихий тауп»", "Крышка — тёмный тауп; сверху полоса песка z 1,240–1,262."),
    ("06_terracotta", "«Терракота»", "Крышка — цвет кузова; каёмка и фурнитура белые/хром."),
    ("07_slate", "«Сланец»", "Тёмно-синий низ на крышке; рамка остаётся белой."),
    ("09_sunset", "«Закат»", "Горы, снег и красные склоны обрезаны по крышке."),
    ("10_sail", "«Парус»", "Морские волны темы на крышке; каёмка белая, лейка/лючок белые."),
    ("11_fuji", "«Фудзи»", "Фудзи и снежные вершины на крышке; остальное — фон темы."),
    ("12_peaks", "«Хребет»", "Хребты, солнце и тёмные ели — только внутри крышки."),
    ("13_avant", "«Авангард»", "Чёрные лучи и красный круг обрезаны контуром крышки."),
    ("14_balloons", "«Полёт»", "В зоне крышки фигур нет — сплошной оливковый цвет темы."),
]
for i, (cid, title, sub) in enumerate(items):
    col, row = i % COLS, i // COLS
    x = M + col * (TW + GAPX)
    yy = y + row * (IH + CAP + GAPY)
    im = Image.open(QA / f"wolf_{cid}_right.png").convert("RGB").crop(CROP).resize((TW, IH), Image.LANCZOS)
    rounded_paste(board, im, (x, yy), 16)
    d.rounded_rectangle((x, yy, x + TW - 1, yy + IH - 1), radius=16, outline=(207, 196, 176), width=2)
    d.text((x + 2, yy + IH + 10), title, font=font(27), fill=INK)
    for li, line in enumerate(wrap(d, sub, font(18), TW - 6)[:2]):
        d.text((x + 2, yy + IH + 45 + li * 23), line, font=font(18), fill=MUTED)
rows = (len(items) + COLS - 1) // COLS
yend = y + rows * (IH + CAP + GAPY) + 10
d.text((M, yend), "Проверено: right_livery_qa.mjs — 6/6 (30 GLB: нейтральные материалы у всех деталей, кроме крышки; рисунок только внутри 730×350 мм вставки крышки) · right_fittings_browser_qa.mjs — 21/21 (WOLF + GROSS).", font=font(20), fill=MUTED)
board = board.crop((0, 0, W, yend + 64))
out = WEB / "preview_table_lid_themes40.png"
board.save(out, optimize=True)
print("WROTE", out.name, board.size, out.stat().st_size)
