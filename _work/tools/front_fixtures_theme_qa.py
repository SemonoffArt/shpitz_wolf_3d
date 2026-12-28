"""Blender QA: verify that no livery-theme overlay covers the visible white
front lamps (lens/chrome bezel) or white reflectors (lens/prism) in any of
the 14 themes, and that the new fixed lamp/reflector materials never change.

Run on each delivered blend (never saves):
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/front_fixtures_theme_qa.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/front_fixtures_theme_qa.py
"""
from __future__ import annotations

import importlib
import json
import math
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
SRC = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "tools")
BUILD = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
sys.path.insert(0, str(SRC)); sys.path.insert(0, str(BUILD))
RL = importlib.import_module("gross_liveries" if MODEL == "gross" else "render_liveries")
import wolf_common as WC  # noqa: E402

OUT = ROOT / "_work" / "test_shape"; OUT.mkdir(parents=True, exist_ok=True)
REPORT = OUT / f"front_fixtures_theme_report_{MODEL}.json"
passed = failed = 0
results = []


def ok(name, cond, detail=None):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
    results.append({"name": name, "ok": bool(cond), "detail": detail})
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " " + json.dumps(detail, ensure_ascii=False, default=str)[:1300]))


def srgb(hex_color):
    h = hex_color.strip("#")
    vals = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in vals) + (1.0,)


def bsdf(m):
    return next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)


def surface_x(y, z):
    if MODEL == "gross":
        return 2.7998
    return WC.front_surface_x(y, z)


def normal_x(y, z):
    if MODEL == "gross":
        return 1.0
    return abs(WC.front_normal(y, z).x)


def pt_in_tri(p, a, b, c):
    d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(d) < 1e-14:
        return False
    u = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / d
    v = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / d
    w = 1 - u - v
    return u >= -1e-6 and v >= -1e-6 and w >= -1e-6


def samples_for(cy, cz, w, h, depth):
    pts = [(cy, cz, depth)]
    for t in (0.55, 0.90):
        for k in range(12):
            a = 2 * math.pi * k / 12
            pts.append((cy + t * 0.5 * w * math.cos(a), cz + t * 0.5 * h * math.sin(a), depth))
    return pts


# Visible front surfaces only: lamp lens + chrome bezel, reflector lens + raised prism.
# (The dark rear gasket can sit behind an overlay edge without hiding the white parts.)
SAMPLES = []
for sign, lab in ((-1, "R"), (1, "L")):
    SAMPLES += [("lamp_bezel", f"FrontMarker_{lab}_Bezel", y, z, d) for y, z, d in samples_for(sign * 0.860, 1.200, 0.126, 0.072, 0.018)]
    SAMPLES += [("lamp_lens", f"FrontMarker_{lab}_Lens", y, z, d) for y, z, d in samples_for(sign * 0.860, 1.200, 0.104, 0.056, 0.025)]
    SAMPLES += [("reflector_lens", f"FrontReflector_{lab}_Lens", y, z, d) for y, z, d in samples_for(sign * 0.840, 0.580, 0.114, 0.062, 0.008)]
    SAMPLES += [("reflector_prism", f"FrontReflector_{lab}_Prism", y, z, d) for y, z, d in samples_for(sign * 0.840, 0.580, 0.084, 0.038, 0.0105)]

FIXED_COLORS = {}
for name, hexcol in (("Lamp_White", "#edf0ec"), ("Reflector_White", "#f7f6f0")):
    b = bsdf(bpy.data.materials[name])
    FIXED_COLORS[name] = tuple(round(v, 5) for v in b.inputs["Base Color"].default_value)
    want = tuple(round(v, 5) for v in srgb(hexcol))
    assert all(abs(FIXED_COLORS[name][k] - want[k]) < 1e-4 for k in range(3)), (name, FIXED_COLORS[name], want)

lamp_conf = []
refl_conf = []
all_scheme_rows = {}
colors_ok = True
for s in RL.SCHEMES:
    RL.apply_scheme(s)
    # fixed materials must be untouched by every theme
    for name in ("Lamp_White", "Reflector_White"):
        c = tuple(round(v, 5) for v in bsdf(bpy.data.materials[name]).inputs["Base Color"].default_value)
        if c != FIXED_COLORS[name]:
            colors_ok = False
    tris = []
    for o in RL.overlay_objs:
        me = o.data
        me.calc_loop_triangles()
        mw = o.matrix_world
        for tr in me.loop_triangles:
            pts = [mw @ me.vertices[vi].co for vi in tr.vertices]
            if min(p.x for p in pts) < 2.3:
                continue
            if max(p.y for p in pts) - min(p.y for p in pts) < 1e-4:
                continue  # side-wall layer, not a front-wall decal
            tris.append((o.name, pts))
    scheme_bad_l = []
    scheme_bad_r = []
    for kind, fname, y, z, depth in SAMPLES:
        fx = surface_x(y, z) + depth * normal_x(y, z)
        for oname, pts in tris:
            ys = [p.y for p in pts]; zs = [p.z for p in pts]
            if y < min(ys) - 1e-6 or y > max(ys) + 1e-6 or z < min(zs) - 1e-6 or z > max(zs) + 1e-6:
                continue
            a, b_, c = pts
            if not pt_in_tri((y, z), (a.y, a.z), (b_.y, b_.z), (c.y, c.z)):
                continue
            den = (b_.z - c.z) * (a.y - c.y) + (c.y - b_.y) * (a.z - c.z)
            if abs(den) < 1e-14:
                continue
            u = ((b_.z - c.z) * (y - c.y) + (c.y - b_.y) * (z - c.z)) / den
            v = ((c.z - a.z) * (y - c.y) + (a.y - c.y) * (z - c.z)) / den
            w = 1 - u - v
            ox = u * a.x + v * b_.x + w * c.x
            if ox > fx - 0.0004:
                rec = {"fixture": fname, "sample_yz": [round(y, 4), round(z, 4)], "overlay": oname,
                       "overlay_x_minus_fixture_mm": round(1000 * (ox - fx), 3)}
                if kind.startswith("lamp"):
                    scheme_bad_l.append(rec)
                else:
                    scheme_bad_r.append(rec)
                break
    if scheme_bad_l:
        lamp_conf.append({"theme": s["key"], "hits": scheme_bad_l[:8]})
    if scheme_bad_r:
        refl_conf.append({"theme": s["key"], "hits": scheme_bad_r[:8]})
    all_scheme_rows[s["key"]] = {"lamp_conflicts": len(scheme_bad_l), "reflector_conflicts": len(scheme_bad_r)}

RL.reset()
restored_colors = all(tuple(round(v, 5) for v in bsdf(bpy.data.materials[n]).inputs["Base Color"].default_value) == FIXED_COLORS[n]
                      for n in ("Lamp_White", "Reflector_White"))
ok(f"{MODEL}_all_14_themes_keep_lamp_lenses_and_chrome_bezel_rims_uncovered",
   not lamp_conf, {"conflicts": lamp_conf, "per_theme": all_scheme_rows, "samples_per_theme": len(SAMPLES)})
ok(f"{MODEL}_all_14_themes_keep_white_reflector_lenses_and_prisms_uncovered",
   not refl_conf, {"conflicts": refl_conf, "per_theme": all_scheme_rows})
ok(f"{MODEL}_fixed_Lamp_White_and_Reflector_White_colours_unchanged_in_all_14_themes_and_after_reset",
   colors_ok and restored_colors, {"lamp": FIXED_COLORS["Lamp_White"], "reflector": FIXED_COLORS["Reflector_White"], "restored": restored_colors})

report = {"model": MODEL, "passed": passed, "failed": failed, "total": passed + failed, "results": results,
          "per_theme": all_scheme_rows, "samples": len(SAMPLES)}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"FRONT_FIXTURES_THEME_QA {MODEL} {passed}/{passed + failed} passed; errors={failed}; report={REPORT.name}")
