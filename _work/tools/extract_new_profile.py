from PIL import Image
import numpy as np

im = Image.open(r'D:\7Art\shptz\_work\refs\user_side_profile_new.png').convert('RGB')
a = np.asarray(im)
white = a.mean(2) > 150
from scipy import ndimage
lab, n = ndimage.label(white)
# largest component = body
counts = ndimage.sum(white, lab, range(1, n + 1))
body = lab == (1 + int(np.argmax(counts)))
ys, xs = np.where(body)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
print('body bbox', x0, x1, y0, y1, 'w,h', x1 - x0, y1 - y0)

# mapping: body rear->0, front->3.100 ; top->2.470, bottom->0.330
def wx(px): return (px - x0) * 3.100 / (x1 - x0)
def wz(py): return 2.470 - (py - y0) * 2.140 / (y1 - y0)

# per-row extents (min/max) robust: ignore tiny specks connected via thin line? use 1st/99th percentile? print raw
rows = {}
for py in range(y0, y1 + 1):
    xx = np.where(body[py])[0]
    rows[py] = (xx.min(), xx.max(), len(xx))
print('rows sample: py z xmin xmax (world)')
for py in range(y0, y1 + 1, 10):
    xm, xM, c = rows[py]
    print(py, round(wz(py), 3), round(wx(xm), 3), round(wx(xM), 3), 'px', xm, xM)

# sample left/right boundary at target z world values
Z = [0.330, 0.346, 0.370, 0.394, 0.418, 0.442, 0.466, 0.490, 0.518, 0.540, 0.565, 0.590, 0.640,
     0.690, 0.735, 0.780, 0.830, 0.880, 0.930, 1.000, 1.100, 1.210, 1.360, 1.500, 1.650, 1.790,
     1.900, 1.980, 2.060, 2.150, 2.230, 2.300, 2.350, 2.394, 2.430, 2.442, 2.450, 2.458, 2.462,
     2.466, 2.470]
XR_OLD = [0.840, 0.826, 0.751, 0.617, 0.490, 0.407, 0.334, 0.287, 0.236, 0.212, 0.176, 0.150, 0.107,
          0.073, 0.048, 0.033, 0.016, 0.008, 0.004, 0.003, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000,
          0.000, 0.006, 0.022, 0.050, 0.092, 0.140, 0.185, 0.253, 0.290, 0.310, 0.360, 0.440, 0.560,
          0.740, 0.980]
XF_OLD = [2.700, 2.764, 2.811, 2.875, 2.918, 2.952, 2.974, 2.993, 3.009, 3.030, 3.045, 3.058, 3.080,
          3.093, 3.100, 3.100, 3.099, 3.093, 3.082, 3.058, 3.036, 3.008, 2.973, 2.937, 2.903, 2.870,
          2.846, 2.825, 2.804, 2.767, 2.727, 2.670, 2.625, 2.564, 2.480, 2.444, 2.432, 2.405, 2.280,
          2.080, 1.890]
print('\nZ   xr_new xr_old  dx | xf_new xf_old dx   (using line at integer rows, mapped)')
# boundary functions via interpolation on mapped row extents
py_of_z = lambda z: y0 + (2.470 - z) / 2.140 * (y1 - y0)
for z, xo, fo in zip(Z, XR_OLD, XF_OLD):
    p = py_of_z(z)
    r0 = int(np.floor(p)); r1 = int(np.ceil(p))
    def interp(which):
        if r0 == r1: return wx(rows[r0][which])
        t = p - r0
        return (1 - t) * wx(rows[r0][which]) + t * wx(rows[r1][which])
    xn, fn = interp(0), interp(1)
    print(f'{z:.3f} {xn:.3f} {xo:.3f} {xn-xo:+.3f} | {fn:.3f} {fo:.3f} {fn-fo:+.3f}')
np.save(r'D:\7Art\shptz\_work\new_profile_rows.npy', np.array([[py, rows[py][0], rows[py][1]] for py in sorted(rows)]))
