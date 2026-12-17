from PIL import Image
import numpy as np

im = Image.open(r'D:\7Art\shptz\_work\refs\user_side_profile_new.png').convert('RGB')
a = np.asarray(im)
g = a.mean(2)
white = g > 150
try:
    from scipy import ndimage
    lab, n = ndimage.label(white)
    print('components', n)
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(xs) > 80:
            print(i, len(xs), 'bbox x', xs.min(), xs.max(), 'y', ys.min(), ys.max())
except Exception as e:
    print('no scipy', e)


def runs(mask, minlen=1, merge=1):
    idx = np.where(mask)[0]
    out = []
    if len(idx) == 0:
        return out
    s = p = idx[0]
    for k in idx[1:]:
        if k <= p + merge:
            p = k
        else:
            if p - s + 1 >= minlen:
                out.append((int(s), int(p)))
            s = p = k
    if p - s + 1 >= minlen:
        out.append((int(s), int(p)))
    return out


print('--- rows white runs (x range)')
for y in [10, 11, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36, 40, 45, 50, 60, 70, 80,
          100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340, 360, 380,
          400, 405, 410, 415, 420, 425, 430, 440, 450, 460, 470, 480, 490, 500, 510,
          520, 523, 526, 530, 535, 538]:
    r = runs(white[y], minlen=2, merge=1)
    print(y, r[:12])
print('--- cols white spans')
for x in [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 30, 40, 50, 60, 80, 100, 150, 200,
          240, 250, 260, 270, 280, 290, 300, 310, 320, 330, 340, 350, 360, 380, 400,
          420, 440, 460, 480, 500, 520, 540, 560, 580, 600, 610, 620, 630, 640, 650,
          660, 670, 680, 684]:
    r = runs(white[:, x], minlen=2, merge=1)
    print(x, r[:8])
