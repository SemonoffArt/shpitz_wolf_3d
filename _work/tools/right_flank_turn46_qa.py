"""Turn-46 geometry QA (WOLF + GROSS, read-only).

Checks:
* utility-hatch gaskets are 30% thinner radially while outer hatch footprints stay:
  WOLF right 530 x 550 mm, left 455 x 565 mm (x/z bounds and outer lip unchanged);
* WOLF right hatch gets the exact heater-intake grille (11 Hatch_RightUtility_Vent_*
  parts: reveal, frame, backing, 4 tilted slats, 4 screws) instead of the old
  5-slot louver; the heater intake under the table is unchanged;
* the right front amber marker + gasket move from x=2.720 to x=2.675 (hatch centre);
  the left front marker stays at x=2.720;
* turn-45 invariants (lamp, round vent, door/wall bars) and object counts hold.

Run on each blend:
  blender -b deliverables/Shpitz_Wolf.blend  -P _work/tools/right_flank_turn46_qa.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/right_flank_turn46_qa.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "gross" in Path(bpy.data.filepath).name.lower() else "wolf"
BUILD = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
sys.path.insert(0, str(BUILD))
import wolf_common as WC  # noqa: E402

OUT = ROOT / "_work" / "test_shape"
OUT.mkdir(parents=True, exist_ok=True)
REPORT = OUT / f"right_flank_turn46_report_{MODEL}.json"
passed = failed = 0
results = []


def ok(name, cond, detail=None):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
    results.append({"name": name, "ok": bool(cond), "detail": detail})
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " " + json.dumps(detail, ensure_ascii=False, default=str)[:2000]))


def near(a, b, tol=1e-5):
    return abs(a - b) <= tol


def box(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {"x": [min(p.x for p in pts), max(p.x for p in pts)],
            "y": [min(p.y for p in pts), max(p.y for p in pts)],
            "z": [min(p.z for p in pts), max(p.z for p in pts)],
            "verts": len(pts), "polys": len(ob.data.polygons)}


def info(b):
    return {k: ([round(v, 5) for v in b[k]] if k in ("x", "y", "z") else b[k]) for k in b}


def ctr(b, ax):
    return (b[ax][0] + b[ax][1]) / 2


def dim(b, ax):
    return b[ax][1] - b[ax][0]


def group(names):
    bs = [box(bpy.data.objects[n]) for n in names]
    return {"x": [min(b["x"][0] for b in bs), max(b["x"][1] for b in bs)],
            "y": [min(b["y"][0] for b in bs), max(b["y"][1] for b in bs)],
            "z": [min(b["z"][0] for b in bs), max(b["z"][1] for b in bs)]}


def overlaps(a, b, eps=0.0):
    return (a["x"][0] < b["x"][1] - eps and b["x"][0] < a["x"][1] - eps
            and a["y"][0] < b["y"][1] - eps and b["y"][0] < a["y"][1] - eps
            and a["z"][0] < b["z"][1] - eps and b["z"][0] < a["z"][1] - eps)


def mats(n):
    return [s.material.name if s.material else None for s in bpy.data.objects[n].material_slots]


def objs(pfx):
    return sorted((o for o in bpy.data.objects if o.name.startswith(pfx)), key=lambda o: o.name)


# ── counts ──────────────────────────────────────────────────────────────────
skip = set()
for c in bpy.data.collections:
    if c.name.startswith("STUDIO"):
        for o in c.objects:
            skip.add(o.name)
camp = [o for o in bpy.data.objects if o.name not in skip and o.type in {"MESH", "EMPTY"}
        and not o.name.startswith(("STUDIO_", "CAM_", "LIGHT_", "Studio_"))]
tris = 0
for o in camp:
    if o.type == "MESH":
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
keep = {"01_BODY", "02_GLAZING", "03_ENTRY_AND_HATCHES", "04_CHASSIS", "05_WHEELS", "06_LIGHTS_AND_TRIM"}
base_names = set()
for cn in keep:
    c = bpy.data.collections.get(cn)
    if c:
        for o in c.objects:
            base_names.add(o.name)
base = [o for o in camp if o.name in base_names]
base_tris = 0
for o in base:
    if o.type == "MESH":
        o.data.calc_loop_triangles()
        base_tris += len(o.data.loop_triangles)
counts = {"camp_objs": len(camp), "camp_meshes": sum(1 for o in camp if o.type == "MESH"), "camp_tris": tris,
          "base_meshes": sum(1 for o in base if o.type == "MESH"), "base_tris": base_tris}
exp_counts = ({"camp_objs": 578, "camp_meshes": 567, "camp_tris": 270900,
               "base_meshes": 443, "base_tris": 209188} if MODEL == "wolf" else
              {"camp_objs": 554, "camp_meshes": 543, "camp_tris": 276528,
               "base_meshes": 419, "base_tris": 214816})
ok(f"{MODEL}_camp_and_base_counts_match_turn46_expected", counts == exp_counts, {"got": counts, "want": exp_counts})

# ── right hatch (WOLF) ─────────────────────────────────────────────────────┬
VENT_PARTS = ["Reveal", "Frame", "Backing", "Slat_1", "Slat_2", "Slat_3", "Slat_4",
              "Screw_1", "Screw_2", "Screw_3", "Screw_4"]
HATCH_BASE = ["Gasket", "OuterLip", "ShadowGap", "Leaf", "Lock_Ring", "Lock_KeyCylinder", "Lock_KeySlot",
              "Latch", "LatchStandoff_L", "LatchStandoff_R", "Hinge_1", "Hinge_2"]
if MODEL == "wolf":
    right_names = [o.name for o in objs("Hatch_RightUtility_")]
    exp_names = sorted([f"Hatch_RightUtility_{s}" for s in HATCH_BASE] +
                       [f"Hatch_RightUtility_Vent_{s}" for s in VENT_PARTS])
    ok("wolf_right_hatch_has_12_hatch_parts_plus_11_heater_grille_parts_and_no_old_louver",
       sorted(right_names) == exp_names and len(right_names) == 23
       and not [n for n in right_names if n.startswith("Hatch_RightUtility_Louver_")],
       {"names": right_names})
    g = box(bpy.data.objects["Hatch_RightUtility_Gasket"])
    lip = box(bpy.data.objects["Hatch_RightUtility_OuterLip"])
    leaf = box(bpy.data.objects["Hatch_RightUtility_Leaf"])
    gap = box(bpy.data.objects["Hatch_RightUtility_ShadowGap"])
    thick = (0.530 - dim(leaf, "x") - 0.018) / 2
    outer_ok = (near(g["x"][0], 2.410, 1e-4) and near(g["x"][1], 2.940, 1e-4)
                and near(g["z"][0], 0.585, 1e-4) and near(g["z"][1], 1.135, 1e-4)
                and near(dim(g, "x"), 0.530, 1e-4) and near(dim(g, "z"), 0.550, 1e-4)
                and near(lip["x"][0], 2.403, 1e-4) and near(lip["x"][1], 2.947, 1e-4)
                and near(lip["z"][0], 0.578, 1e-4) and near(lip["z"][1], 1.142, 1e-4)
                and near(ctr(g, "x"), 2.675, 1e-4) and near(ctr(g, "z"), 0.860, 1e-4))
    seal_ok = (near(thick, 0.044 * 0.7, 1e-4) and near(thick, 0.0308, 1e-4)
               and near(dim(leaf, "x"), 0.530 - 2 * 0.0308 - 0.018, 2e-4)
               and near(dim(leaf, "z"), 0.550 - 2 * 0.0308 - 0.018, 2e-4)
               and near(ctr(leaf, "x"), 2.675, 2e-4) and near(ctr(leaf, "z"), 0.860, 2e-4)
               and near(dim(gap, "x"), 0.530 - 2 * 0.0308 - 0.008 + 0.010, 2e-4)
               and mats("Hatch_RightUtility_Gasket") == ["Plastic_BlackTrim"]
               and mats("Hatch_RightUtility_OuterLip") == ["Rubber_Black"]
               and all(o.parent and o.parent.name == "ENTRY_Door_Hatches_Vents" for o in objs("Hatch_RightUtility_"))
               and all(o.name in bpy.data.collections["03_ENTRY_AND_HATCHES"].objects for o in objs("Hatch_RightUtility_")))
    ok("wolf_right_hatch_gasket_30pct_thinner_radially_044_to_0308_outer_footprint_and_lip_unchanged",
       outer_ok and seal_ok, {"gasket": info(g), "lip": info(lip), "leaf": info(leaf), "shadow": info(gap),
                             "inferred_gasket_width": round(thick, 5)})

    # heater grille parity, center, dimensions and placement inside the leaf
    frame = box(bpy.data.objects["Hatch_RightUtility_Vent_Frame"])
    reveal = box(bpy.data.objects["Hatch_RightUtility_Vent_Reveal"])
    backing = box(bpy.data.objects["Hatch_RightUtility_Vent_Backing"])
    grille_center = (2.675, 0.7008)
    vent_geom_ok = (near(ctr(frame, "x"), grille_center[0], 1e-4) and near(ctr(frame, "z"), grille_center[1], 1e-4)
                    and near(dim(frame, "x"), 0.090, 2e-4) and near(dim(frame, "z"), 0.084, 2e-4)
                    and near(frame["y"][0], -1.050, 3e-4) and near(frame["y"][1], -1.024, 3e-4)
                    and near(reveal["x"][0], 2.626, 2e-4) and near(reveal["x"][1], 2.724, 2e-4)
                    and near(reveal["z"][0], 0.6548, 2e-4) and near(reveal["z"][1], 0.7468, 2e-4)
                    and frame["x"][0] > leaf["x"][0] + 0.10 and frame["x"][1] < leaf["x"][1] - 0.10
                    and frame["z"][0] > leaf["z"][0] + 0.02 and frame["z"][1] < leaf["z"][1] - 0.20)
    signatures = {}
    parity_ok = True
    for suf in VENT_PARTS:
        hv = box(bpy.data.objects[f"HeaterIntake_{suf}"])
        vv = box(bpy.data.objects[f"Hatch_RightUtility_Vent_{suf}"])
        sh = (hv["verts"], hv["polys"], round(dim(hv, "x"), 5), round(dim(hv, "z"), 5))
        sv = (vv["verts"], vv["polys"], round(dim(vv, "x"), 5), round(dim(vv, "z"), 5))
        if sh != sv:
            parity_ok = False
        if not near((ctr(vv, "x") - 2.675), (ctr(hv, "x") - 0.910), 3e-4):
            parity_ok = False
        if not near((ctr(vv, "z") - 0.7008), (ctr(hv, "z") - 0.798), 3e-4):
            parity_ok = False
        if not near((vv["y"][0] - hv["y"][0]), -0.028, 4e-4):
            parity_ok = False
        if mats(f"HeaterIntake_{suf}") != mats(f"Hatch_RightUtility_Vent_{suf}"):
            parity_ok = False
        signatures[suf] = {"heater": sh, "vent": sv, "mat": mats(f"Hatch_RightUtility_Vent_{suf}")}
    ok("wolf_right_hatch_vent_is_exact_same_90x84_heater_grille_4_slats_4_screws_11_parts_on_leaf",
       vent_geom_ok and parity_ok and len(VENT_PARTS) == 11, {"frame": info(frame), "reveal": info(reveal),
                                                             "backing": info(backing), "signatures": signatures})
    # no overlap with lock / hinges; grille inside leaf; heater intake unchanged
    lock = box(bpy.data.objects["Hatch_RightUtility_Lock_Ring"])
    hinge_boxes = [box(bpy.data.objects[f"Hatch_RightUtility_Hinge_{i}"]) for i in (1, 2)]
    grille_all = group([f"Hatch_RightUtility_Vent_{s}" for s in VENT_PARTS])
    clear_ok = all(not overlaps(grille_all, b, 0.001) for b in [lock] + hinge_boxes)
    hi_frame = box(bpy.data.objects["HeaterIntake_Frame"])
    heater_ok = (len(objs("HeaterIntake_")) == 11 and near(ctr(hi_frame, "x"), 0.910, 1e-4)
                 and near(ctr(hi_frame, "z"), 0.798, 1e-4) and near(dim(hi_frame, "x"), 0.090, 2e-4)
                 and near(dim(hi_frame, "z"), 0.084, 2e-4))
    ok("wolf_right_grille_clears_lock_and_hinges_and_heater_intake_under_table_unchanged",
       clear_ok and heater_ok, {"grille": info(grille_all), "lock": info(lock), "heater_frame": info(hi_frame)})
else:
    ok("gross_still_has_no_right_hatch_or_right_hatch_vent",
       not any(o.name.startswith("Hatch_RightUtility_") for o in bpy.data.objects),
       {"found": [o.name for o in bpy.data.objects if o.name.startswith("Hatch_RightUtility_")]})

# ── left hatch (both) ───────────────────────────────────────────────────────
left_names = [o.name for o in objs("Hatch_LeftUtility_")]
exp_left = sorted([f"Hatch_LeftUtility_{s}" for s in HATCH_BASE] +
                  ["Hatch_LeftUtility_Louver_Frame"] + [f"Hatch_LeftUtility_Louver_Slot_{i}" for i in range(1, 6)])
ok(f"{MODEL}_left_hatch_keeps_18_parts_and_classic_5_slot_louver",
   sorted(left_names) == exp_left and len(left_names) == 18
   and all(o.parent and o.parent.name == "ENTRY_Door_Hatches_Vents" for o in objs("Hatch_LeftUtility_")),
   {"names": left_names})
gL = box(bpy.data.objects["Hatch_LeftUtility_Gasket"])
lipL = box(bpy.data.objects["Hatch_LeftUtility_OuterLip"])
leafL = box(bpy.data.objects["Hatch_LeftUtility_Leaf"])
gapL = box(bpy.data.objects["Hatch_LeftUtility_ShadowGap"])
thickL = (0.455 - dim(leafL, "x") - 0.018) / 2
lfL = box(bpy.data.objects["Hatch_LeftUtility_Louver_Frame"])
left_outer_ok = (near(gL["x"][0], 2.1325, 1e-4) and near(gL["x"][1], 2.5875, 1e-4)
                 and near(gL["z"][0], 0.6525, 1e-4) and near(gL["z"][1], 1.2175, 1e-4)
                 and near(dim(gL, "x"), 0.455, 1e-4) and near(dim(gL, "z"), 0.565, 1e-4)
                 and near(lipL["x"][0], 2.1255, 1e-4) and near(lipL["x"][1], 2.5945, 1e-4)
                 and near(lipL["z"][0], 0.6455, 1e-4) and near(lipL["z"][1], 1.2245, 1e-4))
left_seal_ok = (near(thickL, 0.040 * 0.7, 1e-4) and near(thickL, 0.028, 1e-4)
                and near(dim(leafL, "x"), 0.455 - 2 * 0.028 - 0.018, 2e-4)
                and near(dim(leafL, "z"), 0.565 - 2 * 0.028 - 0.018, 2e-4)
                and near(ctr(leafL, "x"), 2.360, 2e-4) and near(ctr(leafL, "z"), 0.935, 2e-4)
                and near(dim(gapL, "x"), 0.455 - 2 * 0.028 - 0.008 + 0.010, 2e-4)
                and mats("Hatch_LeftUtility_Gasket") == ["Plastic_BlackTrim"]
                and mats("Hatch_LeftUtility_OuterLip") == ["Rubber_Black"]
                and all(mats(f"Hatch_LeftUtility_Louver_Slot_{i}") == ["Plastic_Charcoal"] for i in range(1, 6)))
louver_ok = (near(ctr(lfL, "x"), 2.2455, 2e-4) and near(ctr(lfL, "z"), 0.7655, 2e-4)
             and near(dim(lfL, "x"), 0.078, 2e-4) and near(dim(lfL, "z"), 0.070, 2e-4)
             and near(lfL["y"][0], 1.023, 3e-4) and near(lfL["y"][1], 1.033, 3e-4)
             and near(ctr(box(bpy.data.objects["Hatch_LeftUtility_Lock_Ring"]), "x"), 2.2205, 2e-4))
ok(f"{MODEL}_left_hatch_gasket_30pct_thinner_040_to_028_outer_footprint_and_louver_style_kept",
   left_outer_ok and left_seal_ok and louver_ok,
   {"gasket": info(gL), "lip": info(lipL), "leaf": info(leafL), "shadow": info(gapL),
    "inferred_gasket_width": round(thickL, 5), "louver": info(lfL)})

# ── amber markers ───────────────────────────────────────────────────────────
mr_amber = box(bpy.data.objects["SideMarker_Amber_R2"])
mr_gask = box(bpy.data.objects["SideMarker_Gasket_R2"])
ml_amber = box(bpy.data.objects["SideMarker_Amber_L2"])
r1_amber = box(bpy.data.objects["SideMarker_Amber_R1"])
marker_ok = (near(ctr(mr_amber, "x"), 2.675, 1e-5) and near(ctr(mr_gask, "x"), 2.675, 1e-5)
             and near(ctr(mr_amber, "z"), 0.520, 1e-4) and near(ctr(mr_gask, "z"), 0.520, 1e-4)
             and near(dim(mr_amber, "x"), 0.085, 2e-4) and near(dim(mr_amber, "z"), 0.040, 2e-4)
             and near(dim(mr_gask, "x"), 0.093, 2e-4) and near(dim(mr_gask, "z"), 0.048, 2e-4)
             and near(ctr(ml_amber, "x"), 2.720, 1e-5) and near(ctr(r1_amber, "x"), 0.625, 1e-5)
             and mats("SideMarker_Amber_R2") == ["Warning_Orange"]
             and mats("SideMarker_Gasket_R2") == ["Rubber_Black"])
ok(f"{MODEL}_right_front_amber_marker_and_gasket_centred_at_x2675_under_hatch_left_marker_kept",
   marker_ok, {"amber_R2": info(mr_amber), "gasket_R2": info(mr_gask),
               "left_marker_L2": info(ml_amber), "rear_marker_R1": info(r1_amber)})

# ── turn-45 invariants kept ─────────────────────────────────────────────────
pb = group(["PorchLight_Housing", "PorchLight_LED_1", "PorchLight_LED_2", "PorchLight_LED_3", "PorchLight_LED_4", "PorchLight_LED_5"])
vb = group(["Vent_RightFront_Bezel", "Vent_RightFront_Backing", "Vent_RightFront_Slat_1", "Vent_RightFront_Slat_2",
            "Vent_RightFront_Slat_3", "Vent_RightFront_Slat_4", "Vent_RightFront_Slat_5"])
dp = box(bpy.data.objects["EntryDoor_SilverPull"])
ok(f"{MODEL}_turn45_shared_features_lamp_x1550_z2215_vent_z1740_door_pull_z1185_unchanged",
   near(ctr(pb, "x"), 1.550, 2e-4) and near(ctr(pb, "z"), 2.215, 2e-4)
   and near(ctr(vb, "x"), 2.565, 2e-4) and near(ctr(vb, "z"), 1.740, 2e-4)
   and near(ctr(dp, "x"), 2.233, 2e-4) and near(ctr(dp, "z"), 1.185, 2e-4)
   and near(WC.SIDE_WIN_R["cz"], 1.740, 1e-6),
   {"porch_center": [round(ctr(pb, "x"), 4), round(ctr(pb, "z"), 4)],
    "vent_center": [round(ctr(vb, "x"), 4), round(ctr(vb, "z"), 4)],
    "door_pull_z": round(ctr(dp, "z"), 4)})

if MODEL == "wolf":
    bar = box(bpy.data.objects["Hatch_RightUtility_Latch"])
    ok("wolf_wall_bar_still_x2451_z1185_symmetric_to_door_bar_about_hinge_line",
       near(ctr(bar, "x"), 2.451, 2e-4) and near(ctr(bar, "z"), 1.185, 2e-4)
       and near((ctr(bar, "x") - 2.342) + (ctr(dp, "x") - 2.342), 0.0, 2e-4),
       {"wall_bar": info(bar), "door_bar_x": round(ctr(dp, "x"), 4)})

report = {"model": MODEL, "blend": Path(bpy.data.filepath).name, "passed": passed, "failed": failed,
          "total": passed + failed, "counts": counts, "results": results}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"RIGHT_FLANK_TURN46_QA {MODEL} {passed}/{passed + failed} passed; errors={failed}; report={REPORT.name}")
raise SystemExit(0 if failed == 0 else 1)
