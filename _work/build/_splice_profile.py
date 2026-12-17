from pathlib import Path
p = Path(r"D:\7Art\shptz\_work\build\wolf_common.py")
s = p.read_text(encoding="utf-8")
start = s.index("# ---------------------------------------------------------------------------\n# Body surface math")
end = s.index("def side_y(x: float, z: float) -> float:", start)
new = '''# ---------------------------------------------------------------------------
# Body surface math — SMOOTH SIDE PROFILE (C2 cubic splines, no ripples)
# ---------------------------------------------------------------------------
# The body is the side silhouette extruded across the full 2000 mm width:
# flat vertical sides; 90-degree joints with roof / floor / front / rear.
# Only the roof and floor lines roll smoothly into the swept nose and tail.
#
# The silhouette follows the customer's new side drawing (user_side_profile_new.png).
# The first fit went through 60-70 pixel-traced PCHIP knots; that preserved the
# outline but left ripples in d2x/dz2 (visible waviness along the shallow nose
# and tail arcs and in the black perimeter trim).  The curve is now a C2 cubic
# smoothing spline (sigma = 6 mm; anchors protected) stored as exact cubic
# polynomial pieces in profile_smooth_data.py.  It is wave-free, C2-continuous
# and keeps the key anchors of the drawing:
#   * tall vertical tail wall    x = 0        for z 0.930 .. 1.985
#   * flat roof                  z = 2.470    for x 1.193 .. 2.325
#   * short flat floor           z = 0.330    for x 0.989 .. 2.724
#   * swept nose foremost point  x = 3.100    at z ~ 0.747
# Deviation from the raw pixel trace: rms 3.4 mm rear / 4.2 mm front,
# max 11.9 / 11.6 mm (intentional: removes the trace noise, not the shape).
# Regenerate tables with _work/tools/make_smooth_profile_tables.py.
# ---------------------------------------------------------------------------
from profile_smooth_data import (REAR_LOWER_BREAKS, REAR_LOWER_COEFFS,
                                 REAR_UPPER_BREAKS, REAR_UPPER_COEFFS,
                                 FRONT_BREAKS, FRONT_COEFFS)

_TAIL_LO, _TAIL_HI = 0.930, 1.985
_PROFILE_RL = (REAR_LOWER_BREAKS, REAR_LOWER_COEFFS)
_PROFILE_RU = (REAR_UPPER_BREAKS, REAR_UPPER_COEFFS)
_PROFILE_F = (FRONT_BREAKS, FRONT_COEFFS)


def _pp_eval(poly, z: float) -> float:
    """Evaluate a scipy PPoly-style cubic table: c[0]*t^3+c[1]*t^2+c[2]*t+c[3]."""
    import bisect
    br, c = poly
    if z <= br[0]:
        z = br[0]
    elif z >= br[-1]:
        z = br[-1]
    i = bisect.bisect_right(br, z) - 1
    if i >= len(br) - 1:
        i = len(br) - 2
    t = z - br[i]
    return float(((c[0, i] * t + c[1, i]) * t + c[2, i]) * t + c[3, i])


def x_rear_prof(z: float) -> float:
    if z <= _TAIL_LO:
        return max(0.0, _pp_eval(_PROFILE_RL, max(z, Z_BOTTOM)))
    if z >= _TAIL_HI:
        return max(0.0, _pp_eval(_PROFILE_RU, min(z, Z_TOP)))
    return 0.0


def x_front_prof(z: float) -> float:
    return _pp_eval(_PROFILE_F, min(max(z, Z_BOTTOM), Z_TOP))


'''
p.write_text(s[:start] + new + s[end:], encoding="utf-8")
print("SPLICED", len(s), "->", len(p.read_text(encoding="utf-8")))
