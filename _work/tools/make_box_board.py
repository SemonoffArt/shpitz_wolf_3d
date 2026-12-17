"""Compose a before/after web board: GKA L500 box shown vs hidden on the drawbar."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"D:\7Art\shptz")
WEB = ROOT / "deliverables" / "web"
WORK = ROOT / "_work" / "test_shape"
FONTS = Path(r"C:\Windows\Fonts")

cells = [
    (WEB / "preview_box.png", "Кофр показан", "GKA L500 «Лось» + два кронштейна на дышле · кнопка «Кофр» активна"),
    (WORK / "final_box_off.png", "Кофр скрыт", "кнопка «Кофр» / клавиша B — дышло, сцепка, домкрат и ручник свободны"),
]
M, GAP, HEADER, CAP, CW, CH, R = 20, 20, 100, 56, 1200, 750, 18
W = M * 2 + CW * 2 + GAP
H = HEADER + CH + CAP + M + 8
paper = (243, 238, 227)
ink = (36, 46, 38)
muted = (112, 100, 82)
ochre = (166, 118, 34)
board = Image.new("RGB", (W, H), paper)
d = ImageDraw.Draw(board)
f_title = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 32)
f_sub = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 19)
f_cap = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 23)
f_cap2 = ImageFont.truetype(str(FONTS / "bahnschrift.ttf"), 17)
d.text((M + 10, M + 2), "GKA L500 «ЛОСЬ» НА ДЫШЛЕ ПРИЦЕПА", font=f_title, fill=ink)
d.text((W - M - 10, M + 16), "показать / скрыть в веб-просмотрщике · «Лесная поляна»", font=f_sub, fill=muted, anchor="ra")

for i, (path, title, sub) in enumerate(cells):
    x = M + i * (CW + GAP)
    y = HEADER
    im = Image.open(path).convert("RGB").resize((CW, CH), Image.LANCZOS)
    mask = Image.new("L", (CW, CH), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, CW - 1, CH - 1), radius=R, fill=255)
    board.paste(im, (x, y), mask)
    d.rounded_rectangle((x, y, x + CW - 1, y + CH - 1), radius=R, outline=(207, 196, 176), width=2)
    # caption strip: a state pill + two lines of text
    cy = y + CH + 14
    d.rounded_rectangle((x, cy, x + 205, cy + 34), radius=17, fill=(39, 58, 45) if i == 0 else (213, 203, 184))
    d.text((x + 18, cy + 6), title, font=f_cap, fill=(248, 241, 223) if i == 0 else (60, 62, 52))
    d.text((x + 222, cy + 8), sub, font=f_cap2, fill=muted)

out = WEB / "preview_box_toggle.png"
board.save(out, optimize=True)
print("WROTE", out, board.size, out.stat().st_size)
ref_dir = ROOT / "deliverables" / "refs"
ref_dir.mkdir(exist_ok=True)
ref = Image.open(ROOT / "_work" / "refs" / "gka_l500_box.png")
ref.save(ref_dir / "gka_l500_box_reference.png", optimize=True)
print("WROTE", ref_dir / "gka_l500_box_reference.png", ref.size)
