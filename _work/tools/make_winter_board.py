"""Compose the winter/summer default switch: two home-view web screenshots side by side."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\7Art\shptz")
WEB = ROOT / "deliverables" / "web"
FONTS = Path(r"C:\Windows\Fonts")

cells = [
    (WEB / "preview.png", "Зима — по умолчанию", "снег на ёлке и прицепе, гирлянды и банты на кемпере, ёлка с игрушками, подарки, снегопад"),
    (WEB / "preview_summer.png", "Лето — по переключателю", "зелёная поляна без снега и украшений; у костра остаётся простая зелёная ёлка"),
]
M, GAP, HEADER, CAP, CW, CH, R = 20, 20, 100, 74, 960, 600, 18
W = M * 2 + CW * 2 + GAP
H = HEADER + CH + CAP + M + 6
paper = (243, 238, 227)
ink = (36, 46, 38)
muted = (112, 100, 82)
board = Image.new("RGB", (W, H), paper)
d = ImageDraw.Draw(board)
f_title = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 32)
f_sub = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 19)
f_cap = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 24)
f_cap2 = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 17)
d.text((M + 10, M + 2), "ЗИМА / ЛЕТО — ПЕРЕКЛЮЧАТЕЛЬ СЕЗОНОВ", font=f_title, fill=ink)
d.text((W - M - 10, M + 16), "«Лесная поляна» · зимний новогодний режим включён по умолчанию", font=f_sub, fill=muted, anchor="ra")

for i, (path, title, sub) in enumerate(cells):
    x = M + i * (CW + GAP)
    y = HEADER
    im = Image.open(path).convert("RGB").resize((CW, CH), Image.LANCZOS)
    mask = Image.new("L", (CW, CH), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, CW - 1, CH - 1), radius=R, fill=255)
    board.paste(im, (x, y), mask)
    d.rounded_rectangle((x, y, x + CW - 1, y + CH - 1), radius=R, outline=(207, 196, 176), width=2)
    cy = y + CH + 14
    tw = d.textlength(title, font=f_cap)
    d.rounded_rectangle((x, cy, x + tw + 34, cy + 36), radius=18, fill=(35, 58, 76) if i == 0 else (39, 58, 45))
    d.text((x + 17, cy + 5), title, font=f_cap, fill=(248, 243, 233))
    d.text((x + 18, cy + 42), sub, font=f_cap2, fill=muted)

out = WEB / "preview_winter_summer.png"
board.save(out, optimize=True)
print("WROTE", out, board.size, out.stat().st_size)
