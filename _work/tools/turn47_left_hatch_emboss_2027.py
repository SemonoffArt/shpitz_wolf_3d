"""Turn 47:
* Left utility hatch (WOLF + GROSS): rebuilt from source at 530 x 550 mm R95,
  centred under the left-side window at x=0.760, z=0.935; its silver latch bar
  + 2 standoffs and 5-slot louver are removed (9 parts remain: Gasket, OuterLip,
  ShadowGap, Leaf, Lock_Ring, Lock_KeyCylinder, Lock_KeySlot, Hinge_1, Hinge_2).
  Gasket radial width stays 0.028 m (-30% from 0.040) and outer lip is kept.
* Front wordmarks WOLF & GROSS: rebuilt with bundled Manrope.ttf at sizes/centres
  that preserve the old word widths and left clearance; this fixes missing
  strokes in Bahnschrift F (WOLF) and R (GROSS).
* GROSS right front amber marker R2: verified already at x=2.675, same as WOLF
  (turn 46 applied to both).  The accompanying app.js asset-version bump is a
  web change made outside this Blender patch so browsers reload the new GLBs.
Idempotent: rebuilds the left hatch and wordmark meshes to fixed targets.
Run on each blend, saves in place.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "gross" in Path(bpy.data.filepath).name.lower() else "wolf"
OUT = ROOT / "_work" / "theme47"
OUT.mkdir(parents=True, exist_ok=True)
SRC = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))
import wolf_common as WC  # noqa: E402
import build_body as BB  # noqa: E402

WC.MATS.clear()
WC.MATS.update({m.name: m for m in bpy.data.materials})

HATCH_L_NEW = dict(cx=0.760, cz=0.935, w=0.530, h=0.550, r=0.095)
THICK_L = 0.028
EXPECT_LEFT = ["Gasket", "Hinge_1", "Hinge_2", "Leaf", "Lock_KeyCylinder", "Lock_KeySlot",
               "Lock_Ring", "OuterLip", "ShadowGap"]


def bbox(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {"x": [min(p.x for p in pts), max(p.x for p in pts)],
            "y": [min(p.y for p in pts), max(p.y for p in pts)],
            "z": [min(p.z for p in pts), max(p.z for p in pts)],
            "verts": len(pts), "polys": len(ob.data.polygons)}


def info(b):
    return {k: ([round(v, 5) for v in b[k]] if k in ("x", "y", "z") else b[k]) for k in b}


def center(b, ax):
    return (b[ax][0] + b[ax][1]) / 2


def set_parent_world(ob, parent):
    mw = ob.matrix_world.copy()
    ob.parent = parent
    ob.matrix_parent_inverse = parent.matrix_world.inverted()
    ob.matrix_world = mw


# ── left hatch rebuild ──────────────────────────────────────────────────────
old = sorted((o for o in bpy.data.objects if o.name.startswith("Hatch_LeftUtility_")), key=lambda o: o.name)
# 18 objects before turn 47 (latch + louver present), 9 after it; both re-run cleanly.
assert len(old) in (18, 9), (MODEL, len(old), [o.name for o in old])
assert all(o.parent and o.parent.name == "ENTRY_Door_Hatches_Vents" for o in old)
assert all(o.users_collection and o.users_collection[0].name == "03_ENTRY_AND_HATCHES" for o in old)
for o in old:
    me = o.data
    bpy.data.objects.remove(o, do_unlink=True)
    if me.users == 0:
        bpy.data.meshes.remove(me)
bpy.context.view_layer.update()
coll_entry = bpy.data.collections["03_ENTRY_AND_HATCHES"]
asm_entry = bpy.data.objects["ENTRY_Door_Hatches_Vents"]
left_objs = BB.build_hatch("Hatch_LeftUtility", coll_entry, 1, HATCH_L_NEW, latch=False, louver=False,
                           hinges=True, thick=THICK_L)
for o in left_objs:
    set_parent_world(o, asm_entry)
    o["turn47_refresh"] = True
bpy.context.view_layer.update()
assert sorted(o.name for o in left_objs) == sorted(f"Hatch_LeftUtility_{s}" for s in EXPECT_LEFT), sorted(o.name for o in left_objs)
assert len(left_objs) == 9
assert all(o.parent == asm_entry and o.name in coll_entry.objects for o in left_objs)
gL = bbox(bpy.data.objects["Hatch_LeftUtility_Gasket"])
lipL = bbox(bpy.data.objects["Hatch_LeftUtility_OuterLip"])
leafL = bbox(bpy.data.objects["Hatch_LeftUtility_Leaf"])
gapL = bbox(bpy.data.objects["Hatch_LeftUtility_ShadowGap"])
lockL = bbox(bpy.data.objects["Hatch_LeftUtility_Lock_Ring"])
hg1 = bbox(bpy.data.objects["Hatch_LeftUtility_Hinge_1"])
hg2 = bbox(bpy.data.objects["Hatch_LeftUtility_Hinge_2"])
assert abs(gL["x"][0] - 0.495) < 1e-4 and abs(gL["x"][1] - 1.025) < 1e-4, gL
assert abs(gL["z"][0] - 0.660) < 1e-4 and abs(gL["z"][1] - 1.210) < 1e-4, gL
assert abs(lipL["x"][0] - 0.488) < 1e-4 and abs(lipL["x"][1] - 1.032) < 1e-4, lipL
assert abs(lipL["z"][0] - 0.653) < 1e-4 and abs(lipL["z"][1] - 1.217) < 1e-4, lipL
assert abs(center(gL, "x") - 0.760) < 1e-4 and abs(center(gL, "z") - 0.935) < 1e-4
assert abs((leafL["x"][1] - leafL["x"][0]) - 0.456) < 2e-4 and abs((leafL["z"][1] - leafL["z"][0]) - 0.476) < 2e-4, leafL
assert abs(center(leafL, "x") - 0.760) < 2e-4 and abs(center(leafL, "z") - 0.935) < 2e-4
assert abs((gapL["x"][1] - gapL["x"][0]) - 0.476) < 2e-4 and abs((gapL["z"][1] - gapL["z"][0]) - 0.496) < 2e-4, gapL
assert abs(center(lockL, "x") - 0.583) < 2e-4 and abs(center(lockL, "z") - 0.953) < 2e-4, lockL
assert abs(center(hg1, "x") - 1.005) < 2e-4 and abs(center(hg2, "x") - 1.005) < 2e-4
assert abs(center(hg1, "z") - 0.803) < 2e-4 and abs(center(hg2, "z") - 1.067) < 2e-4
assert not any(o.name.startswith(("Hatch_LeftUtility_Latch", "Hatch_LeftUtility_Louver")) for o in bpy.data.objects)
# clearances: left window above, lower amber marker below, wheel arch below
win = bbox(bpy.data.objects["Window_LeftRear_Frame"])
mark = bbox(bpy.data.objects["SideMarker_Gasket_L1"])
assert lipL["z"][1] < win["z"][0] - 0.25, (lipL, win)
assert lipL["z"][0] > mark["z"][1] + 0.02, (lipL, mark)
assert lipL["x"][0] > 0.40 and lipL["x"][1] < 1.10, lipL
left_report = {"gasket": gL, "lip": lipL, "leaf": leafL, "shadow": gapL, "lock": lockL,
               "hinges_z": [center(hg1, "z"), center(hg2, "z")], "names": sorted(o.name for o in left_objs),
               "gap_to_window_m": round(win["z"][0] - lipL["z"][1], 4),
               "gap_to_amber_gasket_m": round(lipL["z"][0] - mark["z"][1], 4)}

# ── front wordmark rebuild ──────────────────────────────────────────────────
asm_lights = bpy.data.objects["LIGHTS_Reflectors_Mudflaps"]
coll_trim = bpy.data.collections["06_LIGHTS_AND_TRIM"]
if MODEL == "wolf":
    specs = [("Body_WolfEmboss_Shadow", "WOLF", "Body_EmbossShadow", 0.0012, 0.0002, 0.0006, 0.31243, 1.876475),
             ("Body_WolfEmboss", "WOLF", "Body_WolfEmboss", 0.0058, 0.0012, 0.0008, 0.30643, 1.884475)]
    size = 0.163414
    target_main = dict(y=[0.10487, 0.50761], z=[1.83494, 1.92832])
else:
    specs = [("Body_GrossWord_Shadow", "GROSS", "Body_EmbossShadow", 0.0012, 0.0002, 0.0006, 0.32816, 1.851948),
             ("Body_GrossEmboss", "GROSS", "Body_WolfEmboss", 0.0058, 0.0012, 0.0008, 0.32216, 1.859948)]
    size = 0.155559
    target_main = dict(y=[0.08431, 0.56001], z=[1.81304, 1.90144])
# remove old wordmark objects
for nm, *_ in specs:
    old = bpy.data.objects.get(nm)
    assert old is not None, nm
    me = old.data
    bpy.data.objects.remove(old, do_unlink=True)
    if me.users == 0:
        bpy.data.meshes.remove(me)
bpy.context.view_layer.update()
assert Path(BB.WORDMARK_FONT).exists(), BB.WORDMARK_FONT
assert BB.WORDMARK_FONT == str(ROOT / "_work" / "tools" / "fonts" / "Manrope.ttf")
text_report = {"font": BB.WORDMARK_FONT, "size": size, "objects": {}}
for nm, word, matn, ext, bev, depth, cu, cv in specs:
    mat = bpy.data.materials.get(matn)
    assert mat is not None, matn
    ob = BB.text_on_surface(nm, word, BB.WORDMARK_FONT, size, BB.front_mapper(0.0, 0.0),
                            center_u=cu, center_v=cv, depth=depth, mat=mat, coll=coll_trim,
                            extrude=ext, bevel=bev, spacing=1.34)
    set_parent_world(ob, asm_lights)
    ob["turn47_wordmark"] = True
    text_report["objects"][nm] = bbox(ob)
bpy.context.view_layer.update()
for nm, *_ in specs:
    ob = bpy.data.objects[nm]
    assert ob.parent == asm_lights and nm in coll_trim.objects
    assert [s.material.name for s in ob.material_slots] == ([s for s in [next(x[2] for x in specs if x[0] == nm)]] or [])
main_nm = [s[0] for s in specs if not s[0].endswith("_Shadow")][0]
mb = bbox(bpy.data.objects[main_nm])
assert abs(mb["y"][0] - target_main["y"][0]) < 3e-4, (main_nm, mb)
assert abs(mb["y"][1] - target_main["y"][1]) < 3e-4, (main_nm, mb)
assert abs(center(mb, "z") - (target_main["z"][0] + target_main["z"][1]) / 2) < 3e-4, (main_nm, mb)
# WOLF keeps its 0.38485 m clear gap; GROSS keeps 0.3643 m (same as before).
assert (mb["y"][0] - bbox(bpy.data.objects["Window_Front_Frame"])["y"][1]) > (0.38 if MODEL == "wolf" else 0.36), "emboss must stay clear of front window"
# right front amber marker already aligned on both models
mR = bbox(bpy.data.objects["SideMarker_Amber_R2"]); mG = bbox(bpy.data.objects["SideMarker_Gasket_R2"])
assert abs(center(mR, "x") - 2.675) < 1e-5 and abs(center(mG, "x") - 2.675) < 1e-5
assert abs(center(mR, "z") - 0.520) < 1e-5
text_report["right_marker"] = {"amber_R2": mR, "gasket_R2": mG, "aligned_to_wolf_x": 2.675}

bpy.context.view_layer.update()
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
report = {"model": MODEL, "blend": bpy.data.filepath, "left_hatch": left_report, "wordmarks": text_report, "saved": True}
(OUT / f"blend_patch_report_{MODEL}.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
print("TURN47_PATCH_OK", MODEL, "left_objs", len(left_objs), "main", main_nm, text_report["objects"][main_nm]["y"], text_report["objects"][main_nm]["z"], "glyph_verts", text_report["objects"][main_nm]["verts"])
