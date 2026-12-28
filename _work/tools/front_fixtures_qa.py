"""Blender QA for turns 43 + 44: upper front/side stripe removed; front
clearance lamps and reflex reflectors use natural clear glass-plastic
materials (alpha blend, no emission) instead of opaque white.

Run on each delivered blend (never saves):
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/front_fixtures_qa.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/front_fixtures_qa.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
BLEND = Path(bpy.data.filepath).name
OUT = ROOT / "_work" / "test_shape"
OUT.mkdir(parents=True, exist_ok=True)
REPORT = OUT / f"front_fixtures_report_{MODEL}.json"
SRC = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
sys.path.insert(0, str(SRC))
import wolf_common as WC  # noqa: E402

SEAM = "Body_BeltSeam_FrontAndSides"
REAR_SEAM = "Body_BeltSeam_Rear"
COLL = "06_LIGHTS_AND_TRIM"
ASSEMBLY = "LIGHTS_Reflectors_Mudflaps"
LIGHT_Y, LIGHT_Z = 0.860, 1.200
REFL_Y, REFL_Z = 0.840, 0.580
# part -> (y width m, z height m, material name, front depth along normal m)
LIGHT_PARTS = {
    "Gasket": (0.136, 0.080, "Plastic_Charcoal", 0.010),
    "Bezel": (0.126, 0.072, "Chrome_Dull", 0.018),
    "Lens": (0.104, 0.056, "Lamp_ClearPlastic", 0.025),
}
REFL_PARTS = {
    "Gasket": (0.122, 0.070, "RightTrim_Seam", 0.003),
    "Backing": (0.114, 0.062, "Reflector_Backing", 0.0040),
    "Lens": (0.114, 0.062, "Reflector_ClearPlastic", 0.008),
    "Prism": (0.084, 0.038, "Reflector_ClearPlastic", 0.0105),
}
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


def near(a, b, eps=0.001):
    return abs(a - b) <= eps


def wb(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {"x": [min(p.x for p in pts), max(p.x for p in pts)],
            "y": [min(p.y for p in pts), max(p.y for p in pts)],
            "z": [min(p.z for p in pts), max(p.z for p in pts)]}


def yz_covered(ob, y, z):
    """True if (y,z) is inside any projected polygon of ob (ignoring x)."""
    me = ob.data
    mw = ob.matrix_world
    for poly in me.polygons:
        pts = [mw @ me.vertices[i].co for i in poly.vertices]
        inside = False
        n = len(pts)
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            if (a.z > z) != (b.z > z):
                yy = (b.y - a.y) * (z - a.z) / (b.z - a.z) + a.y
                if y < yy:
                    inside = not inside
        if inside:
            return True
    return False


def bsdf(m):
    return next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)


marker_names = [f"FrontMarker_{s}_{p}" for s in ("R", "L") for p in LIGHT_PARTS]
reflector_names = [f"FrontReflector_{s}_{p}" for s in ("R", "L") for p in REFL_PARTS]
all_names = marker_names + reflector_names
obs = {n: bpy.data.objects.get(n) for n in all_names}
bounds = {n: wb(o) for n, o in obs.items() if o is not None}

# 1. The upper stripe is gone; the rear belt seam stays.
seams = sorted(o.name for o in bpy.data.objects if "BeltSeam" in o.name)
ok(f"{MODEL}_upper_front_and_sides_stripe_removed_rear_belt_seam_kept",
   bpy.data.objects.get(SEAM) is None and SEAM not in bpy.data.meshes and bpy.data.objects.get(REAR_SEAM) is not None
   and seams == [REAR_SEAM], {"seams": seams, "seam_mesh_present": SEAM in bpy.data.meshes})

# 2. All 14 fixtures exist, are meshes, in the trim collection and under LIGHTS_Reflectors_Mudflaps.
coll = bpy.data.collections.get(COLL)
asm = bpy.data.objects.get(ASSEMBLY)
parent_rows = {n: (obs[n].parent.name if obs[n] and obs[n].parent else None) for n in all_names}
coll_rows = {n: bool(obs[n] and obs[n].name in (coll.objects if coll else [])) for n in all_names}
ok(f"{MODEL}_14_front_fixtures_present_in_trim_collection_under_lights_assembly",
   all(obs[n] is not None and obs[n].type == "MESH" for n in all_names)
   and all(v == ASSEMBLY for v in parent_rows.values()) and all(coll_rows.values()),
   {"parents": parent_rows, "collection": COLL, "assembly": ASSEMBLY})

# 3. Exact material assignments, plus fixed new material PBR definitions and exclusive users.
mat_bad = []
for n in all_names:
    o = obs.get(n)
    want = (LIGHT_PARTS if n.startswith("FrontMarker_") else REFL_PARTS)[n.split("_")[-1]][2]
    mats = [s.material.name if s.material else None for s in o.material_slots] if o else None
    if mats != [want]:
        mat_bad.append({"name": n, "mats": mats, "want": want})
mat_specs = {
    "Lamp_ClearPlastic": dict(hex="#cbd8d4", roughness=0.11, coat=0.55, coat_roughness=0.04,
                              alpha=0.46, specular=0.55, metallic=0.0, blend="BLEND"),
    "Reflector_ClearPlastic": dict(hex="#e1eae6", roughness=0.10, coat=0.45, coat_roughness=0.05,
                                   alpha=0.34, specular=0.55, metallic=0.0, blend="BLEND"),
    "Reflector_Backing": dict(hex="#e6ece9", roughness=0.24, coat=0.30, coat_roughness=0.08,
                              alpha=1.0, specular=0.55, metallic=0.35, blend="OPAQUE"),
}
mat_info = {}
mat_spec_ok = True
for name, spec in mat_specs.items():
    m = bpy.data.materials.get(name)
    b = bsdf(m) if m else None
    if b is None:
        mat_spec_ok = False
        mat_info[name] = None
        continue
    base = tuple(round(v, 5) for v in b.inputs["Base Color"].default_value)
    em = tuple(round(v, 5) for v in b.inputs["Emission Color"].default_value)
    spec_val = lambda key, default=0.0: round(b.inputs[key].default_value, 4) if key in b.inputs else default
    info = {"base": base, "want_base": tuple(round(v, 5) for v in srgb(spec["hex"])),
            "roughness": round(b.inputs["Roughness"].default_value, 4),
            "coat": round(b.inputs["Coat Weight"].default_value, 4),
            "coat_roughness": round(b.inputs["Coat Roughness"].default_value, 4),
            "metallic": round(b.inputs["Metallic"].default_value, 4),
            "alpha": spec_val("Alpha", 1.0), "specular": spec_val("Specular IOR Level", 0.5),
            "transmission": spec_val("Transmission Weight"),
            "emission": em, "emission_strength": round(b.inputs["Emission Strength"].default_value, 4),
            "blend_method": getattr(m, "blend_method", None),
            "surface_render_method": getattr(m, "surface_render_method", None)}
    mat_info[name] = info
    mat_spec_ok = mat_spec_ok and all(near(info["base"][k], info["want_base"][k], 1e-4) for k in range(3)) \
        and near(info["roughness"], spec["roughness"], 1e-4) and near(info["coat"], spec["coat"], 1e-4) \
        and near(info["coat_roughness"], spec["coat_roughness"], 1e-4) and near(info["metallic"], spec["metallic"], 1e-4) \
        and near(info["alpha"], spec["alpha"], 1e-4) and near(info["specular"], spec["specular"], 1e-4) \
        and near(info["transmission"], 0.0, 1e-4) and near(info["emission_strength"], 0.0, 1e-4) \
        and ((info["blend_method"] == "BLEND" and info["surface_render_method"] == "BLENDED"
              and all(near(info["emission"][k], 0.0, 1e-4) for k in range(3)))
             if spec["blend"] == "BLEND" else info["alpha"] == 1.0 and info["blend_method"] in ("OPAQUE", "HASHED", None))
users = {}
for name in mat_specs:
    users[name] = sorted(o.name for o in bpy.data.objects if o.type == "MESH" and any(s.material and s.material.name == name for s in o.material_slots))
users_ok = (users["Lamp_ClearPlastic"] == sorted(f"FrontMarker_{s}_Lens" for s in ("R", "L"))
            and users["Reflector_ClearPlastic"] == sorted(f"FrontReflector_{s}_{p}" for s in ("R", "L") for p in ("Lens", "Prism"))
            and users["Reflector_Backing"] == sorted(f"FrontReflector_{s}_Backing" for s in ("R", "L")))
old_absent = bpy.data.materials.get("Lamp_White") is None and bpy.data.materials.get("Reflector_White") is None
ok(f"{MODEL}_fixtures_use_only_expected_fixed_materials_clear_plastics_are_transparent_and_backing_is_opaque_reflective",
   not mat_bad and mat_spec_ok and users_ok and old_absent,
   {"bad": mat_bad, "materials": mat_info, "users": users, "old_white_absent": old_absent})

# 4. Symmetric oval lamps: centres, widths, heights and left/right mirror equality.
lamp_det = {}
lamp_ok = True
for part, (w, h, _, depth) in LIGHT_PARTS.items():
    for s, sign in (("R", -1), ("L", 1)):
        n = f"FrontMarker_{s}_{part}"
        bb = bounds.get(n)
        if bb is None:
            lamp_ok = False
            continue
        cy = (bb["y"][0] + bb["y"][1]) / 2
        cz = (bb["z"][0] + bb["z"][1]) / 2
        sy = bb["y"][1] - bb["y"][0]
        sz = bb["z"][1] - bb["z"][0]
        good = near(cy, sign * LIGHT_Y, 0.0005) and near(sy, w, 0.0015) and h - 0.0005 <= sz <= h + 0.0035 and abs(cz - LIGHT_Z) <= 0.012
        lamp_ok = lamp_ok and good
        lamp_det[n] = {"cy": round(cy, 5), "cz": round(cz, 5), "size_yz": [round(sy, 5), round(sz, 5)], "ok": good}
for part in LIGHT_PARTS:
    r, l = bounds[f"FrontMarker_R_{part}"], bounds[f"FrontMarker_L_{part}"]
    mirror = near(abs(r["y"][0] + l["y"][1]), 0, 1e-5) and near(abs(r["y"][1] + l["y"][0]), 0, 1e-5) \
        and near(max(abs(r["z"][k] - l["z"][k]) for k in (0, 1)), 0, 1e-5) and near(max(abs(r["x"][k] - l["x"][k]) for k in (0, 1)), 0, 1e-5)
    lamp_ok = lamp_ok and mirror
ok(f"{MODEL}_two_oval_clear_marker_lamps_symmetric_with_expected_centres_and_sizes", lamp_ok, lamp_det)

# 5. Lamps protrude lens > bezel > gasket along the front normal.
lamp_depth = {}
lamp_depth_ok = True
for s, sign in (("R", -1), ("L", 1)):
    xs = {p: round((bounds[f"FrontMarker_{s}_{p}"]["x"][0] + bounds[f"FrontMarker_{s}_{p}"]["x"][1]) / 2, 5) for p in LIGHT_PARTS}
    base_x = WC.front_surface_x(sign * LIGHT_Y, LIGHT_Z)
    good = xs["Gasket"] < xs["Bezel"] < xs["Lens"] and xs["Lens"] - base_x > 0.020
    lamp_depth_ok = lamp_depth_ok and good
    lamp_depth[s] = {"centre_x": xs, "surface_x": round(base_x, 5), "ok": good}
ok(f"{MODEL}_marker_lens_sits_in_front_of_chrome_bezel_and_gasket_above_theme_layers", lamp_depth_ok, lamp_depth)

# 6. Symmetric rectangular reflectors: gasket < reflective backing < lens < prism.
refl_det = {}
refl_ok = True
for part, (w, h, _, depth) in REFL_PARTS.items():
    for s, sign in (("R", -1), ("L", 1)):
        n = f"FrontReflector_{s}_{part}"
        bb = bounds.get(n)
        if bb is None:
            refl_ok = False
            continue
        cy = (bb["y"][0] + bb["y"][1]) / 2
        cz = (bb["z"][0] + bb["z"][1]) / 2
        sy = bb["y"][1] - bb["y"][0]
        sz = bb["z"][1] - bb["z"][0]
        good = near(cy, sign * REFL_Y, 0.0005) and near(sy, w, 0.0015) and h - 0.0005 <= sz <= h + 0.0025 and abs(cz - REFL_Z) <= 0.004
        refl_ok = refl_ok and good
        refl_det[n] = {"cy": round(cy, 5), "cz": round(cz, 5), "size_yz": [round(sy, 5), round(sz, 5)], "ok": good}
for part in REFL_PARTS:
    r, l = bounds[f"FrontReflector_R_{part}"], bounds[f"FrontReflector_L_{part}"]
    mirror = near(abs(r["y"][0] + l["y"][1]), 0, 1e-5) and near(abs(r["y"][1] + l["y"][0]), 0, 1e-5) \
        and near(max(abs(r["z"][k] - l["z"][k]) for k in (0, 1)), 0, 1e-5) and near(max(abs(r["x"][k] - l["x"][k]) for k in (0, 1)), 0, 1e-5)
    refl_ok = refl_ok and mirror
refl_depth = {}
for s, sign in (("R", -1), ("L", 1)):
    xs = {p: round((bounds[f"FrontReflector_{s}_{p}"]["x"][0] + bounds[f"FrontReflector_{s}_{p}"]["x"][1]) / 2, 5) for p in REFL_PARTS}
    base_x = WC.front_surface_x(sign * REFL_Y, REFL_Z)
    good = xs["Gasket"] < xs["Backing"] < xs["Lens"] < xs["Prism"] and xs["Prism"] - base_x > 0.006
    refl_ok = refl_ok and good
    refl_depth[s] = {"centre_x": xs, "surface_x": round(base_x, 5), "ok": good}
ok(f"{MODEL}_two_clear_reflectors_and_raised_prisms_symmetric_with_expected_sizes_and_depth", refl_ok, {"parts": refl_det, "depth": refl_depth})

# 7. The reflector has an opaque gasket AND an opaque reflective backing behind
# the transparent lens/prism, covering the whole aperture: theme art cannot
# show through, but the backing shows through the clear plastic.
backing_ok = True
backing_det = {}
for s, sign in (("R", -1), ("L", 1)):
    lens = bpy.data.objects[f"FrontReflector_{s}_Lens"]
    prism = bpy.data.objects[f"FrontReflector_{s}_Prism"]
    gasket = bpy.data.objects[f"FrontReflector_{s}_Gasket"]
    backing = bpy.data.objects[f"FrontReflector_{s}_Backing"]
    row = {"backing_bounds": wb(backing), "samples": []}
    lens_samples = [(0.0, 0.0), (0.040, 0.020), (-0.040, 0.020), (0.040, -0.020), (-0.040, -0.020),
                    (0.045, 0.0), (-0.045, 0.0), (0.0, 0.022), (0.0, -0.022)]
    prism_samples = [(0.0, 0.0), (0.025, 0.010), (-0.025, 0.010), (0.025, -0.010), (-0.025, -0.010)]
    for label, pts in (("aperture", lens_samples), ("prism", prism_samples)):
        for dy, dz in pts:
            y, z = sign * REFL_Y + dy, REFL_Z + dz
            g = yz_covered(gasket, y, z)
            bk = yz_covered(backing, y, z)
            l = yz_covered(lens, y, z)
            p = yz_covered(prism, y, z)
            good = g and bk and l and (p if label == "prism" else True)
            backing_ok = backing_ok and good
            row["samples"].append({"surface": label, "dy": dy, "dz": dz, "gasket": g, "backing": bk, "lens": l, "prism": p, "ok": good})
    # dimensions: backing lies entirely within the gasket outline and is fully behind the lens front
    gb, bb, lb = wb(gasket), wb(backing), wb(lens)
    backing_ok = backing_ok and near(bb["y"][1] - bb["y"][0], 0.114, 0.0015) and near(bb["z"][1] - bb["z"][0], 0.062, 0.0025) \
        and bb["y"][0] >= gb["y"][0] - 1e-5 and bb["y"][1] <= gb["y"][1] + 1e-5 \
        and bb["z"][0] >= gb["z"][0] - 1e-5 and bb["z"][1] <= gb["z"][1] + 1e-5 \
        and (bb["x"][0] + bb["x"][1]) / 2 < (lb["x"][0] + lb["x"][1]) / 2
    backing_det[s] = row
ok(f"{MODEL}_opaque_reflective_backing_and_solid_gasket_cover_the_whole_reflector_aperture", backing_ok, backing_det)

# 8. Clear of the front window, emboss and each other in Y/Z.
logo_name = "Body_WolfEmboss" if MODEL == "wolf" else "Body_GrossEmboss"
others = {"window_frame": wb(bpy.data.objects["Window_Front_Frame"]), "emboss": wb(bpy.data.objects[logo_name])}


def overlaps_yz(a, b):
    return min(a["y"][1], b["y"][1]) > max(a["y"][0], b["y"][0]) and min(a["z"][1], b["z"][1]) > max(a["z"][0], b["z"][0])


collisions = []
for n in all_names:
    for on, ob in others.items():
        if overlaps_yz(bounds[n], ob):
            collisions.append([n, on])
# fixtures among themselves (same/opposite side) must not overlap in Y/Z
for i, a in enumerate(all_names):
    for b in all_names[i + 1:]:
        # Gasket/Bezel/Lens of one lamp intentionally overlap in Y/Z; skip same assembly.
        same = "_".join(a.split("_")[:2]) == "_".join(b.split("_")[:2])
        if not same and overlaps_yz(bounds[a], bounds[b]):
            collisions.append([a, b])
emboss_clear = not any(overlaps_yz(bounds[n], others["emboss"]) for n in all_names)
ok(f"{MODEL}_front_fixtures_clear_of_window_emboss_and_opposite_side_fixtures",
   not collisions and emboss_clear and others["window_frame"]["z"][0] > max(bounds[n]["z"][1] for n in all_names),
   {"collisions": collisions, "window_frame": others["window_frame"], "emboss": others["emboss"],
    "min_window_gap_to_fixture_mm": round(1000 * (others["window_frame"]["z"][0] - max(bounds[n]["z"][1] for n in all_names)), 2)})

report = {"model": MODEL, "blend": BLEND, "passed": passed, "failed": failed, "total": passed + failed, "results": results,
          "bounds": {n: {k: [round(v, 5) for v in pair] for k, pair in bb.items()} for n, bb in bounds.items()},
          "materials": mat_info, "users": users}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"FRONT_FIXTURES_QA {MODEL} {passed}/{passed + failed} passed; errors={failed}; report={REPORT.name}")
