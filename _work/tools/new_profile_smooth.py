from PIL import Image
import numpy as np
from scipy import ndimage
from scipy.signal import savgol_filter, medfilt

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
def wx(px): return (px - x0) * SX
def wz(py): return 2.470 - (py - y0) * SZ
Y = np.arange(y0, y1 + 1)
xm = np.array([np.where(body[y])[0].min() for y in Y], float)
xM = np.array([np.where(body[y])[0].max() for y in Y], float)
# smooth x bottom/nose curves; use savgol on row-index series
xm_s = savgol_filter(medfilt(xm, 3), 9, 2)
xM_s = savgol_filter(medfilt(xM, 3), 9, 2)
print('raw & smoothed every 2 rows from bottom region:')
for y in list(range(432, 455)) + list(range(425, 435, 2)):
    i = y - y0
    print(y, round(wz(y), 4), 'raw', round(wx(xm[i]), 3), round(wx(xM[i]), 3), 'smooth', round(wx(xm_s[i]), 3), round(wx(xM_s[i]), 3))
print('tail cost:')
for y in [17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 28, 30, 32, 34, 36, 38, 40, 45, 50, 55, 60, 66, 72, 80, 90, 100, 110, 116, 120, 122, 124, 126, 130]:
    i = y - y0
    print(y, round(wz(y), 4), 'raw', round(wx(xm[i]), 3), round(wx(xM[i]), 3), 'smooth', round(wx(xm_s[i]), 3), round(wx(xM_s[i]), 3))
print('nose cost:')
for y in [340, 350, 355, 360, 364, 368, 372, 376, 380, 384, 388, 392, 396, 400, 404, 408, 412, 416, 420, 424, 428, 432, 436, 440, 444, 448, 452, 454]:
    i = y - y0
    print(y, round(wz(y), 4), 'raw', round(wx(xm[i]), 3), round(wx(xM[i]), 3), 'smooth', round(wx(xm_s[i]), 3), round(wx(xM_s[i]), 3))
np.savez(r'D:\7Art\shptz\_work\new_profile_raw.npz', Y=Y, xm=xm, xM=xM, xm_s=xm_s, xM_s=xM_s, x0=x0, x1=x1, y0=y0, y1=y1, SX=SX, SZ=SZ)
