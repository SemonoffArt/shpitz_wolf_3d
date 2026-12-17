"""Fit clean cubic-Bezier corners to the current profile; plot residuals."""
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

def bez(P, t):
    t = np.asarray(t)[:, None]; u = 1 - t
    return u**3*P[0] + 3*u*u*t*P[1] + 3*u*t*t*P[2] + t**3*P[3]

def fit_bezier(p0, p3, zdata, xdata, p1_fn, p2_fn, guess, z_dir=-1, n=300):
    """p1_fn(params)->P1, p2_fn(params)->P2; residual x(t) - xdata(z(t)) interpolated."""
    def resid(q):
        P = np.array([p0, p1_fn(q), p2_fn(q), p3], float)
        tt = np.linspace(0, 1, n)
        pts = bez(P, tt)
        # monotone z -> sort; interpolate x as function of z
        order = np.argsort(pts[:, 1])
        zs, xs = pts[order, 1], pts[order, 0]
        xq = np.interp(zdata, zs, xs)
        r = (xq - xdata) * 1000.0
        return r
    sol = least_squares(resid, guess, max_nfev=400)
    P = np.array([p0, p1_fn(sol.x), p2_fn(sol.x), p3], float)
    return sol.x, P, sol.cost

# --- rear lower: P0=(.989,.330) P1=(.989-a,.330) P2=(0,.93-b) P3=(0,.93)
mask = (ZR >= .330) & (ZR <= .930)
z, x = ZR[mask], XR[mask]
guess = [0.75, 0.35]
p0 = np.array([0.989, 0.330]); p3 = np.array([0.0, 0.930])
q, P_rl, cost = fit_bezier(p0, p3, z, x, lambda q: [p0[0]-q[0], 0.330], lambda q: [0.0, 0.930-q[1]], guess)
print("REAR_LOWER", q, "cost", cost, "\n P", P_rl.round(4))

# --- rear upper: P0=(0,1.985) P1=(0,1.985+b) P2=(1.193-a,2.470) P3=(1.193,2.470)
mask = (ZR >= 1.985) & (ZR <= 2.470)
z, x = ZR[mask], XR[mask]
# exclude duplicate z=2.470 averaging? keep
p0 = np.array([0.0, 1.985]); p3 = np.array([1.193, 2.470])
guess = [0.35, 0.95]
q2, P_ru, cost2 = fit_bezier(p0, p3, z, x, lambda q: [0.0, 1.985+q[0]], lambda q: [1.193-q[1], 2.470], guess)
print("REAR_UPPER", q2, "cost", cost2, "\n P", P_ru.round(4))

# --- front upper: P0=(2.325,2.47) P1=(2.325+a,2.47) P2=(3.10, zN+b) P3=(3.10,zN)
# fit a,b,zN with zN fixed guess, data z from zN..2.47
def fit_front_upper(guess, zN):
    mask = (ZF >= zN) & (ZF <= 2.470)
    z, x = ZF[mask], XF[mask]
    p0 = np.array([2.325, 2.470]); p3 = np.array([3.100, zN])
    return fit_bezier(p0, p3, z, x, lambda q: [2.325+q[0], 2.470], lambda q: [3.100, zN+q[1]], guess)
zN = 0.737
q3, P_fu, cost3 = fit_front_upper([0.35, 0.55], zN)
print("FRONT_UPPER zN", zN, q3, "cost", cost3, "\n P", P_fu.round(4), "P2", P_fu[2])

# --- front lower: P0=(3.10,zN) P1=(3.10,zN-b) P2=(2.724+a,.330) P3=(2.724,.330)
def fit_front_lower(guess, zN):
    mask = (ZF >= 0.330) & (ZF <= zN)
    z, x = ZF[mask], XF[mask]
    p0 = np.array([3.100, zN]); p3 = np.array([2.724, 0.330])
    return fit_bezier(p0, p3, z, x, lambda q: [3.100, zN-q[0]], lambda q: [2.724+q[1], 0.330], guess)
q4, P_fl, cost4 = fit_front_lower([0.25, 0.30], zN)
print("FRONT_LOWER zN", zN, q4, "cost", cost4, "\n P", P_fl.round(4))

# evaluate + residuals
def polyline(P, n=80):
    return bez(P, np.linspace(0, 1, n))

# assemble full rear and front curves
tail_lo = P_rl[-1, 1]; tail_hi = P_ru[0, 1]
def rear_new(z):
    z = np.asarray(z, float); out = np.zeros_like(z)
    lo = z < tail_lo; hi = z > tail_hi
    if lo.any():
        out[lo] = x_at_z(P_rl, z[lo])
    if hi.any():
        out[hi] = x_at_z(P_ru, z[hi])
    return out
def front_new(z):
    z = np.asarray(z, float); out = np.zeros_like(z); lo = z <= zN; hi = z > zN
    if hi.any():
        out[hi] = x_at_z(P_fu, z[hi])
    if lo.any():
        out[lo] = x_at_z(P_fl, z[lo])
    return out

def x_at_z(P, zq, n=600):
    pts = bez(P, np.linspace(0, 1, n))
    order = np.argsort(pts[:, 1]); zs = pts[order, 1]; xs = pts[order, 0]
    # avoid duplicate z for interpolation
    keep = np.concatenate([[True], np.diff(zs) > 1e-9])
    return np.interp(np.clip(zq, zs[keep][0], zs[keep][-1]), zs[keep], xs[keep])

zz = np.linspace(0.330, 2.470, 2200)
rn, fn = rear_new(zz), front_new(zz)
zc = np.linspace(.330, 2.470, 2000)
# use current from earlier quick PCHIP
def pchip_slopes(xs, ys):
    n=len(xs); h=[xs[i+1]-xs[i] for i in range(n-1)]; d=[(ys[i+1]-ys[i])/h[i] for i in range(n-1)]; m=[0.0]*n
    for i in range(1,n-1):
        if d[i-1]*d[i] <= 0: m[i]=0
        else:
            w1=2*h[i]+h[i-1]; w2=h[i]+2*h[i-1]; m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i])
    def end(h0,h1,d0,d1):
        v=((2*h0+h1)*d0-h0*d1)/(h0+h1)
        if v*d0<=0: return 0
        if d0*d1<=0 and abs(v)>3*abs(d0): return 3*d0
        return v
    m[0]=end(h[0],h[1],d[0],d[1]); m[-1]=end(h[-1],h[-2],d[-1],d[-2]); return np.array(m)
def hermite(xs, ys, ms, x):
    x=np.asarray(x,float); idx=np.clip(np.searchsorted(xs,x,side="right")-1,0,len(xs)-2)
    h=np.array(xs)[idx+1]-np.array(xs)[idx]; t=(x-np.array(xs)[idx])/h; t2=t*t; t3=t2*t
    return (2*t3-3*t2+1)*np.array(ys)[idx]+(t3-2*t2+t)*h*np.array(ms)[idx]+(-2*t3+3*t2)*np.array(ys)[idx+1]+(t3-t2)*h*np.array(ms)[idx+1]
rc = hermite(ZR, XR, pchip_slopes(ZR, XR), zc); fc = hermite(ZF, XF, pchip_slopes(ZF, XF), zc)
print("RESIDUAL rear (mm) at knots: rms", np.sqrt(np.mean((rear_new(ZR)-XR)**2))*1000, "max", np.max(np.abs(rear_new(ZR)-XR))*1000)
print("RESIDUAL front (mm) at knots: rms", np.sqrt(np.mean((front_new(ZF)-XF)**2))*1000, "max", np.max(np.abs(front_new(ZF)-XF))*1000)
print("front extrema new", fn.min(), fn.max(), "z at max", zz[fn.argmax()], "start/end", fn[0], fn[-1])
print("rear extrema new", rn.min(), rn.max(), "start/end", rn[0], rn[-1])
for z0 in (0.330,0.34,0.36,0.40,0.45,0.50,0.60,0.70,0.80,0.90,0.93,1.20,1.90,1.985,2.05,2.10,2.20,2.30,2.36,2.42,2.45,2.46,2.47):
    print(f"z={z0:.3f} rear cur={hermite(ZR,XR,pchip_slopes(ZR,XR),z0):.4f} new={float(rear_new(z0)):.4f} | front cur={hermite(ZF,XF,pchip_slopes(ZF,XF),z0):.4f} new={float(front_new(z0)):.4f}")

fig, ax = plt.subplots(1, 3, figsize=(20, 6.6))
ax[0].plot(rc, zc, c="#888", label="current rear"); ax[0].plot(fc, zc, c="#888", ls="--", label="current front")
ax[0].plot(rn, zz, c="#c0392b", label="new rear"); ax[0].plot(fn, zz, c="#2471a3", label="new front")
for P, c in ((P_rl, "#c0392b"), (P_ru, "#c0392b"), (P_fu, "#2471a3"), (P_fl, "#2471a3")):
    pts = polyline(P, 30); ax[0].plot(pts[:, 0], pts[:, 1], ".", c=c, ms=2.5, alpha=.4)
ax[0].set_aspect("equal"); ax[0].legend(fontsize=8); ax[0].grid(alpha=.25); ax[0].set_title("Bezier-fit profiles")
ax[1].plot(zz, np.gradient(rn, zz), c="#c0392b", label="new d rear"); ax[1].plot(zz, np.gradient(fn, zz), c="#2471a3", label="new d front")
ax[1].set_ylim(-20, 20); ax[1].grid(alpha=.25); ax[1].legend(fontsize=8); ax[1].set_title("dx/dz (new)")
ax[2].plot(zz, np.gradient(np.gradient(rn, zz), zz), c="#c0392b"); ax[2].plot(zz, np.gradient(np.gradient(fn, zz), zz), c="#2471a3")
ax[2].set_ylim(-100, 100); ax[2].grid(alpha=.25); ax[2].set_title("d2x/dz2 (new, clipped)")
fig.tight_layout(); out = ROOT / "_work/test_shape/profile_bezier.png"; fig.savefig(out, dpi=130); print("WROTE", out)
