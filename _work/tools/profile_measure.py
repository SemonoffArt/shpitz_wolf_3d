from PIL import Image
import numpy as np

def runs(mask, min_len=1, merge=1):
    idx = np.where(mask)[0]
    out = []
    if len(idx) == 0:
        return out
    s = p = idx[0]
    for k in idx[1:]:
        if k <= p + merge:
            p = k
        else:
            if p - s + 1 >= min_len:
                out.append((int(s), int(p)))
            s = p = k
    if p - s + 1 >= min_len:
        out.append((int(s), int(p)))
    return out

for fn in ['user_side_clean.png', 'user_side_profile.png']:
    im = Image.open(r'D:\7Art\shptz\_work\refs\\' + fn).convert('L')
    a = np.asarray(im)
    dark = a < 100
    print('\n===', fn, im.size, '===')
    for y in [40, 48, 55, 65, 80, 100, 120, 150, 180, 200, 250, 300, 350, 400, 430, 450, 470, 500, 520, 540, 560, 580, 600, 620, 650, 665, 675]:
        if y >= a.shape[0]:
            continue
        r = runs(dark[y], merge=2)
        print('row', y, r[:30])
    # for selected columns report vertical runs
    for x in [60, 100, 200, 300, 400, 500, 600, 700, 800, 840]:
        if x >= a.shape[1]:
            continue
        r = runs(dark[:, x], merge=2)
        print('col', x, r[:20])
