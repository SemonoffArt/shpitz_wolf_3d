"""Fit quintic Bezier corners (C2/tangent-continuous) to the drawn profile."""
from pathlib import Path
import ast, re
import numpy as np
from scipy.optimize import least_squares
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(r"D:\7Art\shptz")
src = (ROOT / "_work/build/wolf_common.py").read_text(encoding="utf-8")
def get_list(name):
    m = re.search(rf"^{name} = (\[.*?\])\n", src, re.S | re.M)
    return np.array([float(v) for v in ast.literal_eval(m.group(1))])
ZR, XR, ZF, XF = map(get_list, ("_ZR", "_XR", "_ZF", "_XF"))

def bez5(P, t):
    t = np.asarray(t)[:, None]; u = 1 - t
    return (u**5*P[0] + 5*u**4*t*P[1] + 10*u**3*t*t*P[2] + 10*u*u*t**3*P[3] + 5*u*t**4*P[4] + t**5*P[5])

def x_at_z(P, zq, n=800):
    pts = bez5(P, np.linspace(0, 1, n))
    order = np.argsort(pts[:, 1]); zs = pts[order, 1]; xs = pts[order, 0]
    keep = np.concatenate([[True], np.diff(zs) > 1e-9])
    return np.interp(np.clip(zq, zs[keep][0], zs[keep][-1]), zs[keep], xs[keep])

def fit_quintic(Pfn, zdata, xdata, guess, lo, hi, label):
    def resid(q):
        P = Pfn(q)
        return (x_at_z(P, zdata) - xdata) * 1000.0
    sol = least_squares(resid, guess, bounds=(lo, hi), max_nfev=1800, xtol=1e-12, ftol=1e-12)
    P = Pfn(sol.x)
    r = resid(sol.x)
    print(f"{label}: q={np.round(sol.x,4)} rms={np.sqrt(np.mean(r*r)):.2f}mm max={np.max(np.abs(r)):.2f}mm")
    print("  P", np.round(P, 4).tolist())
    return sol.x, P, r

# ---- rear lower, P0=(x0,z0) horizontal tangent -> P5=(0,z1) vertical tangent
x0, z0, z1 = 0.989, 0.330, 0.930
def P_rl(q):
    a0, a1, b0, b1 = q
    return np.array([[x0,z0],[x0-a0,z0],[x0-a1,z0],[0,z1-b1],[0,z1-b0],[0,z1]])
mask = (ZR >= z0) & (ZR <= z1); z, x = ZR[mask], XR[mask]
q_rl, P_RL, r_rl = fit_quintic(P_rl, z, x, [0.5, 0.9, 0.15, 0.45], [0.01,0.01,0.01,0.01], [x0,x0,z1-z0,z1-z0], "REAR_LOWER")

# ---- rear upper P0=(0,z0) vertical -> P5=(x1,z1) horizontal
z0, z1, x1 = 1.985, 2.470, 1.193
def P_ru(q):
    b0, b1, a0, a1 = q
    return np.array([[0,z0],[0,z0+b0],[0,z0+b1],[x1-a1,z1],[x1-a0,z1],[x1,z1]])
mask = (ZR >= z0) & (ZR <= z1); z, x = ZR[mask], XR[mask]
q_ru, P_RU, r_ru = fit_quintic(P_ru, z, x, [0.1,0.3,0.2,0.7], [0.001,0.001,0.001,0.001], [z1-z0,z1-z0,x1,x1], "REAR_UPPER")

# ---- front upper P0=(x0,z0) horizontal -> P5=(xn,zN) vertical
x0, z0, xn, zN = 2.325, 2.470, 3.100, 0.737
def P_fu(q):
    a0, a1, b0, b1 = q
    return np.array([[x0,z0],[x0+a0,z0],[x0+a1,z0],[xn,zN+b1],[xn,zN+b0],[xn,zN]])
mask = (ZF >= zN) & (ZF <= z0); z, x = ZF[mask], XF[mask]
q_fu, P_FU, r_fu = fit_quintic(P_fu, z, x, [0.2,0.5,0.3,0.6], [0.001,0.001,0.001,0.001], [xn-x0,xn-x0,z0-zN,z0-zN], "FRONT_UPPER")

# ---- front lower P0=(xn,zN) vertical -> P5=(xf,zf) horizontal
xf, zf = 2.724, 0.330
def P_fl(q):
    a0, a1, b0, b1 = q
    return np.array([[xn,zN],[xn,zN-a0],[xn,zN-a1],[xf+b1,zf],[xf+b0,zf],[xf,zf]])
mask = (ZF >= zf) & (ZF <= zN); z, x = ZF[mask], XF[mask]
q_fl, P_FL, r_fl = fit_quintic(P_fl, z, x, [0.2,0.35,0.1,0.3], [0.001,0.001,0.001,0.001], [zN-zf,zN-zf,xn-xf,xn-xf], "FRONT_LOWER")

def rear_new(z):
    z = np.asarray(z, float); out = np.zeros_like(z)
    lo = z < z1 if False else z < 0.930  # placeholder
    lo = z < P_RL[-1,1]; hi = z > P_RU[0,1]
    out[lo] = x_at_z(P_RL, z[lo]); out[hi] = x_at_z(P_RU, z[hi])
    return out
def front_new(z):
    z = np.asarray(z, float); out = np.zeros_like(z); lo = z <= zN; hi = z > zN
    out[hi] = x_at_z(P_FU, z[hi]); out[lo] = x_at_z(P_FL, z[lo])
    return out

zz = np.linspace(0.330, 2.470, 2400); rn, fn = rear_new(zz), front_new(zz)
print("rear range", rn.min(), rn.max(), "start/end", rn[0], rn[-1], "front range", fn.min(), fn.max(), "at", zz[fn.argmax()], "start/end", fn[0], fn[-1])
print("rear residual on knots rms/max mm", np.sqrt(np.mean((rear_new(ZR)-XR)**2))*1000, np.max(np.abs(rear_new(ZR)-XR))*1000)
print("front residual on knots rms/max mm", np.sqrt(np.mean((front_new(ZF)-XF)**2))*1000, np.max(np.abs(front_new(ZF)-XF))*1000)
for z0 in (0.330,0.34,0.36,0.40,0.45,0.50,0.60,0.70,0.80,0.90,0.93,1.20,1.90,1.985,2.05,2.10,2.20,2.30,2.36,2.42,2.45,2.46,2.47):
    print(f"z={z0:.3f} rear new={float(rear_new(z0)):.4f} | front new={float(front_new(z0)):.4f}")
fig, ax = plt.subplots(1, 3, figsize=(20, 6.6))
ax[0].plot(XR, ZR, ".", c="#888", ms=3, label="current knots"); ax[0].plot(XF, ZF, ".", c="#bbb", ms=3)
ax[0].plot(rn, zz, c="#c0392b", lw=2, label="new rear"); ax[0].plot(fn, zz, c="#2471a3", lw=2, label="new front")
for P, c in ((P_RL, "#c0392b"), (P_RU, "#c0392b"), (P_FU, "#2471a3"), (P_FL, "#2471a3")):
    pts = bez5(P, np.linspace(0,1,25)); ax[0].plot(pts[:,0], pts[:,1], ".", c=c, ms=3, alpha=.5)
ax[0].set_aspect("equal"); ax[0].legend(fontsize=8); ax[0].grid(alpha=.25); ax[0].set_title("Quintic-Bezier profile")
ax[1].plot(zz, np.gradient(rn, zz), c="#c0392b", label="rear dx/dz"); ax[1].plot(zz, np.gradient(fn, zz), c="#2471a3", label="front dx/dz")
ax[1].set_ylim(-20, 20); ax[1].grid(alpha=.25); ax[1].legend(fontsize=8)
ax[2].plot(zz, np.gradient(np.gradient(rn, zz), zz), c="#c0392b"); ax[2].plot(zz, np.gradient(np.gradient(fn, zz), zz), c="#2471a3")
ax[2].set_ylim(-100, 100); ax[2].grid(alpha=.25); ax[2].set_title("d2x/dz2")
fig.tight_layout(); out = ROOT / "_work/test_shape/profile_quintic.png"; fig.savefig(out, dpi=130); print("WROTE", out)
