"""Turn 48: move the left utility hatch to sit under the vertical left window
(Window_LeftFrontNarrow, x centre 2.360).  All other left-hatch properties from
turn 47 stay: 530 x 550 mm R95, z centre 0.935, gasket radial width 0.028 m,
9 parts only (latch/standoffs and louver remain removed).  Idempotent.
Run on each delivered blend; saves in place.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "gross" in Path(bpy.data.filepath).name.lower() else "wolf"
OUT = ROOT / "_work" / "theme48"
OUT.mkdir(parents=True, exist_ok=True)
SRC = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))
import wolf_common as WC  # noqa: E402
import build_body as BB  # noqa: E402

WC.MATS.clear()
WC.MATS.update({m.name: m for m in bpy.data.materials})
HATCH_L_NEW = dict(cx=2.360, cz=0.935, w=0.530, h=0.550, r=0.095)
EXPECT_LEFT = sorted("Hatch_LeftUtility_" + s for s in
                     ("Gasket", "OuterLip", "ShadowGap", "Leaf", "Lock_Ring", "Lock_KeyCylinder",
                      "Lock_KeySlot", "Hinge_1", "Hinge_2"))


def bbox(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {"x": [min(p.x for p in pts), max(p.x for p in pts)],
            "y": [min(p.y for p in pts), max(p.y for p in pts)],
            "z": [min(p.z for p in pts), max(p.z for p in pts)],
            "verts": len(pts), "polys": len(ob.data.polygons)}


def info(b):
    return {k: ([round(v, 5) for v in b[k]] if k in ("x", "y", "z") else b[k]) for k in b}


def ctr(b, ax):
    return (b[ax][0] + b[ax][1]) / 2


def set_parent_world(ob, parent):
    mw = ob.matrix_world.copy()
    ob.parent = parent
    ob.matrix_parent_inverse = parent.matrix_world.inverted()
    ob.matrix_world = mw


old = sorted((o for o in bpy.data.objects if o.name.startswith("Hatch_LeftUtility_")), key=lambda o: o.name)
assert sorted(o.name for o in old) == EXPECT_LEFT, (MODEL, [o.name for o in old])
assert all(o.parent and o.parent.name == "ENTRY_Door_Hatches_Vents" for o in old)
assert all(o.users_collection and o.users_collection[0].name == "03_ENTRY_AND_HATCHES" for o in old)
for o in old:
    me = o.data
    bpy.data.objects.remove(o, do_unlink=True)
    if me.users == 0:
        bpy.data.meshes.remove(me)
bpy.context.view_layer.update()
coll = bpy.data.collections["03_ENTRY_AND_HATCHES"]
asm = bpy.data.objects["ENTRY_Door_Hatches_Vents"]
built = BB.build_hatch("Hatch_LeftUtility", coll, 1, HATCH_L_NEW, latch=False, louver=False, hinges=True, thick=0.028)
for o in built:
    set_parent_world(o, asm)
    o["turn48_refresh"] = True
bpy.context.view_layer.update()
assert sorted(o.name for o in built) == EXPECT_LEFT and len(built) == 9
assert all(o.parent == asm and o.name in coll.objects for o in built)

gL = bbox(bpy.data.objects["Hatch_LeftUtility_Gasket"])
lipL = bbox(bpy.data.objects["Hatch_LeftUtility_OuterLip"])
leafL = bbox(bpy.data.objects["Hatch_LeftUtility_Leaf"])
gapL = bbox(bpy.data.objects["Hatch_LeftUtility_ShadowGap"])
lockL = bbox(bpy.data.objects["Hatch_LeftUtility_Lock_Ring"])
hg1 = bbox(bpy.data.objects["Hatch_LeftUtility_Hinge_1"])
hg2 = bbox(bpy.data.objects["Hatch_LeftUtility_Hinge_2"])
winL = bbox(bpy.data.objects["Window_LeftFrontNarrow_Frame"])
winRear = bbox(bpy.data.objects["Window_LeftRear_Frame"])
markL2 = bbox(bpy.data.objects["SideMarker_Gasket_L2"])
# target geometry under the vertical left window (centre x=2.360)
assert abs(gL["x"][0] - 2.095) < 1e-4 and abs(gL["x"][1] - 2.625) < 1e-4, gL
assert abs(gL["z"][0] - 0.660) < 1e-4 and abs(gL["z"][1] - 1.210) < 1e-4, gL
assert abs(lipL["x"][0] - 2.088) < 1e-4 and abs(lipL["x"][1] - 2.632) < 1e-4, lipL
assert abs(lipL["z"][0] - 0.653) < 1e-4 and abs(lipL["z"][1] - 1.217) < 1e-4, lipL
assert abs(ctr(gL, "x") - 2.360) < 1e-4 and abs(ctr(gL, "x") - ctr(winL, "x")) < 1e-4, (gL, winL)
assert abs(ctr(gL, "z") - 0.935) < 1e-4
assert abs((leafL["x"][1] - leafL["x"][0]) - 0.456) < 2e-4 and abs((leafL["z"][1] - leafL["z"][0]) - 0.476) < 2e-4, leafL
assert abs(leafL["x"][0] - 2.132) < 2e-4 and abs(leafL["x"][1] - 2.588) < 2e-4
assert abs((gapL["x"][1] - gapL["x"][0]) - 0.476) < 2e-4
assert abs(ctr(lockL, "x") - 2.183) < 2e-4 and abs(ctr(lockL, "z") - 0.953) < 2e-4, lockL
assert abs(ctr(hg1, "x") - 2.605) < 2e-4 and abs(ctr(hg2, "x") - 2.605) < 2e-4
assert abs(ctr(hg1, "z") - 0.803) < 2e-4 and abs(ctr(hg2, "z") - 1.067) < 2e-4
# clearances: vertical window above, lower amber marker L2 to the right, rear window far behind
assert lipL["z"][1] < winL["z"][0] - 0.25, (lipL, winL)
gap_right = markL2["x"][0] - lipL["x"][1]
assert gap_right > 0.02, (lipL, markL2)
assert lipL["x"][0] > winRear["x"][1] + 0.5, (lipL, winRear)
assert lipL["x"][0] > 1.785 and lipL["x"][1] < 3.0, "wheel arch / front clearance"
report = {"model": MODEL, "blend": bpy.data.filepath, "left_hatch": {
    "gasket": gL, "lip": lipL, "leaf": leafL, "shadow": gapL, "lock": lockL,
    "hinge_centres": [[round(ctr(hg1, "x"), 5), round(ctr(hg1, "z"), 5)],
                      [round(ctr(hg2, "x"), 5), round(ctr(hg2, "z"), 5)]],
    "names": sorted(o.name for o in built),
    "vertical_window": {"x": winL["x"], "z": winL["z"], "center_x": round(ctr(winL, "x"), 5)},
    "gap_to_vertical_window_m": round(winL["z"][0] - lipL["z"][1], 4),
    "gap_to_amber_L2_x_m": round(gap_right, 4),
    "rear_window_x": [round(ctr(winRear, "x"), 5), round(ctr(winRear, "z"), 5)]}, "saved": True}

# ── symmetric yellow markers: front L2 moves from 2.720 to 2.675 (= R2) ─────
MARKER = ["SideMarker_Amber_L2", "SideMarker_Gasket_L2"]
assert all(bpy.data.objects.get(n) is not None for n in MARKER)
mbs = [bbox(bpy.data.objects[n]) for n in MARKER]
mx_old = ((mbs[0]["x"][0] + mbs[0]["x"][1]) / 2 + (mbs[1]["x"][0] + mbs[1]["x"][1]) / 2) / 2
dx = 2.675 - mx_old
print(f"SHIFT MARKER L2 {MODEL} centre x {mx_old:.5f} -> 2.67500 dx={dx:.5f}")
if abs(dx) > 1e-7:
    for n in MARKER:
        ob = bpy.data.objects[n]
        mw = ob.matrix_world.copy(); inv = mw.inverted()
        for v in ob.data.vertices:
            p = mw @ v.co; p.x += dx; v.co = inv @ p
        ob.data.update()
    bpy.context.view_layer.update()
mA_L2 = bbox(bpy.data.objects["SideMarker_Amber_L2"]); mG_L2 = bbox(bpy.data.objects["SideMarker_Gasket_L2"])
mA_R2 = bbox(bpy.data.objects["SideMarker_Amber_R2"]); mG_R2 = bbox(bpy.data.objects["SideMarker_Gasket_R2"])
mA_L1 = bbox(bpy.data.objects["SideMarker_Amber_L1"]); mG_L1 = bbox(bpy.data.objects["SideMarker_Gasket_L1"])
mA_R1 = bbox(bpy.data.objects["SideMarker_Amber_R1"]); mG_R1 = bbox(bpy.data.objects["SideMarker_Gasket_R1"])
for nm, b in (("Amber_L2", mA_L2), ("Gasket_L2", mG_L2), ("Amber_R2", mA_R2), ("Gasket_R2", mG_R2)):
    assert abs(ctr(b, "x") - 2.675) < 1e-5, (nm, b)
    assert abs(ctr(b, "z") - 0.520) < 1e-5, (nm, b)
for nm, b in (("Amber_L1", mA_L1), ("Gasket_L1", mG_L1), ("Amber_R1", mA_R1), ("Gasket_R1", mG_R1)):
    assert abs(ctr(b, "x") - 0.625) < 1e-5, (nm, b)
    assert abs(ctr(b, "z") - 0.600) < 1e-5, (nm, b)
# left/right centres and sizes must mirror exactly (x/z identical, y opposite)
for side_l, side_r in ((mA_L2, mA_R2), (mG_L2, mG_R2), (mA_L1, mA_R1), (mG_L1, mG_R1)):
    for ax in ("x", "z"):
        assert abs(ctr(side_l, ax) - ctr(side_r, ax)) < 1e-5
        assert abs((side_l[ax][1] - side_l[ax][0]) - (side_r[ax][1] - side_r[ax][0])) < 2e-4
report["markers"] = {"Amber_L2": mA_L2, "Gasket_L2": mG_L2, "Amber_R2": mA_R2, "Gasket_R2": mG_R2,
                     "Amber_L1": mA_L1, "Gasket_L1": mG_L1, "Amber_R1": mA_R1, "Gasket_R1": mG_R1}
bpy.context.view_layer.update()
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
(OUT / f"blend_patch_report_{MODEL}.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
print("TURN48_PATCH_OK", MODEL, "left_objs", len(built), "gasket_x", [round(v, 4) for v in gL["x"]],
      "gasket_z", [round(v, 4) for v in gL["z"]], "window_x", round(ctr(winL, "x"), 4))
