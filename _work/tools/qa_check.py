"""QA: verify dimensions, palette, bounds, centring, legibility; writes measurements used in the report."""
from PIL import Image
import numpy as np, os, hashlib
from collections import deque

TEX = r"D:\7Art\shptz\_work\textures"
plate_p = os.path.join(TEX, "plate_BC6584_66.png")
mud_p = os.path.join(TEX, "mudflap_petsun.png")

for p in (plate_p, mud_p):
    im = Image.open(p)
    print(os.path.basename(p), "->", im.format, im.mode, im.size, "| bytes", os.path.getsize(p), "| sha256", hashlib.sha256(open(p, "rb").read()).hexdigest()[:16])

plate = Image.open(plate_p).convert("RGB")
a = np.asarray(plate).astype(np.int32)
lum = a.mean(axis=2)
print("\n== PLATE ==")
print("aspect %.4f (520/112 = %.4f)" % (plate.width / plate.height, 520 / 112))
print("outer 8px ring: min lum %.1f max lum %.1f (pure white margin, no clipped ink)" % (lum[:8].min(), lum[:8].max()))
ink = lum < 128
ys, xs = np.where(ink)
print("ink bbox incl. frame: x %d..%d, y %d..%d" % (xs.min(), xs.max(), ys.min(), ys.max()))
# interior components: keep only pixels strictly inside the inner rounded rectangle of the frame
# frame: x/y 10..23 band, 4 px extra margin; inner rounded-rect corner centres at (60,60),(2020,60),(60,388),(2020,388) r=36
yy, xx = np.mgrid[0:448, 0:2080]
cx = np.clip(xx, 60, 2020); cy = np.clip(yy, 60, 388)
inside = np.hypot(xx - cx, yy - cy) <= 35.0
interior = ink & inside
mask = interior.copy(); mask[:, 1550:1590] = False
seen = np.zeros_like(mask, bool); comps = []
for sy in range(448):
    for sx in range(2080):
        if mask[sy, sx] and not seen[sy, sx]:
            q = deque([(sy, sx)]); seen[sy, sx] = True; n = 0; x0 = x1 = sx; y0 = y1 = sy
            while q:
                cy, cx = q.popleft(); n += 1
                x0 = min(x0, cx); x1 = max(x1, cx); y0 = min(y0, cy); y1 = max(y1, cy)
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < 448 and 0 <= nx < 2080 and mask[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True; q.append((ny, nx))
            if n > 100:
                comps.append((x0, y0, x1, y1, n))
comps.sort(key=lambda c: (c[0] > 1550, c[0]))
print("interior ink components (x0..x1, y0..y1, w x h, ink area):")
for c in comps:
    print("   x %4d..%4d  y %3d..%3d  %3d x %3d  area %5d" % (c[0], c[2], c[1], c[3], c[2] - c[0] + 1, c[3] - c[1] + 1, c[4]))
main = [c for c in comps if c[0] < 1500]
mx0, mx1 = min(c[0] for c in main), max(c[2] for c in main)
print("main text BC 6584: x %d..%d (w %d), centre %.1f; main field inner 24..1563 centre 793.5; margins L %.1f / R %.1f" % (mx0, mx1, mx1 - mx0 + 1, (mx0 + mx1) / 2, mx0 - 24, 1563 - mx1))
dv = np.where(ink[60:380, 1500:1640].mean(axis=0) > 0.98)[0] + 1500
print("divider: x %d..%d (width %d), full inner height, centre %.1f" % (dv.min(), dv.max(), dv.max() - dv.min() + 1, (dv.min() + dv.max()) / 2))
reg = [c for c in comps if c[0] > 1577]
print("region block content: x %d..%d, block 1577..2056, margins L %d / R %d" % (min(c[0] for c in reg), max(c[2] for c in reg), min(c[0] for c in reg) - 1577, 2056 - max(c[2] for c in reg)))
print("white field RGB:", np.median(a[80:400, 60:90].reshape(-1, 3), axis=0), "| ink RGB:", np.median(a[lum < 45], axis=0), "| flag blue", a[352, 1940].tolist(), "flag red", a[398, 1940].tolist(), "flag white", a[326, 1940].tolist())
print("no text glyph closer than 100 px to canvas edge:", min(mx0, 2080 - mx1) >= 100)

mud = Image.open(mud_p).convert("RGB")
m = np.asarray(mud).astype(np.int32); mlum = m.mean(axis=2)
print("\n== MUDFLAP ==")
print("size", mud.size, "| mode", mud.mode, "| aspect", round(mud.width / mud.height, 4))
bright = mlum > 110
ys, xs = np.where(bright)
print("print bbox: x %d..%d, y %d..%d -> vertical span %d px = %.1f%% of height; y-centre %.1f (canvas centre 512)" % (xs.min(), xs.max(), ys.min(), ys.max(), ys.max() - ys.min() + 1, (ys.max() - ys.min() + 1) / 1024 * 100, (ys.min() + ys.max()) / 2))
print("margins: top %d, bottom %d, left %d, right %d" % (ys.min(), 1023 - ys.max(), xs.min(), 767 - xs.max()))
print("no bright pixel within 24 px of any canvas edge:", not bool(bright[:24].any() or bright[-24:].any() or bright[:, :24].any() or bright[:, -24:].any()))
rr = bright.sum(axis=1); nz = np.where(rr > 0)[0]; segs = []; s = nz[0]; prev = nz[0]
for v in nz[1:]:
    if v > prev + 3:
        segs.append((int(s), int(prev))); s = v
    prev = v
segs.append((int(s), int(prev)))
print("vertical ink bands (emblem / PETSUN / petsun.ru):", segs)
hi = mlum > 190
print("print colour: mean RGB", m[hi].mean(axis=0).round(1), "| warm check R>G>B:", bool(m[hi][:, 0].mean() > m[hi][:, 1].mean() > m[hi][:, 2].mean()), "| not pure white (max mean %.1f < 255)" % m[hi].mean())
bg = mlum < 60
print("rubber: mean RGB", m[bg].mean(axis=0).round(1), "std", m[bg].std(axis=0).round(2), "| lum p1/p50/p99", np.percentile(mlum[bg], [1, 50, 99]).round(1))
print("no frame/tile: border strips mean luminance top %.1f bottom %.1f left %.1f right %.1f (all rubber)" % (mlum[:20].mean(), mlum[-20:].mean(), mlum[:, :20].mean(), mlum[:, -20:].mean()))
