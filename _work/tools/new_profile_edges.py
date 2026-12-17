from PIL import Image
import numpy as np
from scipy import ndimage

im = Image.open(r'D:\7Art\shptz\_work\refs\user_side_profile_new.png').convert('RGB')
a = np.asarray(im)
white = a.mean(2) > 150
lab, n = ndimage.label(white)
counts = ndimage.sum(white, lab, range(1, n + 1))
body = lab == (1 + int(np.argmax(counts)))
ys, xs = np.where(body)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()

def wx(px): return (px - x0) * 3.100 / (x1 - x0)
def wz(py): return 2.470 - (py - y0) * 2.140 / (y1 - y0)

print('=== top boundary per column (x: ymin ymax) every 10px ===')
for x in range(x0, x1 + 1, 10):
    yy = np.where(body[:, x])[0]
    print(x, round(wx(x), 3), int(yy.min()), int(yy.max()))
print('=== columns with ymin <= each threshold ===')
for th in (17, 18, 19, 20, 21, 22, 24, 26, 28, 30, 35, 40):
    cols = np.where([len(np.where(body[:, x])[0]) > 0 and body[:, x].argmax() <= th for x in range(x0, x1 + 1)])[0] + x0
    if len(cols):
        print('ymin<=', th, 'x', cols.min(), cols.max(), 'world', round(wx(cols.min()), 3), round(wx(cols.max()), 3))
print('=== bottom boundary per column every 10px ===')
for x in range(x0, x1 + 1, 10):
    yy = np.where(body[:, x])[0]
    print(x, round(wx(x), 3), int(yy.max()), round(wz(yy.max()), 3))
print('=== rows near top: min,max,count ===')
for y in range(15, 45):
    xx = np.where(body[y])[0]
    if len(xx):
        print(y, round(wz(y), 4), xx.min(), xx.max(), '->', round(wx(xx.min()), 3), round(wx(xx.max()), 3), len(xx))
print('=== rows near bottom: ===')
for y in range(425, 458):
    xx = np.where(body[y])[0]
    if len(xx):
        print(y, round(wz(y), 4), xx.min(), xx.max(), '->', round(wx(xx.min()), 3), round(wx(xx.max()), 3), len(xx))
