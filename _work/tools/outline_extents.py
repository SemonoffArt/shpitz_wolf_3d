from PIL import Image
import numpy as np
im = Image.open(r'D:\7Art\shptz\_work\refs\user_side_clean.png').convert('L')
a = np.asarray(im)
dark = a < 110
print('size', a.shape)
for y in list(range(42, 110, 4)) + list(range(110, 520, 12)) + list(range(520, 600, 6)):
    xs = np.where(dark[y, 40:870])[0] + 40
    if len(xs):
        # filter tiny specks: use min/max
        print(y, int(xs.min()), int(xs.max()))
print('--- lower region runs x 40..880 ---')
for y in range(520, 690, 6):
    xs = np.where(dark[y, 30:900])[0] + 30
    # runs
    runs=[]
    if len(xs):
        s=p=xs[0]
        for k in xs[1:]:
            if k<=p+2: p=k
            else: runs.append((int(s),int(p))); s=p=k
        runs.append((int(s),int(p)))
    print(y, runs[:16])
