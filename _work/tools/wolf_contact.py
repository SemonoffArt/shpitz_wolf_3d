from PIL import Image, ImageDraw
from pathlib import Path

p = Path(r'D:\7Art\shptz\_work\site\wolf')
out = Path(r'D:\7Art\shptz\_work\site\wolf_jpg')
out.mkdir(exist_ok=True)
fs = sorted(p.glob('*.webp'))
for f in fs:
    Image.open(f).convert('RGB').save(out / (f.stem + '.jpg'), quality=92)
for batch in range(0, len(fs), 9):
    chunk = fs[batch:batch + 9]
    W, H, cols = 480, 360, 3
    rows = (len(chunk) + 2) // 3
    sh = Image.new('RGB', (W * cols, (H + 28) * rows), (20, 20, 20))
    d = ImageDraw.Draw(sh)
    for i, f in enumerate(chunk):
        im = Image.open(f).convert('RGB')
        im.thumbnail((W, H))
        x = (i % cols) * W + (W - im.width) // 2
        y = (i // cols) * (H + 28) + (H - im.height) // 2
        sh.paste(im, (x, y))
        d.text(((i % cols) * W + 8, (i // cols) * (H + 28) + H + 4), f.stem, fill=(255, 255, 255))
    sh.save(Path(r'D:\7Art\shptz\_work\site') / f'wolf_contact_{batch//9+1}.jpg', quality=92)
print('done')
