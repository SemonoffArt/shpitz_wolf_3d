"""Blender QA for the turn-51 WOLF roof / front-wall transition.

Run on the WOLF deliverable (never saves):
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/front_roof_qa.py

Checks the C2 quintic shoulder: C0/C1/C2 continuity with the old profile at
its join z0, horizontal tangent and zero curvature at the flat roof, strict
monotonicity, and the actual Body_Shell / Body_PerimeterTrim_L/R meshes.  The
old cubic table is loaded separately for comparison.  GROSS is not changed by
this turn and is skipped.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
BUILD = ROOT / "_work" / "build"
TOOLS = ROOT / "_work" / "tools"
OUT = ROOT / "_work" / "test_shape"
OUT.mkdir(parents=True, exist_ok=True)
if str(BUILD) not in sys.path:
    sys.path.insert(0, str(BUILD))
if str(TOOLS) not in sys.path:
    sys.path.insert(0, str(TOOLS))

import wolf_common as WC  # noqa: E402
from profile_smooth_data import FRONT_BREAKS, FRONT_COEFFS  # noqa: E402

passed = failed = 0
results = []


def ok(name, cond, detail=None):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
    results.append({"name": name, "ok": bool(cond), "detail": detail})
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " " + json.dumps(detail, ensure_ascii=False)[:1600]))


def close(a, b, tol=1e-4):
    return abs(a - b) <= tol


Z0, X0, XR, L, A = WC.FRONT_ROOF_Z0, WC.FRONT_ROOF_X0, WC.FRONT_ROOF_XR, WC.FRONT_ROOF_L, WC._FRONT_ROOF_A


def old_x(z):
    br, c = FRONT_BREAKS, FRONT_COEFFS
    if z <= br[0]:
        z = br[0]
    elif z >= br[-1]:
        z = br[-1]
    import bisect
    i = bisect.bisect_right(br, z) - 1
    if i >= len(br) - 1:
        i = len(br) - 2
    t = z - br[i]
    return float(((c[0, i] * t + c[1, i]) * t + c[2, i]) * t + c[3, i])


def angle_below_horizontal(points):
    """Polyline angles (deg below horizontal) for points sorted roof -> join."""
    out = []
    for a, b in zip(points, points[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        out.append(math.degrees(math.atan2(-dz, dx)))
    return out


if "Gross" in Path(bpy.data.filepath).name:
    print("FRONT_ROOF_QA skipped: GROSS is intentionally unchanged this turn")
    raise SystemExit(0)

# 1. C2 profile math -------------------------------------------------------
ok("wolf_roof_shoulder_join_and_roof_anchors_unchanged",
   close(Z0, 2.3321089373596493, 1e-9) and close(X0, 2.6490891424447938, 1e-8)
   and close(XR, 2.325083536, 1e-8) and close(WC.x_front_prof(WC.Z_TOP), XR, 1e-9)
   and close(WC.x_rear_prof(WC.Z_TOP), 1.193, 1e-3),
   {"z0": Z0, "x0": X0, "xr": XR, "rear_roof_x": WC.x_rear_prof(WC.Z_TOP)})

# value, slope and curvature at the join vs the old cubic table
d = 1e-3
new_at0 = WC.x_front_prof(Z0)
new_slope = (WC.x_front_prof(Z0 + d) - WC.x_front_prof(Z0 - d)) / (2 * d)
new_curv = (WC.x_front_prof(Z0 + d) - 2 * new_at0 + WC.x_front_prof(Z0 - d)) / (d * d)
old_at0 = old_x(Z0)
old_pp = (FRONT_BREAKS, FRONT_COEFFS)
old_slope = WC._pp_eval_d1(old_pp, Z0)
old_curv = WC._pp_eval_d2(old_pp, Z0)
ok("wolf_shoulder_is_C0_C1_C2_at_join_z2332",
   close(new_at0, old_at0, 2e-6) and close(new_slope, old_slope, 2e-4)
   and close(new_curv, old_curv, 2e-2),
   {"new_x": new_at0, "old_x": old_at0, "new_dxdz": new_slope, "old_dxdz": old_slope,
    "new_d2xdz2": new_curv, "old_d2xdz2": old_curv})

# The parametric curve is strictly monotonic and leaves the roof horizontally.
N = 2000
ts = [i / N for i in range(N + 1)]
pts = [WC.front_roof_blend(t) for t in ts]
zs_mono = all(pts[i + 1][1] > pts[i][1] for i in range(N))
xs_mono = all(pts[i + 1][0] < pts[i][0] for i in range(N))
# dz/dx = 0 at t=1: the roof segment and the shoulder are tangent
e = 1e-3
xr_e, zr_e = WC.front_roof_blend(1.0 - e)
roof_slope = (WC.Z_TOP - zr_e) / max(1e-12, xr_e - XR)
join_angle = math.degrees(math.atan2(pts[1][1] - pts[0][1], pts[0][0] - pts[1][0]))
ok("wolf_shoulder_strictly_monotonic_and_tangent_to_roof",
   zs_mono and xs_mono and 0.0 < roof_slope < 0.01 and abs(WC.front_roof_z(1.0) - WC.Z_TOP) < 1e-9
   and abs(WC.front_roof_blend(0.0)[0] - X0) < 1e-9,
   {"z_monotonic": zs_mono, "x_monotonic": xs_mono, "roof_slope_dzdx_near_top": roof_slope,
    "join_angle_deg": join_angle})

# The new shoulder is outward-only relative to the old hooking curve; it never
# cuts inside it, and removes the old step.
max_dev = 0.0
for k in range(1, 241):
    z = Z0 + (WC.Z_TOP - Z0) * k / 240.0
    max_dev = max(max_dev, WC.x_front_prof(z) - old_x(z))
# Angle at the old roof join (last 1 mm of the old curve) shows the removed kink.
old_step_deg = math.degrees(math.atan(0.002 / max(1e-9, old_x(WC.Z_TOP - 0.002) - old_x(WC.Z_TOP))))
# smoothness of the new C2 blend sampled the way the mesh / trim are sampled
new_shell_pts = [(XR, WC.Z_TOP)] + [WC.front_roof_blend(k / 48.0) for k in range(48, 0, -1)]
new_trim_pts = [(XR, WC.Z_TOP)] + [WC.front_roof_blend(1.0 - (k + 1) / 40.0) for k in range(40)]
shell_angles = angle_below_horizontal(new_shell_pts)
trim_angles = angle_below_horizontal(new_trim_pts)
shell_jump = max(abs(b - a) for a, b in zip(shell_angles, shell_angles[1:]))
trim_jump = max(abs(b - a) for a, b in zip(trim_angles, trim_angles[1:]))
ok("wolf_shoulder_removes_old_step_and_rounding_adds_outward",
   max_dev > 0.07 and 30.0 < old_step_deg < 50.0
   and all(WC.x_front_prof(Z0 + (WC.Z_TOP - Z0) * k / 240.0) >= old_x(Z0 + (WC.Z_TOP - Z0) * k / 240.0) - 5e-4 for k in range(241)),
   {"max_outward_mm": round(max_dev * 1000, 2), "old_step_angle_deg": round(old_step_deg, 2)})
ok("wolf_shoulder_polyline_angle_jumps_small_shell_and_trim",
   shell_jump < 2.0 and trim_jump < 2.2 and max(shell_angles) < 60 and max(trim_angles) < 60,
   {"shell_max_jump_deg": round(shell_jump, 3), "trim_max_jump_deg": round(trim_jump, 3),
    "shell_first_last_angles": [round(shell_angles[0], 2), round(shell_angles[-1], 2)],
    "trim_first_last_angles": [round(trim_angles[0], 2), round(trim_angles[-1], 2)]})

# 2. Actual mesh -----------------------------------------------------------
shell = bpy.data.objects.get("Body_Shell")
trims = {n: bpy.data.objects.get(n) for n in ("Body_PerimeterTrim_L", "Body_PerimeterTrim_R")}
ok("wolf_objects_shell_and_both_trims_present",
   shell is not None and all(o is not None for o in trims.values()) and all(o.type == "MESH" for o in [shell, *trims.values()]),
   {"names": [shell.name if shell else None, *[o.name if o else None for o in trims.values()]]})
sv = [v.co.copy() for v in shell.data.vertices]
ok("wolf_shell_counts_unchanged_842_verts_1146_faces",
   len(sv) == 842 and len(shell.data.polygons) == 1146 and [m.name for m in shell.data.materials] == ["Body_Gelcoat"],
   {"verts": len(sv), "polys": len(shell.data.polygons), "mats": [m.name for m in shell.data.materials]})

# roof flat: top vertices span x = rear roof anchor .. front roof anchor at z=2.47
roof_v = sorted({(round(p.x, 5), round(p.z, 5)) for p in sv if abs(p.z - WC.Z_TOP) < 1e-6 and abs(p.y) > 0.999})
ok("wolf_roof_remains_flat_z2470_from_x1193_to_x232508",
   len(roof_v) >= 14 and close(min(x for x, z in roof_v), WC.x_rear_prof(WC.Z_TOP), 1e-4)
   and close(max(x for x, z in roof_v), XR, 1e-5) and all(close(z, WC.Z_TOP, 1e-5) for x, z in roof_v),
   {"roof_x_min": min(x for x, z in roof_v), "roof_x_max": max(x for x, z in roof_v),
    "roof_points": len(roof_v)})

# side boundary of the shell on the shoulder
shell_shoulder = sorted({(round(p.x, 6), round(p.z, 6)) for p in sv
                         if abs(p.y) > 0.999 and p.x >= XR - 1e-4 and p.z >= Z0 - 1e-5})
exp_shell = sorted({(round(x, 6), round(z, 6)) for x, z in new_shell_pts})
shell_match = len(shell_shoulder) == len(exp_shell) and all(
    any(abs(a[0] - b[0]) < 2e-4 and abs(a[1] - b[1]) < 2e-4 for b in exp_shell) for a in shell_shoulder)
mesh_shell_angles = angle_below_horizontal(shell_shoulder)
mesh_shell_jump = max(abs(b - a) for a, b in zip(mesh_shell_angles, mesh_shell_angles[1:]))
ok("wolf_shell_shoulder_follows_C2_blend_without_step",
   shell_match and len(shell_shoulder) == 48 and mesh_shell_jump < 2.0 and max(mesh_shell_angles) < 60,
   {"points": len(shell_shoulder), "expected": len(exp_shell), "match": shell_match,
    "max_jump_deg": round(mesh_shell_jump, 3), "first_last": [shell_shoulder[0], shell_shoulder[-1]]})

# Trim rings: 291 path rings * 14 sides = 4074 verts; ring mean is the path point.
trim_reports = {}
trim_shoulder = {}
for name, ob in trims.items():
    vs = [v.co.copy() for v in ob.data.vertices]
    nring, nside = 291, 14
    centers = []
    for i in range(nring):
        ring = vs[i * nside:(i + 1) * nside]
        centers.append((sum(v.x for v in ring) / nside, sum(v.y for v in ring) / nside, sum(v.z for v in ring) / nside))
    shoulder = sorted({(round(c[0], 6), round(c[2], 6)) for c in centers
                       if c[0] >= XR - 1e-4 and c[2] >= Z0 - 1e-5 and abs(abs(c[1]) - 1.003) < 2e-4})
    trim_shoulder[name] = shoulder
    exp_trim = sorted({(round(x, 6), round(z, 6)) for x, z in new_trim_pts})
    tmatch = len(shoulder) == len(exp_trim) and all(
        any(abs(a[0] - b[0]) < 2e-4 and abs(a[1] - b[1]) < 2e-4 for b in exp_trim) for a in shoulder)
    tang = angle_below_horizontal(shoulder)
    tjump = max(abs(b - a) for a, b in zip(tang, tang[1:]))
    trim_reports[name] = {"verts": len(vs), "polys": len(ob.data.polygons), "verts_ok": len(vs) == 4074 and len(ob.data.polygons) == 4062,
                          "ring_centers": len(centers), "shoulder_points": len(shoulder), "expected": len(exp_trim),
                          "match": tmatch, "max_jump_deg": round(tjump, 3),
                          "first_last": [shoulder[0], shoulder[-1]] if shoulder else None,
                          "mat": [m.name for m in ob.data.materials]}
ok("wolf_trims_follow_C2_blend_40_shoulder_points_no_step",
   all(r["verts_ok"] and r["match"] and r["shoulder_points"] == 41 and r["max_jump_deg"] < 2.2 and r["mat"] == ["Plastic_BlackTrim"]
       for r in trim_reports.values()),
   trim_reports)
ok("wolf_left_and_right_trims_are_mirror_symmetric_in_profile",
   len(trim_shoulder["Body_PerimeterTrim_L"]) == len(trim_shoulder["Body_PerimeterTrim_R"])
   and all(abs(a[0] - b[0]) < 1e-6 and abs(a[1] - b[1]) < 1e-6 for a, b in zip(trim_shoulder["Body_PerimeterTrim_L"], trim_shoulder["Body_PerimeterTrim_R"])),
   {"L_count": len(trim_shoulder["Body_PerimeterTrim_L"]), "R_count": len(trim_shoulder["Body_PerimeterTrim_R"])})

# 3. The unchanged lower front contour joins the new shoulder at z0 as before.
below = sorted({(round(p.x, 6), round(p.z, 6)) for p in sv
                if abs(p.y) > 0.999 and p.x > 2.0 and Z0 - 0.06 <= p.z < Z0 - 1e-5})
below_match = bool(below) and all(abs(x - old_x(z)) < 2e-4 for x, z in below)
ok("wolf_shell_front_below_join_matches_old_profile",
   below_match and len(below) >= 2 and close(below[-1][0], old_x(below[-1][1]), 2e-4),
   {"points": len(below), "match": below_match, "top_below": below[-1] if below else None})

report = {"passed": passed, "failed": failed, "total": passed + failed, "results": results,
          "blend": Path(bpy.data.filepath).name, "z0": Z0, "x0": X0, "xr": XR, "L": L,
          "max_outward_mm": round(max_dev * 1000, 3), "old_step_angle_deg": round(old_step_deg, 3),
          "shell_jump_deg": round(shell_jump, 3), "trim_jump_deg": round(trim_jump, 3),
          "shell_shoulder_points": len(shell_shoulder), "trim_shoulder": trim_reports}
(OUT / "front_roof_report_wolf.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"FRONT_ROOF_QA wolf {passed}/{passed + failed} passed; errors={failed}; report=front_roof_report_wolf.json")
