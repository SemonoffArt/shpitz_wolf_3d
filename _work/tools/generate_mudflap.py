"""Generate mudflap_petsun.png -- portrait albedo map for the rear mudflap of the Shpitz WOLF camper.
768 x 1024 px.  Black rubber with very subtle texture / dust + warm-white Petsun branding:
a stylised S-monogram (vector redraw of the brand's official sign), a tracked Playfair Display
wordmark "PETSUN" and a small geometric "petsun.ru".

Pure Pillow + numpy; all graphics rendered from vectors/fonts with supersampling.
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from petsun_mark_vector import render_mark_mask

OUT = r"D:\7Art\shptz\_work\textures\mudflap_petsun.png"
HERE = os.path.dirname(os.path.abspath(__file__))
PLAYFAIR = os.path.join(HERE, "fonts", "PlayfairDisplay.ttf")
MANROPE = os.path.join(HERE, "fonts", "Manrope.ttf")

W, H = 768, 1024
PRINT_RGB = np.array([238.0, 232.0, 219.0], dtype=np.float32)   # warm ivory white, not pure #fff
RNG = np.random.default_rng(20261217)


# ===========================================================================================
# helpers
# ===========================================================================================
def gauss_blur(arr, radius):
    """Separable Gaussian blur for a 2-D float32 array (reflect padding)."""
    arr = np.asarray(arr, dtype=np.float32)
    if radius <= 0:
        return arr.copy()
    r = max(1, int(round(radius * 3.0)))
    x = np.arange(-r, r + 1, dtype=np.float32)
    k = np.exp(-0.5 * (x / radius) ** 2)
    k /= k.sum()
    a = np.pad(arr, ((r, r), (0, 0)), mode="reflect")
    out = np.zeros_like(arr, dtype=np.float32)
    for i, w in enumerate(k):
        out += w * a[i:i + arr.shape[0], :]
    a = np.pad(out, ((0, 0), (r, r)), mode="reflect")
    out2 = np.zeros_like(arr, dtype=np.float32)
    for i, w in enumerate(k):
        out2 += w * a[:, i:i + arr.shape[1]]
    return out2


def smooth_noise(rng, w, h, cells_x, cells_y):
    """Zero-mean, unit-std smooth value noise: bicubic upsample of a coarse normal grid."""
    base = rng.standard_normal((cells_y, cells_x)).astype(np.float32)
    im = Image.fromarray(base, mode="F").resize((w, h), Image.BICUBIC)
    a = np.array(im, dtype=np.float32)
    a -= a.mean()
    a /= (a.std() + 1e-6)
    return a


def paste_mask_max(dst, src, x, y):
    """Max-composite an L mask onto an L canvas at integer (x, y)."""
    x, y = int(round(x)), int(round(y))
    w, h = src.size
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(dst.width, x + w), min(dst.height, y + h)
    if x1 <= x0 or y1 <= y0:
        return
    region = np.asarray(dst.crop((x0, y0, x1, y1))).astype(np.float32)
    src_a = np.asarray(src.crop((x0 - x, y0 - y, x1 - x, y1 - y))).astype(np.float32)
    merged = np.maximum(region, src_a).astype(np.uint8)
    dst.paste(Image.fromarray(merged, "L"), (x0, y0))


# ===========================================================================================
# 1) rubber background
# ===========================================================================================
def make_rubber():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx = (xx / (W - 1)) * 2 - 1
    ny = (yy / (H - 1)) * 2 - 1
    edge = np.maximum(np.abs(nx), np.abs(ny) * 0.94)
    edge_fall = np.clip((edge - 0.55) / 0.45, 0, 1) ** 2

    # multi-scale variation -- deliberately gentle ("очень слабая фактура")
    n_big = smooth_noise(RNG, W, H, 5, 7)
    n_med = smooth_noise(RNG, W, H, 20, 27)
    n_fine = smooth_noise(RNG, W, H, 96, 128)
    grain = gauss_blur(RNG.standard_normal((H, W)).astype(np.float32), 0.6)
    grain /= grain.std() + 1e-6

    # faint horizontal rubber-sheet drawing streaks
    streak_base = RNG.standard_normal((H, 22)).astype(np.float32)
    streak = np.asarray(Image.fromarray(streak_base, mode="F").resize((W, H), Image.BICUBIC), dtype=np.float32)
    streak = gauss_blur(streak, 1.6)
    streak = (streak - streak.mean()) / (streak.std() + 1e-6)

    L = 24.8 + 0.85 * n_big + 0.80 * n_med + 0.80 * n_fine + 1.05 * grain + 0.36 * streak
    L *= (1.0 - 0.085 * edge_fall)          # very soft edge falloff

    rubber = np.zeros((H, W, 3), dtype=np.float32)
    rubber[..., 0] = L - 0.55 + 0.30 * n_med
    rubber[..., 1] = L - 0.05 + 0.18 * n_fine
    rubber[..., 2] = L + 0.85 + 0.22 * n_big

    # ---------- very light dust film (patchy, slightly heavier toward the bottom) ---------------
    dn1 = smooth_noise(RNG, W, H, 9, 12)
    dn2 = smooth_noise(RNG, W, H, 38, 50)
    dn3 = smooth_noise(RNG, W, H, 120, 160)
    bottom_bias = np.clip((ny - 0.10) / 0.90, 0, 1)
    dust_raw = 0.48 * dn1 + 0.52 * dn2 + 0.16 * dn3 + 0.52 * bottom_bias + 0.30 * edge_fall
    dust = np.clip((dust_raw - 0.82) / 1.25, 0, 1) ** 1.35 * 0.048     # max ~5 % dust tint
    dust_col = np.array([148.0, 143.0, 133.0], dtype=np.float32)
    rubber = rubber * (1 - dust[..., None]) + dust_col * dust[..., None]

    # ---------- sparse, tiny, soft dust specks ----------------------------------------------------
    speck = Image.new("L", (W, H), 0)
    sd = ImageDraw.Draw(speck)
    for _ in range(900):
        x = RNG.uniform(4, W - 4); y = RNG.uniform(0, H)
        prob = 0.10 + 0.34 * (y / H) + 0.24 * abs(x / W - 0.5) * 2
        if RNG.random() > prob:
            continue
        r = RNG.uniform(0.4, 1.25)
        v = int(RNG.uniform(14, 52))
        sd.ellipse((x - r, y - r, x + r, y + r), fill=v)
    speck = np.asarray(speck.filter(ImageFilter.GaussianBlur(0.55)), dtype=np.float32) / 255.0
    dust_speck_col = np.array([160.0, 154.0, 142.0], dtype=np.float32)
    a = np.clip(speck * 0.70, 0, 1)[..., None]
    rubber = rubber * (1 - a) + dust_speck_col * a

    # ---------- a few barely visible scuffs on the rubber -------------------------------------------
    scuff = Image.new("L", (W, H), 0)
    sc = ImageDraw.Draw(scuff)
    for _ in range(34):
        x = RNG.uniform(20, W - 20); y = RNG.uniform(40, H - 40)
        ang = RNG.normal(-math.pi / 2, 0.38)
        ln = RNG.uniform(18, 120)
        x2 = x + math.cos(ang) * ln; y2 = y + math.sin(ang) * ln
        sc.line((x, y, x2, y2), fill=int(RNG.uniform(10, 34)), width=1)
    scuff = np.asarray(scuff.filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255.0
    a = scuff[..., None] * 0.70
    rubber = rubber * (1 - a) + dust_speck_col * a
    return np.clip(rubber, 0, 255)


# ===========================================================================================
# 2) wordmarks
# ===========================================================================================
def build_petsun(cap_px, tracking_em, ss):
    """Playfair Display Bold 'PETSUN' with tracking.  Returns an L mask at ss x final size
    (cap height = cap_px, ink width per natural advances + tracking), plus metrics."""
    font_size = 1800
    font = ImageFont.truetype(PLAYFAIR, font_size)
    font.set_variation_by_name("Bold")
    d = ImageDraw.Draw(Image.new("L", (4, 4)))
    bbP = d.textbbox((0, 0), "P", font=font)
    cap_hi = bbP[3] - bbP[1]
    hi = cap_px * ss * 2.0                     # render at 2x the supersampled size for clean downscale
    fs = int(round(font_size * hi / cap_hi))
    font = ImageFont.truetype(PLAYFAIR, fs)
    font.set_variation_by_name("Bold")
    asc, desc = font.getmetrics()
    tracking = tracking_em * fs
    dd = ImageDraw.Draw(Image.new("L", (4, 4)))
    adv = [dd.textlength(c, font=font) for c in "PETSUN"]
    ink = [dd.textbbox((0, 0), c, font=font) for c in "PETSUN"]
    left = ink[0][0]
    xx = 0.0
    right = 0.0
    for a_, b_ in zip(adv, ink):
        right = max(right, xx + b_[2])
        xx += a_ + tracking
    pad = 40
    img = Image.new("L", (int(math.ceil(right - left)) + 2 * pad, asc + desc + 2 * pad), 0)
    di = ImageDraw.Draw(img)
    xx = 0.0
    for c, a_ in zip("PETSUN", adv):
        di.text((pad + xx - left, pad), c, font=font, fill=255)
        xx += a_ + tracking
    a = np.asarray(img)
    ys, xs = np.where(a > 0)
    img = img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    # scale so that cap height -> cap_px * ss
    k = (cap_px * ss) / hi
    tw = int(round(img.width * k)); th = int(round(img.height * k))
    mask = img.resize((tw, th), Image.LANCZOS)
    return mask, {"width": tw / ss, "height": th / ss, "tracking_px": tracking / fs * cap_px, "cap": cap_px}


def build_url(width_px, ss):
    """Manrope ExtraBold 'petsun.ru' with light tracking, fitted to width_px final."""
    fs = 1700
    font = ImageFont.truetype(MANROPE, fs)
    font.set_variation_by_name("ExtraBold")
    tracking = 0.030 * fs
    dd = ImageDraw.Draw(Image.new("L", (4, 4)))
    adv = [dd.textlength(c, font=font) for c in "petsun.ru"]
    ink = [dd.textbbox((0, 0), c, font=font) for c in "petsun.ru"]
    left = ink[0][0]
    xx = 0.0; right = 0.0
    for a_, b_ in zip(adv, ink):
        right = max(right, xx + b_[2]); xx += a_ + tracking
    pad = 40
    img = Image.new("L", (int(math.ceil(right - left)) + 2 * pad, fs * 2), 0)
    di = ImageDraw.Draw(img)
    xx = 0.0
    for c, a_ in zip("petsun.ru", adv):
        di.text((pad + xx - left, 30), c, font=font, fill=255)
        xx += a_ + tracking
    a = np.asarray(img)
    ys, xs = np.where(a > 0)
    img = img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    # crop to ink bbox; fit to width_px * ss preserving aspect
    tw = width_px * ss
    th = int(round(img.height * tw / img.width))
    mask = img.resize((tw, th), Image.LANCZOS)
    return mask, {"width": tw / ss, "height": th / ss}


# ===========================================================================================
# 3) composition
# ===========================================================================================
def build():
    SS = 3
    rubber = make_rubber()

    # ---- layout parameters (final px) ----
    EMBLEM_H = 470
    CAP_H = 94
    TRACKING_EM = 0.075
    URL_W = 300
    GAP1 = 46      # emblem ink -> PETSUN ink
    GAP2 = 30      # PETSUN ink -> petsun.ru ink

    # ---- render masks at SS x ----
    emblem = render_mark_mask(EMBLEM_H * SS, supersample=2, pad=0)
    emblem_w, emblem_h = emblem.width // SS, emblem.height // SS
    petsun, m_p = build_petsun(CAP_H, TRACKING_EM, SS)
    url, m_u = build_url(URL_W, SS)
    petsun_w, petsun_h = petsun.width // SS, petsun.height // SS
    url_w, url_h = url.width // SS, url.height // SS

    total = emblem_h + GAP1 + petsun_h + GAP2 + url_h
    top = (H - total) // 2
    y_em = top
    y_ps = y_em + emblem_h + GAP1
    y_url = y_ps + petsun_h + GAP2
    x_em = (W - emblem_w) // 2
    x_ps = (W - petsun_w) // 2
    x_url = (W - url_w) // 2
    print(f"emblem   : {emblem_w} x {emblem_h}  at ({x_em}, {y_em})")
    print(f"PETSUN   : {petsun_w} x {petsun_h}  at ({x_ps}, {y_ps})  [cap {CAP_H}, tracking {m_p['tracking_px']:.1f}px = {TRACKING_EM}em]")
    print(f"petsun.ru: {url_w} x {url_h}  at ({x_url}, {y_url})")
    print(f"block    : y {top}..{top + total} = {total}px = {total / H * 100:.1f}% of height; margins top {top}, bottom {H - top - total}; side margins emblem {x_em}, PETSUN {x_ps}")

    big = Image.new("L", (W * SS, H * SS), 0)
    paste_mask_max(big, emblem, x_em * SS, y_em * SS)
    paste_mask_max(big, petsun, x_ps * SS, y_ps * SS)
    paste_mask_max(big, url, x_url * SS, y_url * SS)
    cov = big.resize((W, H), Image.LANCZOS)
    cov_a = np.asarray(cov, dtype=np.float32) / 255.0

    # ---- printed ink: warm ivory with gentle, non-distracting wear ----
    n_wear = smooth_noise(RNG, W, H, 26, 34)
    n_finep = smooth_noise(RNG, W, H, 140, 180)
    grain_p = gauss_blur(RNG.standard_normal((H, W)).astype(np.float32), 0.6)
    grain_p /= grain_p.std() + 1e-6

    # opacity: slightly uneven ink film (screen-print / heat-transfer look); still opaque & legible
    opacity = 0.976 + 0.018 * np.clip(0.5 + 0.5 * (0.6 * n_wear + 0.4 * n_finep), 0, 1)
    # sparse tiny worn pin-holes on the print (barely visible)
    hole = Image.new("L", (W, H), 0)
    hd = ImageDraw.Draw(hole)
    for _ in range(240):
        x = RNG.uniform(60, W - 60); y = RNG.uniform(130, H - 130)
        r = RNG.uniform(0.35, 1.15)
        hd.ellipse((x - r, y - r, x + r, y + r), fill=int(RNG.uniform(25, 90)))
    hole = np.asarray(hole.filter(ImageFilter.GaussianBlur(0.6)), dtype=np.float32) / 255.0
    opacity *= (1.0 - 0.20 * hole)
    alpha = np.clip(cov_a * opacity, 0, 1)[..., None]

    tone = 1.0 + 0.007 * n_finep + 0.006 * n_wear + 0.008 * grain_p
    print_col = PRINT_RGB[None, None, :] * tone[..., None]
    warm = 1.0 + 0.006 * np.clip(-n_wear, -1, 2)
    print_col[..., 0] *= warm
    print_col[..., 2] /= warm
    print_col = np.clip(print_col, 0, 255)

    out = rubber * (1 - alpha) + print_col * alpha
    out = np.clip(out, 0, 255)
    img = Image.fromarray(np.round(out).astype(np.uint8), "RGB")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print("saved", OUT, img.size, img.mode)
    return img


if __name__ == "__main__":
    build()
