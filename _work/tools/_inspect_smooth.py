import sys
sys.path.insert(0, r"D:\7Art\shptz\_work\tools")
import scan_smooth_profile as S
import numpy as np
for sig in (0.004, 0.006, 0.008):
    rear, front, (sl, su, sf) = S.fit(sig, sig, sig)
    print("== sigma", sig)
    for nm, fn, lo, hi in (("rl", sl, .330, .930), ("ru", su, 1.985, 2.470), ("f", sf, .330, 2.470)):
        print(nm, "slope ends", round(float(fn.derivative()(lo)), 2), round(float(fn.derivative()(hi)), 2),
              "d2 ends", round(float(fn.derivative(2)(lo)), 1), round(float(fn.derivative(2)(hi)), 1))
    def cur(table, z):
        zs, xs = table
        i = int(np.argmin(np.abs(zs - z)))
        return xs[i] if abs(zs[i] - z) < 1e-6 else float("nan")
    for z in (.330, .335, .340, .350, .360, .380, .40, .45, .50, .60, .70, .80, .90, .93, .95, 1.2, 1.9, 1.985,
              2.02, 2.05, 2.10, 2.20, 2.30, 2.36, 2.42, 2.45, 2.46, 2.465, 2.47):
        print(f"z={z:.3f} rear cur={cur((S.ZR,S.XR),z):.4f} new={float(rear([z])[0]):.4f} | front cur={cur((S.ZF,S.XF),z):.4f} new={float(front([z])[0]):.4f}")
