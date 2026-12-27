"""Geometry QA for the turn-40 right-flank fittings and 2x rear triangle reflectors.

Run on each delivered blend (never saves):
  blender -b deliverables/Shpitz_Wolf.blend  -P _work/tools/right_fittings_qa.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/right_fittings_qa.py

Layout follows the two customer photos, scaled with the 2.00 m body width and
the WOLF/GROSS anchors (rear edge x=0, axle x=1.385, 0.334 m tyre, 0.400 m
arch): folding table 820 x 440 mm at x=0.625,z=1.085; water neck flange
Ø114 mm at x=0.155,z=0.865; outdoor-shower hatch 264 x 182 mm at
x=1.185,z=0.858; heater intake 90 x 84 mm at x=0.910,z=0.798.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
BUILD = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
sys.path.insert(0, str(BUILD))
import wolf_common as WC
import importlib
WC.MATS.clear(); WC.MATS.update({m.name: m for m in bpy.data.materials})
BU = importlib.import_module("build_under")

OUT = ROOT / "_work" / "test_shape"
REPORT = OUT / f"right_fittings_report_{MODEL}.json"
passed = failed = 0
results = []


def ok(name, cond, detail=None):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
    results.append({"name": name, "ok": bool(cond), "detail": detail})
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " " + json.dumps(detail, ensure_ascii=False, default=str)[:1600]))


def fmt(v, n=5):
    return round(float(v), n)


def world_bbox(obs):
    pts = []
    for o in obs:
        if o.type != "MESH":
            continue
        for v in o.data.vertices:
            p = o.matrix_world @ v.co
            pts.append(p)
    if not pts:
        return None
    return {"x": [min(p.x for p in pts), max(p.x for p in pts)],
            "y": [min(p.y for p in pts), max(p.y for p in pts)],
            "z": [min(p.z for p in pts), max(p.z for p in pts)],
            "center": [sum(p.x for p in pts) / len(pts), sum(p.y for p in pts) / len(pts), sum(p.z for p in pts) / len(pts)],
            "verts": len(pts)}


def info(b):
    return {"x": [fmt(v) for v in b["x"]], "y": [fmt(v) for v in b["y"]], "z": [fmt(v) for v in b["z"]],
            "w": fmt(b["x"][1] - b["x"][0]), "h": fmt(b["z"][1] - b["z"][0]), "verts": b["verts"]}


def pref(pref, objs=None):
    return [o for o in (objs if objs is not None else bpy.data.objects) if o.name.startswith(pref)]


def get_one(name):
    o = bpy.data.objects.get(name)
    assert o is not None, name
    return o


arch_r = 0.400
def arch_top_at(x):
    dx = x - WC.WHEEL_X
    if abs(dx) >= arch_r:
        return None
    return WC.WHEEL_Z + (arch_r * arch_r - dx * dx) ** 0.5


# ---------------------------------------------------------------------------
# 1. old parts removed, new parents / collections / counts
# ---------------------------------------------------------------------------
old = [o.name for o in bpy.data.objects if o.name.startswith(("ServiceHatch_", "SideLouver_")) or o.name == "WaterOutlet_RightRear"]
ok(f"{MODEL}_old_small_service_hatch_side_louver_and_water_outlet_removed", not old, old)

PREFIXES = ["FoldingTable_", "ShowerHatch_", "WaterFill_", "HeaterIntake_"]
allnew = [o for o in bpy.data.objects if o.name.startswith(tuple(PREFIXES))]
counts = {p: len(pref(p)) for p in PREFIXES}
entry = bpy.data.objects["ENTRY_Door_Hatches_Vents"]
coll_entry = bpy.data.collections["03_ENTRY_AND_HATCHES"]
parent_ok = all(o.parent == entry for o in allnew)
coll_ok = all(o.name in coll_entry.objects for o in allnew)
ok(f"{MODEL}_new_right_fittings_have_expected_object_counts_and_are_parented_to_entry_group",
   counts == {"FoldingTable_": 18, "ShowerHatch_": 11, "WaterFill_": 16, "HeaterIntake_": 11} and len(allnew) == 56 and parent_ok and coll_ok,
   {"counts": counts, "parent_ok": parent_ok, "collection_ok": coll_ok, "total": len(allnew)})

# ---------------------------------------------------------------------------
# 1b. Theme-neutral fittings + white table frame / themed lid material
# ---------------------------------------------------------------------------
def mat_names(name):
    return [sl.material.name if sl.material else None for sl in bpy.data.objects[name].material_slots]


THEME = ("Body_", "Livery_", "TableLid_Theme")
neutral = {}
bad_neutral = []
for pfx in ("ShowerHatch_", "HeaterIntake_", "WaterFill_"):
    for o in pref(pfx):
        if o.type != "MESH":
            continue
        for m in mat_names(o.name):
            if m is None or any(m.startswith(t) for t in THEME):
                bad_neutral.append((o.name, m))
for nm in ("FoldingTable_Frame", "FoldingTable_RearGasket", "FoldingTable_LatchBezel", "FoldingTable_ShadowReveal",
           "FoldingTable_HingePlate_1", "FoldingTable_HingePlate_2", "FoldingTable_HingePlate_3",
           "FoldingTable_HingeBarrel_1", "FoldingTable_HingeBarrel_2", "FoldingTable_HingeBarrel_3",
           "FoldingTable_LatchPocket", "FoldingTable_LatchPaddle", "FoldingTable_LatchFingerNotch",
           "FoldingTable_Screw_1", "FoldingTable_Screw_2", "FoldingTable_ScrewSlot_1", "FoldingTable_ScrewSlot_2"):
    for m in mat_names(nm):
        if m is None or any(m.startswith(t) for t in THEME):
            bad_neutral.append((nm, m))
neutral = {"frame": mat_names("FoldingTable_Frame"), "gasket": mat_names("FoldingTable_RearGasket"), "latchBezel": mat_names("FoldingTable_LatchBezel"),
           "shower_frame": mat_names("ShowerHatch_Frame"), "shower_leaf": mat_names("ShowerHatch_Leaf"),
           "intake_frame": mat_names("HeaterIntake_Frame"), "water_bezel": mat_names("WaterFill_Bezel"), "water_cap": mat_names("WaterFill_Cap")}
ok(f"{MODEL}_table_frame_and_water_shower_intake_fittings_use_fixed_neutral_materials_never_theme_paints",
   not bad_neutral and neutral["frame"] == ["RightTrim_White"] and neutral["gasket"] == ["RightTrim_Seam"]
   and neutral["latchBezel"] == ["RightTrim_Seam"] and neutral["shower_frame"] == ["RightTrim_White"] and neutral["shower_leaf"] == ["RightTrim_Leaf"]
   and neutral["intake_frame"] == ["RightTrim_White"] and neutral["water_bezel"] == ["Chrome_Dull"] and neutral["water_cap"] == ["Aluminum_Satin"],
   {"materials": neutral, "bad_neutral": bad_neutral})
ok(f"{MODEL}_folding_table_leaf_is_the_only_new_part_with_the_themed_lid_material",
   mat_names("FoldingTable_Leaf") == ["TableLid_Theme"] and bpy.data.materials.get("TableLid_Theme") is not None
   and bpy.data.materials.get("RightTrim_White") is not None,
   {"leaf": mat_names("FoldingTable_Leaf"), "new_materials": sorted(m.name for m in bpy.data.materials if m.name.startswith(("RightTrim_", "TableLid_"))) })
ok(f"{MODEL}_right_side_compliance_ghost_sticker_removed_but_left_one_kept",
   bpy.data.objects.get("Side_ComplianceLabel_R") is None and bpy.data.objects.get("Side_ComplianceLabel_L") is not None,
   {"right": bpy.data.objects.get("Side_ComplianceLabel_R") is not None, "left": bpy.data.objects.get("Side_ComplianceLabel_L") is not None})

# ---------------------------------------------------------------------------
# 2. folding table: size / centre / recessed leaf / details
# ---------------------------------------------------------------------------
frame = world_bbox(pref("FoldingTable_Frame"))
leaf = world_bbox(pref("FoldingTable_Leaf"))
gasket = world_bbox(pref("FoldingTable_RearGasket"))
hinges = pref("FoldingTable_HingePlate_") + pref("FoldingTable_HingeBarrel_")
latches = pref("FoldingTable_Latch")
screws = pref("FoldingTable_Screw_")
det = {"frame": info(frame), "leaf": info(leaf), "gasket": info(gasket), "hinges": len(hinges), "latch_parts": len(latches), "screws": len(screws)}
good = (abs((frame["x"][1] - frame["x"][0]) - 0.820) <= 0.003 and abs((frame["z"][1] - frame["z"][0]) - 0.440) <= 0.003
        and abs(frame["x"][0] - 0.215) <= 0.003 and abs(frame["x"][1] - 1.035) <= 0.003
        and abs(frame["z"][0] - 0.865) <= 0.003 and abs(frame["z"][1] - 1.305) <= 0.003
        and abs((leaf["x"][1] - leaf["x"][0]) - 0.734) <= 0.006 and abs((leaf["z"][1] - leaf["z"][0]) - 0.354) <= 0.006
        # leaf is recessed behind the frame face by ~9 mm (frame front y ~ -1.028, leaf front ~ -1.019)
        and abs(frame["y"][0] - (-1.028)) <= 0.003 and abs(leaf["y"][0] - (-1.019)) <= 0.004 and leaf["y"][0] > frame["y"][0] + 0.004
        and len(pref("FoldingTable_HingePlate_")) == 3 and len(pref("FoldingTable_HingeBarrel_")) == 3
        and len(latches) == 4 and len(screws) == 2 and len(pref("FoldingTable_ScrewSlot_")) == 2
        # entirely below the side window (window bottom z=1.520) and above the amber marker (top z=0.620)
        and frame["z"][1] < 1.520 - 0.15 and frame["z"][0] > 0.620 + 0.20)
ok(f"{MODEL}_folding_table_closed_820x440_recessed_leaf_3_hinges_latch_2_screws_below_window", good, det)

# ---------------------------------------------------------------------------
# 3. shower hatch: size / lock / hinges / arch clearance / gap to table
# ---------------------------------------------------------------------------
sframe = world_bbox(pref("ShowerHatch_Frame"))
sleaf = world_bbox(pref("ShowerHatch_Leaf"))
lockc = world_bbox([get_one("ShowerHatch_LockCylinder")])
lockr = world_bbox([get_one("ShowerHatch_LockRing")])
shge = pref("ShowerHatch_Hinge_")
# min arch distance over the hatch footprint corners (arch is convex upward; clearance measured at the right edge)
right_edge = sframe["x"][1]
arch_top_edge = arch_top_at(right_edge)
min_arch_gap = (sframe["z"][0] - arch_top_edge) if arch_top_edge is not None else 1.0
# also scan the lower edge across the footprint
for k in range(21):
    xx = sframe["x"][0] + (sframe["x"][1] - sframe["x"][0]) * k / 20
    at = arch_top_at(xx)
    if at is not None:
        min_arch_gap = min(min_arch_gap, sframe["z"][0] - at)
det = {"frame": info(sframe), "leaf": info(sleaf), "lock_cylinder": info(lockc), "lock_ring": info(lockr), "hinges": len(shge), "min_arch_gap_mm": fmt(1000 * min_arch_gap, 1), "gap_to_table_mm": fmt(1000 * (sframe["x"][0] - frame["x"][1]), 1)}
good = (abs((sframe["x"][1] - sframe["x"][0]) - 0.264) <= 0.004 and abs((sframe["z"][1] - sframe["z"][0]) - 0.182) <= 0.004
        and abs((sframe["x"][0] + sframe["x"][1]) / 2 - 1.185) <= 0.003 and abs((sframe["z"][0] + sframe["z"][1]) / 2 - 0.858) <= 0.003
        and abs((sleaf["x"][1] - sleaf["x"][0]) - 0.238) <= 0.006 and abs((sleaf["z"][1] - sleaf["z"][0]) - 0.156) <= 0.006
        and abs((lockc["x"][0] + lockc["x"][1]) / 2 - 1.189) <= 0.006 and abs((lockc["z"][0] + lockc["z"][1]) / 2 - 0.868) <= 0.006
        and min_arch_gap > 0.025 and sframe["x"][0] - frame["x"][1] > 0.012
        and lockr["y"][0] <= -1.024 and lockc["y"][0] <= -1.020
        and len(shge) == 2 and len(pref("ShowerHatch_HingePin_")) == 2 and len(pref("ShowerHatch_KeySlot")) == 1)
ok(f"{MODEL}_shower_hatch_264x182_with_key_lock_2_hinges_clears_arch_and_table", good, det)

# ---------------------------------------------------------------------------
# 4. water fill neck: Ø114 bezel, cap, 6 radial grip grooves, 3 screws
# ---------------------------------------------------------------------------
bez = world_bbox(pref("WaterFill_Bezel"))
cap = world_bbox(pref("WaterFill_Cap"))
hub = world_bbox(pref("WaterFill_Hub"))
bx = (bez["x"][0] + bez["x"][1]) / 2; bz = (bez["z"][0] + bez["z"][1]) / 2
grips = pref("WaterFill_Grip_"); wscrew = pref("WaterFill_Screw_")
det = {"bezel": info(bez), "cap": info(cap), "hub": info(hub), "grips": len(grips), "screws": len(wscrew)}
good = (abs((bez["x"][1] - bez["x"][0]) - 0.114) <= 0.004 and abs((bez["z"][1] - bez["z"][0]) - 0.114) <= 0.004
        and abs(bx - 0.155) <= 0.004 and abs(bz - 0.865) <= 0.004
        and abs((cap["x"][1] - cap["x"][0]) - 0.090) <= 0.005 and abs((cap["z"][1] - cap["z"][0]) - 0.090) <= 0.005
        and bez["y"][0] <= -1.017 and bez["y"][0] < cap["y"][0] <= -1.014  # bezel rim proud of the cap
        # clear of the folding table (table left edge 0.215) and above marker (top 0.620)
        and bez["x"][1] < frame["x"][0] - 0.001 and bez["z"][0] > 0.620 + 0.15
        and len(grips) == 6 and len(wscrew) == 3 and len(pref("WaterFill_ScrewSlot_")) == 3 and len(pref("WaterFill_HubSlot")) == 1)
ok(f"{MODEL}_water_fill_neck_114mm_bezel_90mm_cap_6_radial_grips_3_screws_beside_table", good, det)

# ---------------------------------------------------------------------------
# 5. heater air intake: 90x84 louver, 4 slats, 4 corner screws, under table
# ---------------------------------------------------------------------------
hframe = world_bbox(pref("HeaterIntake_Frame"))
hback = world_bbox(pref("HeaterIntake_Backing"))
slats = pref("HeaterIntake_Slat_"); hscrew = pref("HeaterIntake_Screw_")
det = {"frame": info(hframe), "backing": info(hback), "slats": len(slats), "screws": len(hscrew)}
good = (abs((hframe["x"][1] - hframe["x"][0]) - 0.090) <= 0.004 and abs((hframe["z"][1] - hframe["z"][0]) - 0.084) <= 0.004
        and abs((hframe["x"][0] + hframe["x"][1]) / 2 - 0.910) <= 0.003 and abs((hframe["z"][0] + hframe["z"][1]) / 2 - 0.798) <= 0.003
        and hframe["z"][1] < frame["z"][0] - 0.010   # below table bottom 0.865
        and hframe["x"][1] < WC.WHEEL_X - arch_r     # left of the wheel arch (0.985)
        and len(slats) == 4 and len(hscrew) == 4 and all(sl["x"][0] > hback["x"][0] for sl in [world_bbox([s]) for s in slats])
        and hback["y"][0] > hframe["y"][0]  # dark recess behind the white slats/frame
        and max(world_bbox([s])["y"][0] for s in slats) < hback["y"][0] - 0.004
        and max(world_bbox([s])["y"][0] for s in slats) > hframe["y"][0])
ok(f"{MODEL}_heater_intake_90x84_4_slats_4_screws_under_table_left_of_arch", good, det)

# pairwise footprint separation (no overlaps of the four assemblies)
def overlap(a, b):
    return a["x"][0] < b["x"][1] and b["x"][0] < a["x"][1] and a["z"][0] < b["z"][1] and b["z"][0] < a["z"][1]
pairs = {"table_shower": overlap(frame, sframe), "table_water": overlap(frame, bez), "table_intake": overlap(frame, hframe),
         "water_intake": overlap(bez, hframe), "intake_shower": overlap(hframe, sframe)}
ok(f"{MODEL}_four_right_fittings_do_not_overlap_each_other", not any(pairs.values()), pairs)

# ---------------------------------------------------------------------------
# 6. rear triangle reflectors 2x + clearance / small reflector moved inward
# ---------------------------------------------------------------------------
BASE = {  # measured before this turn (both models)
    "Left": {"y": [0.46767759323120117, 0.5623223781585693], "z": [0.9521999955177307, 1.039720892906189]},
    "Right": {"y": [-0.5623223781585693, -0.46767765283584595], "z": [0.9521999955177307, 1.039720892906189]},
}
tri_detail = {}; tri_ok = True
for side in ("Left", "Right"):
    obs = pref(f"ReflectorTriangle_{side}_")
    b = world_bbox(obs)
    base = BASE[side]
    # scaling about pivot (y_center, z_center=REAR_TRIANGLE_Z=0.990) must double every span
    y_span_old = base["y"][1] - base["y"][0]; z_span_old = base["z"][1] - base["z"][0]
    pivot_z = BU.REAR_TRIANGLE_Z
    z_center_expected = pivot_z + 2 * ((base["z"][1] + base["z"][0]) / 2 - pivot_z)
    y_center_expected = (base["y"][0] + base["y"][1]) / 2
    b_yc = (b["y"][0] + b["y"][1]) / 2; b_zc = (b["z"][0] + b["z"][1]) / 2
    good = (len(obs) == 5 and abs((b["y"][1] - b["y"][0]) - 2 * y_span_old) <= 0.001 and abs((b["z"][1] - b["z"][0]) - 2 * z_span_old) <= 0.001
            and abs(b_yc - y_center_expected) <= 0.0008 and abs(b_zc - z_center_expected) <= 0.0008
            and abs(b["x"][0] - (-0.026)) <= 0.001 and abs(b["x"][1] - 0.004) <= 0.001)
    tri_ok = tri_ok and good
    tri_detail[side] = {"bbox": info(b), "y_scale": fmt((b["y"][1] - b["y"][0]) / y_span_old, 4), "z_scale": fmt((b["z"][1] - b["z"][0]) / z_span_old, 4),
                        "center": [fmt(b_yc), fmt(b_zc)], "expected_center": [fmt(y_center_expected), fmt(z_center_expected)], "objects": len(obs),
                        "materials": sorted({m.name for o in obs for m in o.data.materials if m})}
ok(f"{MODEL}_both_red_triangle_reflectors_are_exactly_2x_around_pivots_with_backing_studs_red_lens", tri_ok, tri_detail)

small = world_bbox(pref("ReflectorSmall_"))
left = world_bbox(pref("ReflectorTriangle_Left_"))
tail_l = world_bbox(pref("TailLight_Left_Housing"))
plate = world_bbox(pref("Plate_Frame"))
gap_small_left = left["y"][0] - small["y"][1]
gap_left_tail = tail_l["y"][0] - left["y"][1]
gap_small_plate = small["y"][0] - plate["y"][1]
det = {"small": info(small), "triangle_left": info(left), "tail_left": info(tail_l), "plate": info(plate),
       "small_ycenter": fmt((small["y"][0] + small["y"][1]) / 2), "gap_small_to_left_triangle_mm": fmt(1000 * gap_small_left, 1),
       "gap_left_triangle_to_tail_mm": fmt(1000 * gap_left_tail, 1), "gap_plate_to_small_mm": fmt(1000 * gap_small_plate, 1)}
ok(f"{MODEL}_small_rectangular_reflector_shifted_inboard_to_0p365_and_everything_clears_without_overlap",
   abs((small["y"][0] + small["y"][1]) / 2 - 0.365) <= 0.002 and abs((small["z"][1] - small["z"][0]) - 0.082) <= 0.002
   and abs((small["x"][1] - small["x"][0]) - 0.0175) <= 0.002 and gap_small_left > 0.005 and gap_left_tail > 0.004 and gap_small_plate > 0.010,
   det)

# arch clearances for the right flank fittings + triangles no collision with lamp/bracket rule already checked
report = {"model": MODEL, "blend": Path(bpy.data.filepath).name, "passed": passed, "failed": failed, "total": passed + failed,
          "counts": counts, "results": results}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"RIGHT_FITTINGS_QA {MODEL} {passed}/{passed + failed} passed; errors={failed}; report={REPORT.name}")
raise SystemExit(0 if failed == 0 else 1)
