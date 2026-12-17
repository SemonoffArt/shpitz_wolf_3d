"""Explore smoothing-spline strengths for smooth, wave-free profile lines."""
from pathlib import Path
import ast, re
import numpy as np
from scipy.interpolate import UnivariateSpline
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(r"D:\7Art\shptz")
src = (ROOT / "_work/build/wolf_common.py").read_text(encoding="utf-8")
def get_list(name):
    m = re.search(rf"^{name} = (\[.*?\])\n", src, re.S | re.M)
    return np.array([float(v) for v in ast.literal_eval(m.group(1))])
ZR, XR, ZF, XF = map(get_list, ("_ZR", "_XR", "_ZF", "_XF"))

i_lo = np.searchsorted(ZR, 0.930); i_hi = np.searchsorted(ZR, 1.985)
zl, xl = ZR[:i_lo+1], XR[:i_lo+1]
zu, xu = ZR[i_hi:], XR[i_hi:]

def fit(sig_l, sig_u, sig_f):
    wl = np.ones(len(zl)); wl[[0,-1]] = 30; wl[1:4] = 3
    sl = UnivariateSpline(zl, xl, w=wl, s=len(zl)*sig_l**2)
    wu = np.ones(len(zu)); wu[[0,-1]] = 30; wu[-6:] = np.maximum(wu[-6:], 4)
    su = UnivariateSpline(zu, xu, w=wu, s=len(zu)*sig_u**2)
    wf = np.ones(len(ZF)); wf[:6] = 8; wf[-5:] = 8
    for i, z in enumerate(ZF):
        if 0.66 <= z <= 0.82: wf[i] = 12
    sf = UnivariateSpline(ZF, XF, w=wf, s=len(ZF)*sig_f**2)
    def rear(z):
        z = np.asarray(z, float); out = np.zeros_like(z)
        lo = z < 0.930; hi = z > 1.985
        out[lo] = sl(z[lo]); out[hi] = su(z[hi])
        return np.maximum(out, 0.0)
    def front(z):
        return sf(np.asarray(z, float))
    return rear, front, (sl, su, sf)

cands = [(0.004, 0.004, 0.004), (0.006, 0.006, 0.006), (0.008, 0.008, 0.008), (0.010, 0.010, 0.010)]
zz = np.linspace(0.330, 2.470, 2400)
fig, ax = plt.subplots(len(cands), 3, figsize=(20, 4.2*len(cands)))
cols = ["#e67e22", "#c0392b", "#8e44ad", "#16a085"]
for row, (a, b, c) in enumerate(cands):
    rn, fn, (sl, su, sf) = fit(a, b, c)
    r, f = rn(zz), fn(zz)
    rmsr = np.sqrt(np.mean((rn(ZR)-XR)**2))*1000; maxr = np.max(np.abs(rn(ZR)-XR))*1000
    rmsf = np.sqrt(np.mean((fn(ZF)-XF)**2))*1000; maxf = np.max(np.abs(fn(ZF)-XF))*1000
    d2r = np.gradient(np.gradient(r, zz), zz); d2f = np.gradient(np.gradient(f, zz), zz)
    # curvature measure d2x/dz2 (not true curvature but fine for waviness)
    print(f"sig=({a},{b},{c}) rear rms/max={rmsr:.1f}/{maxr:.1f}mm front rms/max={rmsf:.1f}/{maxf:.1f}mm  frange={f.min():.4f}-{f.max():.4f}@{zz[f.argmax()]:.3f}  |d2r|<= {np.max(np.abs(d2r[np.abs(d2r)<400])):.1f} |d2f|max(x<400) {np.max(np.abs(d2f[np.abs(d2f)<400])):.1f}")
    ax[row, 0].plot(r, zz, color=cols[row], label=f"s={a} rear"); ax[row, 0].plot(f, zz, color="#2471a3", ls="--", label="front")
    ax[row, 0].plot(XR, ZR, ".", c="#999", ms=2); ax[row, 0].plot(XF, ZF, ".", c="#bbb", ms=2)
    ax[row, 0].set_aspect("equal"); ax[row, 0].legend(fontsize=7); ax[row, 0].grid(alpha=.25); ax[row, 0].set_title(f"sigma={a}/{b}/{c}")
    ax[row, 1].plot(zz, np.gradient(r, zz), c="#c0392b"); ax[row, 1].plot(zz, np.gradient(f, zz), c="#2471a3")
    ax[row, 1].set_ylim(-20, 20); ax[row, 1].grid(alpha=.25); ax[row, 1].set_title("dx/dz")
    ax[row, 2].plot(zz, d2r, c="#c0392b"); ax[row, 2].plot(zz, d2f, c="#2471a3")
    ax[row, 2].set_ylim(-25, 25); ax[row, 2].grid(alpha=.25); ax[row, 2].set_title("d2x/dz2 (±25)")
    # residuals along z
    rr = (rn(ZR)-XR)*1000; ff = (fn(ZF)-XF)*1000
    print("   rear worst z:", ZR[np.argmax(np.abs(rr))], "front worst z:", ZF[np.argmax(np.abs(ff))])
fig.tight_layout(); out = ROOT / "_work/test_shape/profile_smooth_scan.png"; fig.savefig(out, dpi=110); print("WROTE", out)
