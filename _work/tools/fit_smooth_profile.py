"""Try smoothing-spline fits for the rear/front profile and plot against the current."""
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

# ---------- rear ----------
i_lo = np.searchsorted(ZR, 0.930)   # x=0 achieved
i_hi = np.searchsorted(ZR, 1.985)
print("rear anchors idx", i_lo, i_hi, ZR[i_lo], XR[i_lo], ZR[i_hi], XR[i_hi])
zl, xl = ZR[:i_lo+1], XR[:i_lo+1]
zu, xu = ZR[i_hi:], XR[i_hi:]
w_l = np.ones(len(zl)); w_l[[0, -1]] = 20
w_u = np.ones(len(zu)); w_u[[0, -1]] = 20; w_u[-5:] = np.maximum(w_u[-5:], 4)
sl = UnivariateSpline(zl, xl, w=w_l, s=len(zl)*0.0012**2)
su = UnivariateSpline(zu, xu, w=w_u, s=len(zu)*0.0025**2)

# ---------- front ----------
w_f = np.ones(len(ZF)); w_f[:5] = 6; w_f[-4:] = 6
# extra anchor weights around the nose max
for i, z in enumerate(ZF):
    if 0.69 <= z <= 0.80: w_f[i] = 8
sf = UnivariateSpline(ZF, XF, w=w_f, s=len(ZF)*0.0025**2)

def rear_new(z):
    z = np.asarray(z, float)
    out = np.zeros_like(z)
    lo = z < 0.930
    hi = z > 1.985
    out[lo] = sl(z[lo])
    out[hi] = su(z[hi])
    return np.maximum(out, 0.0)

def front_new(z):
    return sf(np.asarray(z, float))

zz = np.linspace(0.330, 2.470, 1600)
rn = rear_new(zz); fn = front_new(zz)
# current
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
rc = hermite(ZR, XR, pchip_slopes(ZR, XR), zz); fc = hermite(ZF, XF, pchip_slopes(ZF, XF), zz)

print("rear residuals: lower rms", np.sqrt(np.mean((sl(zl)-xl)**2)), "max", np.max(np.abs(sl(zl)-xl)))
print("rear upper rms", np.sqrt(np.mean((su(zu)-xu)**2)), "max", np.max(np.abs(su(zu)-xu)))
print("front rms", np.sqrt(np.mean((sf(ZF)-XF)**2)), "max", np.max(np.abs(sf(ZF)-XF)))
print("front range", fn.min(), fn.max(), "at z", zz[fn.argmax()], "start/end", fn[0], fn[-1])
print("rear start/end", rn[0], rn[-1], "max", rn.max())
for z0 in (0.330,0.34,0.36,0.40,0.50,0.60,0.70,0.80,0.90,0.93,1.20,1.90,1.985,2.05,2.10,2.20,2.30,2.36,2.42,2.45,2.46,2.465,2.47):
    print(f"z={z0:.3f} rear cur={hermite(ZR,XR,pchip_slopes(ZR,XR),z0):.4f} new={rear_new(z0):.4f} | front cur={hermite(ZF,XF,pchip_slopes(ZF,XF),z0):.4f} new={front_new(z0):.4f}")

fig, ax = plt.subplots(1, 3, figsize=(20, 6))
ax[0].plot(rc, zz, label="current rear", c="#888"); ax[0].plot(fc, zz, label="current front", c="#888", ls="--")
ax[0].plot(rn, zz, label="new rear", c="#c0392b"); ax[0].plot(fn, zz, label="new front", c="#2471a3")
ax[0].set_aspect("equal"); ax[0].legend(fontsize=8); ax[0].grid(alpha=.25); ax[0].set_title("profiles")
ax[1].plot(zz, np.gradient(rc, zz), c="#c0392b", alpha=.4, label="cur d rear"); ax[1].plot(zz, np.gradient(fc, zz), c="#2471a3", alpha=.4, label="cur d front")
ax[1].plot(zz, np.gradient(rn, zz), c="#c0392b", label="new d rear"); ax[1].plot(zz, np.gradient(fn, zz), c="#2471a3", label="new d front")
ax[1].set_ylim(-20, 20); ax[1].grid(alpha=.25); ax[1].legend(fontsize=8); ax[1].set_title("dx/dz")
ax[2].plot(zz, np.gradient(np.gradient(rc, zz), zz), c="#c0392b", alpha=.4); ax[2].plot(zz, np.gradient(np.gradient(fc, zz), zz), c="#2471a3", alpha=.4)
ax[2].plot(zz, np.gradient(np.gradient(rn, zz), zz), c="#c0392b"); ax[2].plot(zz, np.gradient(np.gradient(fn, zz), zz), c="#2471a3")
ax[2].set_ylim(-100, 100); ax[2].grid(alpha=.25); ax[2].set_title("d2x/dz2 (clipped)")
fig.tight_layout(); out = ROOT / "_work/test_shape/profile_candidate.png"; fig.savefig(out, dpi=130); print("WROTE", out)
