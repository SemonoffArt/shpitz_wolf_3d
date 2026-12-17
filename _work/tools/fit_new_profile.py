"""Fit smooth, compact profile tables (x_rear(z), x_front(z)) to the new drawing.

Outputs candidate arrays and an overlay image for visual verification.
"""
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage
from scipy.interpolate import UnivariateSpline, PchipInterpolator

im = Image.open(r'D:\7Art\shptz\_work\refs\user_side_profile_new.png').convert('RGB')
a = np.asarray(im)
white = a.mean(2) > 150
lab, n = ndimage.label(white)
counts = ndimage.sum(white, lab, range(1, n + 1))
body = lab == (1 + int(np.argmax(counts)))
ys, xs = np.where(body)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
SX = 3.100 / (x1 - x0)
SZ = 2.140 / (y1 - y0)
Y = np.arange(y0, y1 + 1)
raw_xm = np.array([np.where(body[y])[0].min() for y in Y], float)
raw_xM = np.array([np.where(body[y])[0].max() for y in Y], float)
Z = 2.470 - (Y - y0) * SZ
Xm = (raw_xm - x0) * SX
XM = (raw_xM - x0) * SX


def fit_curve(z, x, z_lo=None, z_hi=None, tol_px=0.55, tag=''):
    """Smoothing spline in z, then adaptive PCHIP knots. Returns knot z, x arrays."""
    order = np.argsort(z)
    z = z[order]
    x = x[order]
    if z_lo is not None:
        keep = z >= z_lo
        z, x = z[keep], x[keep]
    if z_hi is not None:
        keep = z <= z_hi
        z, x = z[keep], x[keep]
    n = len(z)
    # spline smoothing: ~tol_px horizontal pixel noise; scale by x pixel size
    s = n * (tol_px * SX) ** 2
    spl = UnivariateSpline(z, x, k=3, s=s, ext=0)
    zz = np.linspace(z.min(), z.max(), 4000)
    xx = spl(zz)
    # enforce physical bounds & monotonic sanity? keep spline results
    knots_z = [z.min(), z.max()]
    # seed key interior points
    for f in np.linspace(0.05, 0.95, 12):
        knots_z.append(z.min() + f * (z.max() - z.min()))
    knots_z = sorted(set(np.round(knots_z, 5)))
    for it in range(60):
        kz = np.array(knots_z)
        kx = np.interp(kz, zz, xx)
        pc = PchipInterpolator(kz, kx)
        err = np.abs(pc(zz) - xx)
        # error in horizontal pixels
        epx = err / SX
        mx = epx.max()
        if mx <= tol_px or len(knots_z) >= 150:
            break
        # add the worst location, plus a point at max error in other regions
        order_e = np.argsort(epx)[::-1]
        added = 0
        for idx in order_e:
            zc = zz[idx]
            if min(abs(zc - q) for q in knots_z) < 0.0025:
                continue
            knots_z.append(float(zc))
            added += 1
            if added >= 4:
                break
        knots_z = sorted(knots_z)
    kz = np.array(knots_z)
    kx = pc(kz) if False else np.interp(kz, zz, xx)
    pc = PchipInterpolator(kz, kx)
    epx = np.abs(pc(z) - x) / SX
    print(f'[{tag}] knots={len(kz)} spline->raw max={epx.max():.2f}px mean={epx.mean():.2f}px; spline range z {z.min():.4f}..{z.max():.4f}; x {kx.min():.4f}..{kx.max():.4f}')
    return kz, kx, pc, spl


# rear: rows y=18..454 (exclude the antialiased top row 17); z sorted ascending
m = (Y >= 18)
zr, xr = Z[m], Xm[m]
zrk, xrk, pcr, splr = fit_curve(zr, xr, tol_px=0.55, tag='rear')
# add exact roof top start (flat roof left end) from top row
xr_top = (raw_xm[0] - x0) * SX
zrk = np.append(zrk, 2.470)
xrk = np.append(xrk, xr_top)
# prepend exact bottom anchor
print('rear top start', xr_top)

# front: all rows 17..454
zf, xf = Z, XM
zfk, xfk, pcf, splf = fit_curve(zf, xf, tol_px=0.55, tag='front')
# force bottom anchor to raw and top
print('front bottom raw', XM[-1], 'spline', pcf(Z[-1]), 'top raw', XM[0], 'spline', pcf(Z[0]))

# Evaluate PCHIP incl extra endpoint against raw silhouette
for tag, kz, kx, xx, zz, pc0 in (('rear', zrk, xrk, Xm[m][np.argsort(Z[m])], Z[m], None), ('front', zfk, xfk, XM[np.argsort(Z)], Z, None)):
    pass
# simple error reports
pcr2 = PchipInterpolator(zrk, xrk)
epx_r = np.abs(pcr2(Z[m]) - Xm[m]) / SX
print('REAR final vs raw rows18..454: max %.2f px mean %.2f px' % (epx_r.max(), epx_r.mean()))
pcf2 = PchipInterpolator(zfk, xfk)
epx_f = np.abs(pcf2(Z) - XM) / SX
print('FRONT final vs raw rows17..454: max %.2f px mean %.2f px' % (epx_f.max(), epx_f.mean()))
# where max
i = int(np.argmax(epx_r)); print(' rear worst row', Y[m][i], 'z', round(float(Z[m][i]), 3), 'raw', round(float(Xm[m][i]), 3), 'fit', round(float(pcr2(float(Z[m][i]))), 3), 'errpx', round(float(epx_r[i]), 2))
i = int(np.argmax(epx_f)); print(' front worst row', Y[i], 'z', round(float(Z[i]), 3), 'raw', round(float(XM[i]), 3), 'fit', round(float(pcf2(float(Z[i]))), 3), 'errpx', round(float(epx_f[i]), 2))
# top 6 worst rear/front
for tag, err, Zarr, Xarr, pc, rows in (('rear', epx_r, Z[m], Xm[m], pcr2, Y[m]), ('front', epx_f, Z, XM, pcf2, Y)):
    idx = np.argsort(err)[-8:][::-1]
    print(tag, 'worst:', [(int(rows[k]), round(float(Zarr[k]), 3), round(float(err[k]), 2)) for k in idx])

# Print tables compactly
def fmt(name, z, x):
    print(f'\n{name}_Z = [' + ', '.join(f'{v:.4f}' for v in z) + ']')
    print(f'{name}_X = [' + ', '.join(f'{v:.3f}' for v in x) + ']')

fmt('XR', zrk, xrk)
fmt('XF', zfk, xfk)

# Overlay: drawing silhouette boundary + fitted curves, scaled 2x for clarity
S = 2
out = Image.new('RGB', (im.width * S, im.height * S), (0, 0, 0))
draw = ImageDraw.Draw(out)
# background drawing dimmed
arr = (np.asarray(im.convert('RGB')).astype(np.float32) * 0.35 + np.array([0, 40, 60]) * 0.25).clip(0, 255).astype(np.uint8)
out = Image.fromarray(arr).resize((im.width * S, im.height * S), Image.LANCZOS)
draw = ImageDraw.Draw(out)
def px(x, z):
    return ((x0 + x / SX) * S, (y0 + (2.470 - z) / SZ) * S)
# draw raw boundary points
for yy, xxm, xxM in zip(Y, Xm, XM):
    draw.point(px(xxm, 2.470 - (yy - y0) * SZ), fill=(255, 80, 80))
    draw.point(px(xxM, 2.470 - (yy - y0) * SZ), fill=(255, 80, 80))
# fitted curves
zs = np.linspace(0.330, 2.470, 1200)
pts_r = [px(float(pcr2(z)), z) for z in zs]
pts_f = [px(float(pcf2(z)), z) for z in zs]
draw.line(pts_r, fill=(0, 255, 120), width=1)
draw.line(pts_f, fill=(0, 255, 120), width=1)
# knots
for z, x in zip(zrk, xrk):
    X, Yp = px(x, z); draw.ellipse((X - 3, Yp - 3, X + 3, Yp + 3), outline=(255, 255, 0))
for z, x in zip(zfk, xfk):
    X, Yp = px(x, z); draw.ellipse((X - 3, Yp - 3, X + 3, Yp + 3), outline=(0, 200, 255))
out.save(r'D:\7Art\shptz\_work\refs\new_profile_fit_overlay.png')
# save candidate
np.savez(r'D:\7Art\shptz\_work\new_profile_tables.npz', zr=zrk, xr=xrk, zf=zfk, xf=xfk)
print('\nsaved overlay and candidate tables')
