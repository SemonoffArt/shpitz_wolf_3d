"""Compose the ten web-only livery concepts (fresh web screenshots) into a 2x5 board."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\7Art\shptz")
WORK = ROOT / "_work" / "test_shape"
OUT = ROOT / "deliverables" / "web" / "preview_new_liveries.png"
FONTS = Path(r"C:\Windows\Fonts")

cells = [
    ("05_sage", "Шалфей", "Sage & Oat"),
    ("06_terracotta", "Терракота", "Terracotta Sun"),
    ("07_slate", "Сланец", "Mist & Slate"),
    ("08_bordeaux", "Бордо", "Bordeaux & Brass"),
    ("09_sunset", "Закат", "Sunset Ridge"),
    ("10_sail", "Парус", "Sail & Still"),
    ("11_fuji", "Фудзи", "Fuji & Bloom"),
    ("12_peaks", "Хребет", "Layered Peaks"),
    ("13_avant", "Авангард", "Constructivist Print"),
    ("14_balloons", "Полёт", "Balloon Study"),
]
M, GAP, HEADER = 20, 20, 62
CW, CH, R = 1200, 750, 18
COLS = 2
ROWS = (len(cells) + COLS - 1) // COLS
W = M * 2 + CW * 2 + GAP
H = M + HEADER + 8 + CH * ROWS + GAP * (ROWS - 1) + M
paper = (243, 238, 227)
ink = (36, 46, 38)
accent = (157, 100, 26)
muted = (112, 100, 82)

board = Image.new("RGB", (W, H), paper)
d = ImageDraw.Draw(board)
f_title = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 32)
f_sub = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 19)
f_cap = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 21)
d.text((M + 10, M + 2), "SHPITZ WOLF / PETSUN · ВЕБ-КАТАЛОГ РАСКРАСОК", font=f_title, fill=ink)
d.text((W - M - 10, M + 16), "новые концепты 05–14 · «Лесная поляна» · 15 вариантов в вебе", font=f_sub, fill=muted, anchor="ra")

for i, (key, ru, en) in enumerate(cells):
    col, row = i % COLS, i // COLS
    x = M + col * (CW + GAP)
    y = M + HEADER + 8 + row * (CH + GAP)
    im = Image.open(WORK / f"gallery_{key}.png").convert("RGB").resize((CW, CH), Image.LANCZOS)
    mask = Image.new("L", (CW, CH), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, CW - 1, CH - 1), radius=R, fill=255)
    board.paste(im, (x, y), mask)
    # thin warm outline so light UI cards stay separated from the paper frame
    d.rounded_rectangle((x, y, x + CW - 1, y + CH - 1), radius=R, outline=(207, 196, 176), width=2)

OUT.parent.mkdir(parents=True, exist_ok=True)
board.save(OUT, optimize=True)
print("WROTE", OUT, board.size, OUT.stat().st_size)
