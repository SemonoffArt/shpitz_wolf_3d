"""Turn-40 exterior update on an existing deliverable blend (WOLF or GROSS).

Run:
  blender -b deliverables/Shpitz_Wolf.blend  -P _work/tools/update_right_fittings_2027.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/update_right_fittings_2027.py

* Right flank: replaces the three old small fittings with the photo-scaled
  outdoor shower hatch (ShowerHatch_*), fresh-water fill neck (WaterFill_*),
  heater air intake (HeaterIntake_*), and adds the closed folding table
  (FoldingTable_*).  Sources: build_body.py (same builders as a fresh build).
* Rear: rebuilds both red triangle reflectors at 2x (rear light cluster),
  shifts the small rectangular reflector 35 mm inboard for clearance.

Uses the builders from _work/build (WOLF) or _work/gross_build (GROSS), so the
result matches a fresh build.  Geometry is parented to the existing assembly
empties; studio / cameras / notes / all other objects are untouched.
"""
import importlib
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
BUILD = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
sys.path.insert(0, str(BUILD))
WC = importlib.import_module("wolf_common")
# Populate the material registry with the materials already in the delivered
# blend, so every material("...") lookup in the builders reuses them.
WC.MATS.clear()
WC.MATS.update({m.name: m for m in bpy.data.materials})
BU = importlib.import_module("build_under")
BB = importlib.import_module("build_body")

print("UPDATE_RIGHT", Path(bpy.data.filepath).name, "model", MODEL)

def remove_objects(obs):
    meshes = []
    for o in obs:
        if o.type == "MESH":
            meshes.append(o.data)
        bpy.data.objects.remove(o, do_unlink=True)
    removed_meshes = 0
    for me in meshes:
        if me is not None and me.users == 0:
            bpy.data.meshes.remove(me)
            removed_meshes += 1
    return len(meshes), removed_meshes

def attach(objs, empty_name):
    empty = bpy.data.objects.get(empty_name)
    assert empty is not None, empty_name
    for o in objs:
        o.parent = empty
        o.matrix_parent_inverse = Matrix.Identity(4)
        o["assembled_by"] = "update_right_fittings_2027"

coll_entry = bpy.data.collections["03_ENTRY_AND_HATCHES"]
coll_trim = bpy.data.collections["06_LIGHTS_AND_TRIM"]
assert bpy.data.objects.get("ENTRY_Door_Hatches_Vents") is not None
assert bpy.data.objects.get("LIGHTS_Reflectors_Mudflaps") is not None

# ── 1. Remove old small right-side fittings ────────────────────────────────
old = [o for o in bpy.data.objects if o.name.startswith(("ServiceHatch_", "SideLouver_")) or o.name in ("WaterOutlet_RightRear", "Side_ComplianceLabel_R")]
old_names = sorted(o.name for o in old)
nmesh, nmesh_removed = remove_objects(old)
print("REMOVED_OLD_FITTINGS", len(old), "objects,", nmesh_removed, "/", nmesh, "meshes")
assert len(old) == 14, (len(old), old_names)

# ── 2. Build & attach the four photo-scaled right-flank elements ───────────
new_entry = []
new_entry += BB.build_folding_table(coll_entry)
new_entry += BB.build_shower_hatch(coll_entry)
new_entry += BB.build_water_fill_neck(coll_entry)
new_entry += BB.build_heater_intake(coll_entry)
attach(new_entry, "ENTRY_Door_Hatches_Vents")
print("ADDED_RIGHT_FITTINGS", len(new_entry), sorted(o.name for o in new_entry))

# ── 3. Rear reflectors: triangles at 2x, small rectangle shifted inward ───
old_tri = [o for o in bpy.data.objects if o.name.startswith("ReflectorTriangle_")]
assert len(old_tri) == 10, len(old_tri)
remove_objects(old_tri)
new_tri = []
new_tri += BU.build_triangle_reflector("ReflectorTriangle_Left", coll_trim, 0.515, BU.REAR_TRIANGLE_Z, BU.REAR_TRIANGLE_SCALE)
new_tri += BU.build_triangle_reflector("ReflectorTriangle_Right", coll_trim, -0.515, BU.REAR_TRIANGLE_Z, BU.REAR_TRIANGLE_SCALE)
attach(new_tri, "LIGHTS_Reflectors_Mudflaps")
print("REBUILT_TRIANGLES", len(new_tri), "scale", BU.REAR_TRIANGLE_SCALE)
shifted = 0
for o in bpy.data.objects:
    if o.name.startswith("ReflectorSmall_"):
        assert abs(o.location.y) < 1e-9, (o.name, tuple(o.location))
        for v in o.data.vertices:
            v.co.y -= 0.035
        o.data.update()
        shifted += 1
assert shifted == 4, shifted
print("SHIFTED_SMALL_REFLECTOR", shifted, "objects; new centre y=0.365")

# ── 4. Save (no backup) ─────────────────────────────────────────────────────
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print("SAVED", bpy.data.filepath, Path(bpy.data.filepath).stat().st_size, "bytes")
