"""Analyse and plot the body profile curves (before / after smoothing)."""
from pathlib import Path
import ast, re
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(r"D:\7Art\shptz")
src = (ROOT / "_work/build/wolf_common.py").read_text(encoding="utf-8")

def get_list(name):
    m = re.search(rf"^{name} = (\[.*?\])\n", src, re.S | re.M)
    return [float(v) for v in ast.literal_eval(m.group(1))]

ZR, XR, ZF, XF = map(get_list, ("_ZR", "_XR", "_ZF", "_XF"))

def pchip_slopes(xs, ys):
    n = len(xs); h = [xs[i+1]-xs[i] for i in range(n-1)]; d = [(ys[i+1]-ys[i])/h[i] for i in range(n-1)]
    m = [0.0]*n
    for i in range(1, n-1):
        if d[i-1]*d[i] <= 0: m[i] = 0.0
        else:
            w1 = 2*h[i] + h[i-1]; w2 = h[i] + 2*h[i-1]
            m[i] = (w1+w2)/(w1/d[i-1]+w2/d[i])
    def end(h0,h1,d0,d1):
        v = ((2*h0+h1)*d0 - h0*d1)/(h0+h1)
        if v*d0 <= 0: return 0.0
        if d0*d1 <= 0 and abs(v) > 3*abs(d0): return 3*d0
        return v
    m[0] = end(h[0],h[1],d[0],d[1]); m[-1] = end(h[-1],h[-2],d[-1],d[-2])
    return m

def hermite(xs, ys, ms, x):
    x = np.asarray(x, float)
    idx = np.clip(np.searchsorted(xs, x, side="right")-1, 0, len(xs)-2)
    h = np.array(xs)[idx+1]-np.array(xs)[idx]
    t = (x-np.array(xs)[idx])/h
    t2=t*t; t3=t2*t
    return ((2*t3-3*t2+1)*np.array(ys)[idx] + (t3-2*t2+t)*h*np.array(ms)[idx]
            + (-2*t3+3*t2)*np.array(ys)[idx+1] + (t3-t2)*h*np.array(ms)[idx+1])

MR, MF = pchip_slopes(ZR, XR), pchip_slopes(ZF, XF)

def curves(ax, zr, xr, zf, xf, color="#1b2a20"):
    z = np.linspace(0.330, 2.470, 1200)
    xr_s = hermite(zr, xr, pchip_slopes(zr, xr), z)
    xf_s = hermite(zf, xf, pchip_slopes(zf, xf), z)
    ax.plot(xr_s, z, color=color, lw=2.2)
    ax.plot(xf_s, z, color=color, lw=2.2)
    ax.plot([xr_s[-1], xf_s[-1]], [2.47, 2.47], color=color, lw=2.2)
    ax.plot([xr_s[0], xf_s[0]], [0.330, 0.330], color=color, lw=2.2)
    return z, xr_s, xf_s

fig, axes = plt.subplots(2, 2, figsize=(14, 11))
# full profile
ax = axes[0, 0]
z, xr_s, xf_s = curves(ax, ZR, XR, ZF, XF)
ax.scatter(XR, ZR, s=8, c="#c0392b", label="rear knots")
ax.scatter(XF, ZF, s=8, c="#2980b9", label="front knots")
ax.set_aspect("equal"); ax.set_title("Current profile (1:1)"); ax.grid(alpha=.25); ax.legend(fontsize=8)
# slopes dx/dz
dz = z[1]-z[0]
ax = axes[0, 1]
ax.plot(z, np.gradient(xr_s, dz), label="rear dx/dz")
ax.plot(z, np.gradient(xf_s, dz), label="front dx/dz")
ax.set_title("Current dx/dz (waviness = ripple)"); ax.grid(alpha=.25); ax.legend(); ax.set_xlabel("z")
# curvature-ish (second derivative)
ax = axes[1, 0]
ax.plot(z, np.gradient(np.gradient(xr_s, dz), dz), label="rear d2x/dz2")
ax.plot(z, np.gradient(np.gradient(xf_s, dz), dz), label="front d2x/dz2")
ax.set_ylim(-120, 120); ax.set_title("Current d2x/dz2 (clipped ±120)"); ax.grid(alpha=.25); ax.legend()
# detail tail lower / nose
ax = axes[1, 1]
ax.plot(xr_s, z, label="rear"); ax.plot(xf_s, z, label="front")
ax.scatter(XR, ZR, s=10, c="#c0392b"); ax.scatter(XF, ZF, s=10, c="#2980b9")
ax.set_xlim(0, 3.15); ax.set_ylim(0.30, 2.52); ax.set_aspect("equal"); ax.grid(alpha=.25); ax.legend(fontsize=8)
ax.set_title("Full outline with current knots")
fig.tight_layout()
out = ROOT / "_work/test_shape/profile_before.png"
fig.savefig(out, dpi=130)
print("WROTE", out, "knots", len(ZR), len(ZF))
# print slope stats
for nm, xs, ys, ms in (("rear", ZR, XR, MR), ("front", ZF, XF, MF)):
    zz = np.linspace(0.330, 2.470, 2000)
    xx = hermite(xs, ys, ms, zz)
    d1 = np.gradient(xx, zz); d2 = np.gradient(d1, zz)
    print(nm, "x range", xx.min(), xx.max(), "max|d1|", np.abs(d1).max(), "max|d2|", np.abs(d2).max())
