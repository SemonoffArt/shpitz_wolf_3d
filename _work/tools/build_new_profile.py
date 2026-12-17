"""Build clean, smooth profile tables for the new side drawing and verify fit."""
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

# ---- smoothing splines
m = Y >= 18
zr, xr = Z[m][::-1], Xm[m][::-1]
splr = UnivariateSpline(zr, xr, k=3, s=len(zr) * (0.70 * SX) ** 2, ext=0)
zf, xf = Z[::-1], XM[::-1]
splf = UnivariateSpline(zf, xf, k=3, s=len(zf) * (0.70 * SX) ** 2, ext=0)

ZR = [0.330, 0.335, 0.340, 0.345, 0.350, 0.355, 0.360, 0.365, 0.370, 0.378, 0.386,
      0.394, 0.402, 0.412, 0.422, 0.432, 0.444, 0.456, 0.468, 0.480, 0.494, 0.508,
      0.524, 0.540, 0.558, 0.578, 0.600, 0.624, 0.650, 0.678, 0.708, 0.742, 0.778,
      0.816, 0.858, 0.898, 0.930, 0.970, 1.020, 1.100, 1.250, 1.400, 1.550, 1.700,
      1.820, 1.900, 1.950, 1.985, 2.030, 2.080, 2.130, 2.180, 2.230, 2.280, 2.320,
      2.360, 2.395, 2.420, 2.440, 2.452, 2.461, 2.465, 2.470]
XR = np.array([float(splr(z)) for z in ZR])
XR[(np.array(ZR) >= 0.898) & (np.array(ZR) <= 1.985)] = 0.0
XR = np.clip(XR, 0.0, None)
XR[0] = 0.989
XR[-4] = 0.374       # 2.452
XR[-3] = 0.452       # 2.461
XR[-2] = 0.452       # 2.465
XR[-1] = 1.193       # roof flat starts (row 17)

ZF = [0.330, 0.335, 0.340, 0.345, 0.350, 0.355, 0.360, 0.365, 0.370, 0.378, 0.386,
      0.394, 0.402, 0.412, 0.422, 0.432, 0.444, 0.456, 0.468, 0.480, 0.494, 0.508,
      0.524, 0.540, 0.558, 0.578, 0.600, 0.624, 0.650, 0.678, 0.700, 0.720, 0.742,
      0.766, 0.790, 0.815, 0.840, 0.865, 0.890, 0.920, 0.950, 0.985, 1.020, 1.060,
      1.100, 1.160, 1.240, 1.340, 1.450, 1.560, 1.670, 1.770, 1.850, 1.910, 1.955,
      1.985, 2.010, 2.035, 2.065, 2.095, 2.130, 2.170, 2.210, 2.250, 2.290, 2.330,
      2.370, 2.405, 2.435, 2.455, 2.465, 2.470]
XF = np.array([float(splf(z)) for z in ZF])
# smooth hand-checked nose outline (x_front max exactly 3.100 at z~0.72-0.74)
nose = {0.600: 3.081, 0.624: 3.084, 0.650: 3.087, 0.678: 3.092, 0.700: 3.096, 0.720: 3.099,
        0.742: 3.100, 0.766: 3.099, 0.790: 3.096, 0.815: 3.091, 0.840: 3.085, 0.865: 3.077,
        0.890: 3.072, 0.920: 3.070, 0.950: 3.062}
for zz, xx in nose.items():
    i = int(np.argmin(np.abs(np.array(ZF) - zz)))
    XF[i] = xx
XF = np.clip(XF, 2.0, 3.100)
XF[0] = 2.724
XF[-1] = 2.325
XF[-2] = 2.330       # 2.465
XF[-3] = 2.357       # 2.455 (spline, close to raw 2.377 at .4553)
# use spline at 2.455 as is, only override top endpoint; set roof flat right end
XF[-2] = 2.332
XF[-1] = 2.325

def report(tag, zk, xk, zraw, xraw):
    pc = PchipInterpolator(zk, xk)
    err = np.abs(pc(zraw) - xraw) / SX
    i = int(np.argmax(err))
    print(f'{tag}: knots={len(zk)} max={err.max():.2f}px mean={err.mean():.2f}px; worst z={zraw[i]:.3f} raw={xraw[i]:.3f} fit={float(pc(float(zraw[i]))):.3f}')
    for thr in (0.8, 1.2, 1.8, 2.5, 4.0):
        print(f'   rows > {thr}px: {(err > thr).sum()}')
    return pc, err

pcr, errr = report('rear', np.array(ZR), XR, Z[m][::-1], Xm[m][::-1])
pcf, errf = report('front', np.array(ZF), XF, Z[::-1], XM[::-1])

print('\nXR_Z =', [round(float(v), 4) for v in ZR])
print('XR_X =', [round(float(v), 3) for v in XR])
print('XF_Z =', [round(float(v), 4) for v in ZF])
print('XF_X =', [round(float(v), 3) for v in XF])

# Overlay image
S = 2
arr = (np.asarray(im.convert('RGB')).astype(np.float32) * 0.35 + np.array([0, 40, 60]) * 0.25).clip(0, 255).astype(np.uint8)
out = Image.fromarray(arr).resize((im.width * S, im.height * S), Image.LANCZOS)
draw = ImageDraw.Draw(out)
def px(x, z):
    return ((x0 + x / SX) * S, (y0 + (2.470 - z) / SZ) * S)
for yy, xxm, xxM in zip(Y, Xm, XM):
    draw.point(px(xxm, 2.470 - (yy - y0) * SZ), fill=(255, 80, 80))
    draw.point(px(xxM, 2.470 - (yy - y0) * SZ), fill=(255, 80, 80))
zs = np.linspace(0.330, 2.470, 1400)
draw.line([px(float(pcr(z)), z) for z in zs], fill=(0, 255, 120), width=1)
draw.line([px(float(pcf(z)), z) for z in zs], fill=(0, 255, 120), width=1)
for z, x in zip(ZR, XR):
    X, Yp = px(x, z); draw.ellipse((X - 3, Yp - 3, X + 3, Yp + 3), outline=(255, 255, 0))
for z, x in zip(ZF, XF):
    X, Yp = px(x, z); draw.ellipse((X - 3, Yp - 3, X + 3, Yp + 3), outline=(0, 200, 255))
out.save(r'D:\7Art\shptz\_work\refs\new_profile_fit_overlay.png')
np.savez(r'D:\7Art\shptz\_work\new_profile_tables.npz', zr=np.array(ZR), xr=XR, zf=np.array(ZF), xf=XF)
print('saved overlay')
