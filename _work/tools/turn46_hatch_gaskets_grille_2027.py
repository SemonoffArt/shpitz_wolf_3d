"""Turn 46: thinner utility-hatch gaskets (-30% radial width, outer sizes kept),
right WOLF hatch gets the heater-intake grille instead of the old 5-slot louver,
and the right front amber marker is centred under the right hatch (x=2.675).

* Hatch_RightUtility (WOLF only): outer footprint stays 530 x 550 mm (x 2.410..2.940,
  z 0.585..1.135); gasket radial width 0.044 -> 0.0308 m (-30%); all 23 parts
  rebuilt (12 hatch parts + 11 Hatch_RightUtility_Vent_* parts sharing the exact
  heater-intake grille design at base_d=0.028).  Old Hatch_RightUtility_Louver_*
  parts are gone.  Latch bar stays on the wall at (2.451, 1.185).
* Hatch_LeftUtility (WOLF + GROSS): outer footprint stays 455 x 565 mm
  (x 2.1325..2.5875, z 0.6525..1.2175); gasket radial width 0.040 -> 0.028 m
  (-30%); all 18 parts rebuilt, old louver kept.
* SideMarker_Amber_R2 + SideMarker_Gasket_R2: x centre 2.720 -> 2.675
  (centred on the right hatch); z/depth/size unchanged.  Left front marker L2
  remains at x=2.720.
Idempotent: rebuilds from source targets and shifts the R2 group to its target.
Run on each delivered blend; saves in place.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "gross" in Path(bpy.data.filepath).name.lower() else "wolf"
OUT = ROOT / "_work" / "theme46"
OUT.mkdir(parents=True, exist_ok=True)
SRC = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))
import wolf_common as WC  # noqa: E402
import build_body as BB  # noqa: E402

WC.MATS.clear()
WC.MATS.update({m.name: m for m in bpy.data.materials})

HATCH_R = dict(cx=2.675, cz=0.860, w=0.530, h=0.550, r=0.095)
HATCH_L = dict(cx=2.360, cz=0.935, w=0.455, h=0.565, r=0.095)
THICK_R = 0.0308
THICK_L = 0.0280
VENT_MARKER_PARTS = ["Reveal", "Frame", "Backing", "Slat_1", "Slat_2", "Slat_3", "Slat_4",
                     "Screw_1", "Screw_2", "Screw_3", "Screw_4"]


def bbox(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {"x": [min(p.x for p in pts), max(p.x for p in pts)],
            "y": [min(p.y for p in pts), max(p.y for p in pts)],
            "z": [min(p.z for p in pts), max(p.z for p in pts)], "verts": len(pts), "polys": len(ob.data.polygons)}


def group_bbox(names):
    bs = [bbox(bpy.data.objects[n]) for n in names]
    return {k: [min(b[k][0] for b in bs), max(b[k][1] for b in bs)] for k in ("x", "y", "z")}


def center(b, axis):
    return (b[axis][0] + b[axis][1]) / 2


def set_parent_world(ob, parent):
    mw = ob.matrix_world.copy()
    ob.parent = parent
    ob.matrix_parent_inverse = parent.matrix_world.inverted()
    ob.matrix_world = mw


def rebuild_hatch(name, sign, p, thick, **kwargs):
    old = sorted((o for o in bpy.data.objects if o.name.startswith(name + "_")), key=lambda o: o.name)
    assert old, f"no existing {name} parts"
    assert all(o.parent and o.parent.name == "ENTRY_Door_Hatches_Vents" for o in old), name
    assert all(o.users_collection and o.users_collection[0].name == "03_ENTRY_AND_HATCHES" for o in old), name
    old_counts = {o.name: (len(o.data.vertices), len(o.data.polygons)) for o in old}
    for o in old:
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)
    bpy.context.view_layer.update()
    coll = bpy.data.collections.get("03_ENTRY_AND_HATCHES")
    asm = bpy.data.objects.get("ENTRY_Door_Hatches_Vents")
    assert coll is not None and asm is not None
    built = BB.build_hatch(name, coll, sign, p, latch=True, louver=True, hinges=True, thick=thick, **kwargs)
    for o in built:
        set_parent_world(o, asm)
        o["turn46_refresh"] = True
    bpy.context.view_layer.update()
    assert all(o.parent == asm and o.name in coll.objects for o in built), f"parent/coll lost {name}"
    return old_counts, {o.name: (len(o.data.vertices), len(o.data.polygons)) for o in built}


# ── rebuild hatches from the updated source ────────────────────────────────
hatch_report = {}
if MODEL == "wolf":
    old_r, new_r = rebuild_hatch("Hatch_RightUtility", -1, HATCH_R, THICK_R,
                                 louver_center=True, latch_at=(2.451, 1.185), heater_louver=True)
    assert len(new_r) == 23, sorted(new_r)
    assert [k for k in new_r if k.startswith("Hatch_RightUtility_Louver_")] == []
    assert sorted(k for k in new_r if k.startswith("Hatch_RightUtility_Vent_")) == sorted(
        f"Hatch_RightUtility_Vent_{s}" for s in VENT_MARKER_PARTS)
    hatch_report["right_old_counts"] = old_r
    hatch_report["right"] = new_r
else:
    assert not any(o.name.startswith("Hatch_RightUtility_") for o in bpy.data.objects)
    assert len([o for o in bpy.data.objects if o.name.startswith("Hatch_RightUtility_")]) == 0

old_l, new_l = rebuild_hatch("Hatch_LeftUtility", 1, HATCH_L, THICK_L)
assert len(new_l) == 18, sorted(new_l)
assert len([k for k in new_l if k.startswith("Hatch_LeftUtility_Louver_")]) == 6
hatch_report["left_old_counts"] = old_l
hatch_report["left"] = new_l

# ── right front amber marker: bring amber + gasket to hatch centre x=2.675 ──
TARGET_X = 2.675
MARKER = ["SideMarker_Amber_R2", "SideMarker_Gasket_R2"]
assert all(bpy.data.objects.get(n) is not None for n in MARKER)
mb = group_bbox(MARKER)
mx_old = center(mb, "x")
dx = TARGET_X - mx_old
print(f"SHIFT MARKER R2 {MODEL} centre x {mx_old:.5f} -> {TARGET_X:.5f} dx={dx:.5f}")
if abs(dx) > 1e-7:
    for n in MARKER:
        ob = bpy.data.objects[n]
        mw = ob.matrix_world.copy(); inv = mw.inverted()
        for v in ob.data.vertices:
            p = mw @ v.co; p.x += dx; v.co = inv @ p
        ob.data.update()
    bpy.context.view_layer.update()
mb = group_bbox(MARKER)
assert abs(center(mb, "x") - TARGET_X) < 1e-5
marker_amber = bbox(bpy.data.objects["SideMarker_Amber_R2"])
marker_gasket = bbox(bpy.data.objects["SideMarker_Gasket_R2"])
left_marker = bbox(bpy.data.objects["SideMarker_Amber_L2"])
assert abs(center(left_marker, "x") - 2.720) < 1e-5, ("left marker must stay at 2.720", left_marker)
assert abs(center(marker_amber, "x") - 2.675) < 1e-5
assert abs(center(marker_gasket, "x") - 2.675) < 1e-5
assert abs(center(marker_amber, "z") - 0.520) < 1e-5
assert abs(center(marker_gasket, "z") - 0.520) < 1e-5

# ── verification ───────────────────────────────────────────────────────────
report = {"model": MODEL, "blend": bpy.data.filepath, "marker": {
    "amber_R2": marker_amber, "gasket_R2": marker_gasket, "amber_L2": left_marker},
    "hatches": hatch_report}

if MODEL == "wolf":
    g = bbox(bpy.data.objects["Hatch_RightUtility_Gasket"])
    lip = bbox(bpy.data.objects["Hatch_RightUtility_OuterLip"])
    leaf = bbox(bpy.data.objects["Hatch_RightUtility_Leaf"])
    gap = bbox(bpy.data.objects["Hatch_RightUtility_ShadowGap"])
    assert abs(g["x"][0] - 2.410) < 1e-4 and abs(g["x"][1] - 2.940) < 1e-4, g
    assert abs(g["z"][0] - 0.585) < 1e-4 and abs(g["z"][1] - 1.135) < 1e-4, g
    assert abs(lip["x"][0] - 2.403) < 1e-4 and abs(lip["x"][1] - 2.947) < 1e-4, lip
    assert abs(lip["z"][0] - 0.578) < 1e-4 and abs(lip["z"][1] - 1.142) < 1e-4, lip
    assert abs((leaf["x"][1] - leaf["x"][0]) - 0.4504) < 2e-4, leaf
    assert abs((leaf["z"][1] - leaf["z"][0]) - 0.4704) < 2e-4, leaf
    assert abs(center(leaf, "x") - 2.675) < 2e-4 and abs(center(leaf, "z") - 0.860) < 2e-4
    assert abs((gap["x"][1] - gap["x"][0]) - 0.4704) < 2e-4, gap
    inferred_thick = (0.530 - (leaf["x"][1] - leaf["x"][0]) - 0.018) / 2
    assert abs(inferred_thick - 0.0308) < 1e-4, inferred_thick
    lock = bbox(bpy.data.objects["Hatch_RightUtility_Lock_Ring"])
    assert abs(center(lock, "x") - 2.5008) < 2e-4 and abs(center(lock, "z") - 0.878) < 2e-4, lock
    # heater-style grille: centre, size, offsets and per-part topology equal to HeaterIntake
    vframe = bbox(bpy.data.objects["Hatch_RightUtility_Vent_Frame"])
    assert abs(center(vframe, "x") - 2.675) < 1e-4 and abs(center(vframe, "z") - 0.7008) < 1e-4, vframe
    assert abs((vframe["x"][1] - vframe["x"][0]) - 0.090) < 2e-4, vframe
    assert abs((vframe["z"][1] - vframe["z"][0]) - 0.084) < 2e-4, vframe
    assert abs(vframe["y"][0] - (-1.050)) < 3e-4 and abs(vframe["y"][1] - (-1.024)) < 3e-4, vframe
    sign_report = {}
    for suf in VENT_MARKER_PARTS:
        hv = bbox(bpy.data.objects[f"HeaterIntake_{suf}"])
        vv = bbox(bpy.data.objects[f"Hatch_RightUtility_Vent_{suf}"])
        sig_h = (hv["verts"], hv["polys"], round(hv["x"][1] - hv["x"][0], 5), round(hv["z"][1] - hv["z"][0], 5))
        sig_v = (vv["verts"], vv["polys"], round(vv["x"][1] - vv["x"][0], 5), round(vv["z"][1] - vv["z"][0], 5))
        assert sig_h == sig_v, (suf, sig_h, sig_v)
        assert abs(((vv["x"][0] + vv["x"][1]) / 2 - 2.675) - ((hv["x"][0] + hv["x"][1]) / 2 - 0.910)) < 3e-4, suf
        assert abs(((vv["z"][0] + vv["z"][1]) / 2 - 0.7008) - ((hv["z"][0] + hv["z"][1]) / 2 - 0.798)) < 3e-4, suf
        assert abs((vv["y"][0] - hv["y"][0]) - (-0.028)) < 4e-4, (suf, hv["y"], vv["y"])
        sign_report[suf] = {"heater": sig_h, "vent": sig_v}
    # material parity between HeaterIntake and right-hatch Vent parts
    for suf in VENT_MARKER_PARTS:
        hm = bpy.data.objects[f"HeaterIntake_{suf}"].material_slots[0].material.name
        vm = bpy.data.objects[f"Hatch_RightUtility_Vent_{suf}"].material_slots[0].material.name
        assert hm == vm, (suf, hm, vm)
    report["right_hatch"] = {"gasket": g, "lip": lip, "leaf": leaf, "shadow": gap, "lock": lock,
                              "vent_frame": vframe, "inferred_gasket_thickness": inferred_thick,
                              "grille_signatures": sign_report}
    # keep turn-45 wall bar / symmetry facts
    bar = bbox(bpy.data.objects["Hatch_RightUtility_Latch"])
    dp = bbox(bpy.data.objects["EntryDoor_SilverPull"])
    assert abs(center(bar, "z") - 1.185) < 2e-4 and abs(center(dp, "z") - 1.185) < 2e-4
    assert abs((center(bar, "x") - 2.342) - 0.109) < 2e-4 and abs((center(dp, "x") - 2.342) + 0.109) < 2e-4

gL = bbox(bpy.data.objects["Hatch_LeftUtility_Gasket"])
lipL = bbox(bpy.data.objects["Hatch_LeftUtility_OuterLip"])
leafL = bbox(bpy.data.objects["Hatch_LeftUtility_Leaf"])
gapL = bbox(bpy.data.objects["Hatch_LeftUtility_ShadowGap"])
assert abs(gL["x"][0] - 2.1325) < 1e-4 and abs(gL["x"][1] - 2.5875) < 1e-4, gL
assert abs(gL["z"][0] - 0.6525) < 1e-4 and abs(gL["z"][1] - 1.2175) < 1e-4, gL
assert abs(lipL["x"][0] - 2.1255) < 1e-4 and abs(lipL["x"][1] - 2.5945) < 1e-4, lipL
assert abs(lipL["z"][0] - 0.6455) < 1e-4 and abs(lipL["z"][1] - 1.2245) < 1e-4, lipL
assert abs((leafL["x"][1] - leafL["x"][0]) - 0.381) < 2e-4, leafL
assert abs((leafL["z"][1] - leafL["z"][0]) - 0.491) < 2e-4, leafL
assert abs(center(leafL, "x") - 2.360) < 2e-4 and abs(center(leafL, "z") - 0.935) < 2e-4
assert abs((gapL["x"][1] - gapL["x"][0]) - 0.401) < 2e-4, gapL
inferred_thick_l = (0.455 - (leafL["x"][1] - leafL["x"][0]) - 0.018) / 2
assert abs(inferred_thick_l - 0.0280) < 1e-4, inferred_thick_l
lockL = bbox(bpy.data.objects["Hatch_LeftUtility_Lock_Ring"])
assert abs(center(lockL, "x") - 2.2205) < 2e-4 and abs(center(lockL, "z") - 0.953) < 2e-4, lockL
lfL = bbox(bpy.data.objects["Hatch_LeftUtility_Louver_Frame"])
assert abs(center(lfL, "x") - 2.2455) < 2e-4 and abs(center(lfL, "z") - 0.7655) < 2e-4, lfL
assert abs((lfL["x"][1] - lfL["x"][0]) - 0.078) < 2e-4 and abs((lfL["z"][1] - lfL["z"][0]) - 0.070) < 2e-4
# left flank uses +Y; its louver frame is mounted 28..38 mm proud of the wall
assert abs(lfL["y"][0] - 1.023) < 3e-4 and abs(lfL["y"][1] - 1.033) < 3e-4, lfL
report["left_hatch"] = {"gasket": gL, "lip": lipL, "leaf": leafL, "shadow": gapL, "lock": lockL,
                        "louver_frame": lfL, "inferred_gasket_thickness": inferred_thick_l}

bpy.context.view_layer.update()
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
report["saved"] = True
(OUT / f"blend_patch_report_{MODEL}.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
print("TURN46_PATCH_OK", MODEL, "right_objects", len(new_r) if MODEL == "wolf" else 0, "left_objects", len(new_l),
      "marker_x", round(center(mb, "x"), 5))
