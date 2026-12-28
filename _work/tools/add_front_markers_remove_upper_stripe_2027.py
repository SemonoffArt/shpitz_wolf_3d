"""Turn 43: remove the thin upper front/side stripe and add the white front
clearance lamps and white reflex reflectors shown in the customer's photos.

Sources (_work/build/build_body.py + wolf_common.py, mirrored in gross_build)
hold the same builder; this idempotent patch adds the 12 new objects into the
existing trim collection, parents them under LIGHTS_Reflectors_Mudflaps,
creates Lamp_White / Reflector_White, removes Body_BeltSeam_FrontAndSides and
keeps the rear belt seam.  Existing geometry is untouched.

Run on each delivered blend (saves in place):
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/add_front_markers_remove_upper_stripe_2027.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/add_front_markers_remove_upper_stripe_2027.py
"""
from __future__ import annotations

import importlib
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
SOURCE_DIR = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
OUT = ROOT / "_work" / "theme43"
OUT.mkdir(parents=True, exist_ok=True)
SEAM = "Body_BeltSeam_FrontAndSides"
REAR_SEAM = "Body_BeltSeam_Rear"
COLL = "06_LIGHTS_AND_TRIM"
ASSEMBLY = "LIGHTS_Reflectors_Mudflaps"
TARGETS = (
    ["FrontMarker_R_Gasket", "FrontMarker_R_Bezel", "FrontMarker_R_Lens",
     "FrontReflector_R_Gasket", "FrontReflector_R_Lens", "FrontReflector_R_Prism",
     "FrontMarker_L_Gasket", "FrontMarker_L_Bezel", "FrontMarker_L_Lens",
     "FrontReflector_L_Gasket", "FrontReflector_L_Lens", "FrontReflector_L_Prism"]
)
WANT_MATERIALS = {
    **{f"FrontMarker_{s}_{p}": m for s in ("R", "L") for p, m in (("Gasket", "Plastic_Charcoal"), ("Bezel", "Chrome_Dull"), ("Lens", "Lamp_White"))},
    **{f"FrontReflector_{s}_{p}": m for s in ("R", "L") for p, m in (("Gasket", "RightTrim_Seam"), ("Lens", "Reflector_White"), ("Prism", "Reflector_White"))},
}
WANT_CENTERS = {
    **{f"FrontMarker_{s}_{p}": (-0.860 if s == "R" else 0.860, 1.200) for s in ("R", "L") for p in ("Gasket", "Bezel", "Lens")},
    **{f"FrontReflector_{s}_{p}": (-0.840 if s == "R" else 0.840, 0.580) for s in ("R", "L") for p in ("Gasket", "Lens", "Prism")},
}

sys.path.insert(0, str(SOURCE_DIR))
import wolf_common as WC  # noqa: E402

# Seed the module material map: the builder must reuse the blend's materials.
for name in ("Plastic_Charcoal", "Chrome_Dull", "RightTrim_Seam"):
    m = bpy.data.materials.get(name)
    assert m is not None, f"missing existing material {name}"
    WC.MATS[name] = m
WC.MATS["Lamp_White"] = WC._mat_nodes("Lamp_White", "#edf0ec", metallic=0.0, roughness=0.14, coat=0.55,
                                      coat_roughness=0.05, emission_hex="#fff4dc", emission_strength=0.18)
WC.MATS["Reflector_White"] = WC._mat_nodes("Reflector_White", "#f7f6f0", metallic=0.0, roughness=0.20, coat=0.45,
                                           coat_roughness=0.08, emission_hex="#ffffff", emission_strength=0.06)
BB = importlib.import_module("build_body")

coll = bpy.data.collections.get(COLL)
assert coll is not None, f"missing collection {COLL}"
assembly = bpy.data.objects.get(ASSEMBLY)
assert assembly is not None, f"missing assembly {ASSEMBLY}"
root = bpy.data.objects.get("Shpitz_Gross" if MODEL == "gross" else "Shpitz_Wolf")
assert root is not None
seam = bpy.data.objects.get(SEAM)
existing = [bpy.data.objects.get(n) for n in TARGETS]
already = seam is None and all(existing)
if not already:
    assert seam is not None, f"missing stripe {SEAM} but new objects are not complete"
    assert not any(existing), "partial set of new front fixtures already exists"
    assert bpy.data.objects.get(REAR_SEAM) is not None, "rear belt seam must stay"
    before_objs = len(bpy.data.objects)
    before_meshes = len(bpy.data.meshes)
    objs = BB.build_front_marker_reflectors(coll)
    assert [o.name for o in objs] == list(TARGETS), [o.name for o in objs]
    for o in objs:
        assert o.name in coll.objects, f"{o.name} not linked to {COLL}"
        mw = o.matrix_world.copy()
        o.parent = assembly
        o.matrix_parent_inverse = assembly.matrix_world.inverted()
        o.matrix_world = mw
    # Remove only the thin front+sides seam object and its mesh datablock.
    sm = seam.data
    bpy.data.objects.remove(seam, do_unlink=True)
    try:
        bpy.data.meshes.remove(sm)
    except Exception:
        pass
    bpy.context.view_layer.update()
    assert len(bpy.data.objects) == before_objs + 12 - 1, (len(bpy.data.objects), before_objs)
    assert len(bpy.data.meshes) == before_meshes + 12 - 1, (len(bpy.data.meshes), before_meshes)
else:
    assert bpy.data.objects.get(REAR_SEAM) is not None

# --- verification -----------------------------------------------------------
missing = [n for n in TARGETS if bpy.data.objects.get(n) is None]
assert not missing, missing
assert bpy.data.objects.get(SEAM) is None, "front/side stripe still present"
assert SEAM not in bpy.data.meshes, "front/side stripe mesh still present"
assert bpy.data.objects.get(REAR_SEAM) is not None, "rear belt seam was lost"
assert any(m.name == "Lamp_White" for m in bpy.data.materials)
assert any(m.name == "Reflector_White" for m in bpy.data.materials)

rows = {}
for name in TARGETS:
    o = bpy.data.objects[name]
    me = o.data
    pts = [o.matrix_world @ v.co for v in me.vertices]
    bb = {"x": [min(p.x for p in pts), max(p.x for p in pts)], "y": [min(p.y for p in pts), max(p.y for p in pts)], "z": [min(p.z for p in pts), max(p.z for p in pts)]}
    cy = (bb["y"][0] + bb["y"][1]) / 2
    cz = (bb["z"][0] + bb["z"][1]) / 2
    want_y, want_z = WANT_CENTERS[name]
    mats = [s.material.name if s.material else None for s in o.material_slots]
    # The mapper follows the swept WOLF nose: outward depth along the tilted
    # normal slightly lifts the world-z centre on that model (GROSS is vertical).
    assert abs(cy - want_y) < 0.002 and abs(cz - want_z) < 0.015, (name, cy, cz, want_y, want_z)
    assert mats == [WANT_MATERIALS[name]], (name, mats)
    assert o.parent == assembly, (name, o.parent.name if o.parent else None)
    assert o.name in coll.objects
    rows[name] = {
        "center": [round(cy, 5), round(cz, 5)], "size_yz": [round(bb["y"][1] - bb["y"][0], 5), round(bb["z"][1] - bb["z"][0], 5)],
        "bounds": {k: [round(v, 5) for v in pair] for k, pair in bb.items()},
        "material": mats, "parent": o.parent.name, "vertices": len(me.vertices), "polygons": len(me.polygons),
    }

report = {
    "model": MODEL, "blend": str(Path(bpy.data.filepath).name), "already_patched": already,
    "removed_stripe": SEAM, "rear_seam_kept": REAR_SEAM, "added_objects": TARGETS,
    "new_materials": ["Lamp_White", "Reflector_White"], "objects": rows,
    "object_count": len(bpy.data.objects), "mesh_count": len(bpy.data.meshes),
    "collection": COLL, "assembly": ASSEMBLY,
}
(OUT / f"front_fixtures_patch_{MODEL}.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_mainfile()
print("FRONT_FIXTURES_PATCH", MODEL, "already=", already, "objects=", len(TARGETS), "materials=", ["Lamp_White", "Reflector_White"],
      "stripe_removed=", bpy.data.objects.get(SEAM) is None, "rear_seam=", bpy.data.objects.get(REAR_SEAM) is not None,
      "scene_objects=", len(bpy.data.objects), "blend=", Path(bpy.data.filepath).name)
