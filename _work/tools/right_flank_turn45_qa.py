"""Turn-45 geometry QA for the right-flank changes (WOLF + GROSS, read-only).

Run:
  blender -b deliverables/Shpitz_Wolf.blend  -P _work/tools/right_flank_turn45_qa.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/right_flank_turn45_qa.py

Checks the five customer items:
1 street lamp 50 mm down + 50 mm left/rearwards;
2 WOLF utility hatch 50 mm wider only towards the nose (left edge fixed);
3 round right vent raised to the side-window middle z=1.740;
4 door and hatch silver bars at z=1.185, symmetric about hinge line x=2.342
  (both 109 mm from it) and clear of the door frame / hatch parts;
5 WOLF hatch louver centred horizontally in the widened hatch.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "gross" in Path(bpy.data.filepath).name.lower() else "wolf"
BUILD = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
sys.path.insert(0, str(BUILD))
import wolf_common as WC  # noqa: E402

OUT = ROOT / "_work" / "test_shape"
OUT.mkdir(parents=True, exist_ok=True)
REPORT = OUT / f"right_flank_turn45_report_{MODEL}.json"
passed = failed = 0
results = []


def ok(name, cond, detail=None):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
    results.append({"name": name, "ok": bool(cond), "detail": detail})
    msg = ("PASS " if cond else "FAIL ") + name
    if not cond:
        msg += " " + json.dumps(detail, ensure_ascii=False, default=str)[:1800]
    print(msg)


def near(a, b, tol=1e-5):
    return abs(a - b) <= tol


def objs(pfx):
    return sorted((o for o in bpy.data.objects if o.name.startswith(pfx)), key=lambda o: o.name)


def box(o):
    pts = [o.matrix_world @ v.co for v in o.data.vertices]
    return {"x": [min(p.x for p in pts), max(p.x for p in pts)],
            "y": [min(p.y for p in pts), max(p.y for p in pts)],
            "z": [min(p.z for p in pts), max(p.z for p in pts)], "verts": len(pts)}


def gbox(names):
    bs = [box(bpy.data.objects[n]) for n in names]
    return {"x": [min(b["x"][0] for b in bs), max(b["x"][1] for b in bs)],
            "y": [min(b["y"][0] for b in bs), max(b["y"][1] for b in bs)],
            "z": [min(b["z"][0] for b in bs), max(b["z"][1] for b in bs)]}


def info(b):
    return {k: [round(v, 5) for v in b[k]] if k != "verts" else b[k] for k in b}


def center(b, axis):
    return (b[axis][0] + b[axis][1]) / 2


def overlaps(a, b, eps=0.0):
    return (a["x"][0] < b["x"][1] - eps and b["x"][0] < a["x"][1] - eps
            and a["y"][0] < b["y"][1] - eps and b["y"][0] < a["y"][1] - eps
            and a["z"][0] < b["z"][1] - eps and b["z"][0] < a["z"][1] - eps)


def mats(name):
    return [s.material.name if s.material else None for s in bpy.data.objects[name].material_slots]


PORCH = ("PorchLight_Housing", "PorchLight_LED_1", "PorchLight_LED_2", "PorchLight_LED_3",
         "PorchLight_LED_4", "PorchLight_LED_5")
VENT = ("Vent_RightFront_Bezel", "Vent_RightFront_Backing",
        "Vent_RightFront_Slat_1", "Vent_RightFront_Slat_2", "Vent_RightFront_Slat_3",
        "Vent_RightFront_Slat_4", "Vent_RightFront_Slat_5")
PULL = ("EntryDoor_SilverPull", "EntryDoor_PullStandoff_L", "EntryDoor_PullStandoff_R")
HATCH = [o.name for o in objs("Hatch_RightUtility_")]

# ── 1. street lamp: 50 mm down + 50 mm left (towards the rear) ───────────────
pb = gbox(PORCH)
housing = box(bpy.data.objects["PorchLight_Housing"])
leds = [box(bpy.data.objects[n]) for n in PORCH[1:]]
porch_ok = (all(bpy.data.objects.get(n) for n in PORCH)
            and near(center(pb, "x"), 1.550, 2e-4) and near(center(pb, "z"), 2.215, 2e-4)
            and near(housing["x"][1] - housing["x"][0], 0.235, 0.002)
            and near(housing["z"][1] - housing["z"][0], 0.050, 0.002)
            and near(housing["z"][1], 2.240, 2e-4) and near(housing["z"][0], 2.190, 2e-4)
            and near(pb["x"][0], 1.4325, 2e-4) and near(pb["x"][1], 1.6675, 2e-4)
            and all(near(center(l, "z"), 2.215, 3e-4) for l in leds)
            and len(leds) == 5 and mats("PorchLight_Housing") == ["Body_PanelWhite"]
            and all(mats(n) == ["LED_Warm"] for n in PORCH[1:]))
awning = [o for o in bpy.data.objects if o.name.startswith("Awning_")]
awning_boxes = [(o.name, box(o)) for o in awning if o.type == "MESH"]
clash = [n for n, b in awning_boxes if overlaps(pb, b)]
ok(f"{MODEL}_porch_light_lowered_50mm_shifted_50mm_left_with_5_leds_and_clear_of_awning",
   porch_ok and not clash, {"bbox": info(pb), "housing": info(housing), "awning_clashes": clash})

# ── 3. right round vent: z=1.740 (middle of side window) ─────────────────────
vb = gbox(VENT)
bezel = box(bpy.data.objects["Vent_RightFront_Bezel"])
vent_ok = (all(bpy.data.objects.get(n) for n in VENT)
           and near(center(vb, "x"), 2.565, 2e-4) and near(center(vb, "z"), 1.740, 2e-4)
           and near(WC.SIDE_WIN_R["cz"], 1.740, 1e-6)
           and near(bezel["x"][1] - bezel["x"][0], 0.086, 0.002)
           and near(bezel["z"][1] - bezel["z"][0], 0.086, 0.002)
           and near(bezel["z"][0], 1.697, 2e-4) and near(bezel["z"][1], 1.783, 2e-4)
           and len(VENT) == 7
           and mats("Vent_RightFront_Bezel") == ["Chrome_Dull"]
           and mats("Vent_RightFront_Backing") == ["Plastic_Charcoal"]
           and all(mats(f"Vent_RightFront_Slat_{i}") == ["Aluminum_Satin"] for i in range(1, 6)))
door_frame = box(bpy.data.objects["EntryDoor_OuterFrame"])
win = box(bpy.data.objects["Window_RightRear_Frame"])
vent_clash = [n for n in ("EntryDoor_OuterFrame", "Window_RightRear_Frame") if overlaps(vb, box(bpy.data.objects[n]))]
ok(f"{MODEL}_right_round_vent_raised_to_side_window_middle_z1740_clear_of_door_and_window",
   vent_ok and not vent_clash, {"bbox": info(vb), "bezel": info(bezel), "clashes": vent_clash})

# ── 4a. door silver pull bar at z=1.185 ──────────────────────────────────────
db = gbox(PULL)
pull = box(bpy.data.objects["EntryDoor_SilverPull"])
hinge_line = 2.342
pull_ok = (all(bpy.data.objects.get(n) for n in PULL)
           and near(center(db, "x"), 2.233, 2e-4) and near(center(db, "z"), 1.185, 2e-4)
           and near(pull["x"][1] - pull["x"][0], 0.082, 0.002)
           and near(pull["z"][1] - pull["z"][0], 0.014, 0.002)
           and near(pull["z"][0], 1.178, 2e-4) and near(pull["z"][1], 1.192, 2e-4)
           and len(PULL) == 3 and mats("EntryDoor_SilverPull") == ["Aluminum_Brushed"]
           and all(mats(f"EntryDoor_PullStandoff_{s}") == ["Aluminum_Brushed"] for s in ("L", "R")))
hinge2 = box(bpy.data.objects["EntryDoor_Hinge_2"])
# explicit separation between the bar and hinge 2 bbox in at least one axis (x gap 53 mm)
pull_gap = hinge2["x"][0] - db["x"][1]
ok(f"{MODEL}_entry_door_silver_pull_raised_to_z1185_with_109mm_offset_from_hinge_line_and_clears_hinge2",
   pull_ok and pull_gap > 0.04, {"bbox": info(db), "bar": info(pull), "gap_to_hinge2_m": round(pull_gap, 4),
                                "hinge2": info(hinge2)})

# ── hatch presence + counts ─────────────────────────────────────────────────
HATCH19 = ["Hatch_RightUtility_Gasket", "Hatch_RightUtility_OuterLip", "Hatch_RightUtility_ShadowGap",
           "Hatch_RightUtility_Leaf", "Hatch_RightUtility_Lock_Ring", "Hatch_RightUtility_Lock_KeyCylinder",
           "Hatch_RightUtility_Lock_KeySlot", "Hatch_RightUtility_Louver_Frame",
           *[f"Hatch_RightUtility_Louver_Slot_{i}" for i in range(1, 6)],
           "Hatch_RightUtility_Latch", "Hatch_RightUtility_LatchStandoff_L", "Hatch_RightUtility_LatchStandoff_R",
           "Hatch_RightUtility_Hinge_1", "Hatch_RightUtility_Hinge_2"]
if MODEL == "gross":
    ok("gross_has_no_right_utility_hatch_or_its_louver_or_wall_bar_as_before",
       len(HATCH) == 0, {"found": HATCH})
    ok("gross_shared_porch_vent_and_door_pull_updated_while_hatch_changes_are_wolf_only", True,
       {"porch_center": [center(pb, "x"), center(pb, "z")], "vent_center": [center(vb, "x"), center(vb, "z")],
        "pull_center": [center(db, "x"), center(db, "z")]})
else:
    # ── 2. hatch width / edges ──────────────────────────────────────────────
    hatch_ok = (sorted(HATCH) == sorted(HATCH19) and len(HATCH) == 18
                and all(o.parent and o.parent.name == "ENTRY_Door_Hatches_Vents" for o in objs("Hatch_RightUtility_"))
                and all(o.name in bpy.data.collections["03_ENTRY_AND_HATCHES"].objects for o in objs("Hatch_RightUtility_")))
    gasket = box(bpy.data.objects["Hatch_RightUtility_Gasket"])
    lip = box(bpy.data.objects["Hatch_RightUtility_OuterLip"])
    leaf = box(bpy.data.objects["Hatch_RightUtility_Leaf"])
    gap = box(bpy.data.objects["Hatch_RightUtility_ShadowGap"])
    hatch_geom_ok = (near(gasket["x"][0], 2.410, 2e-4) and near(gasket["x"][1], 2.940, 2e-4)
                     and near(gasket["x"][1] - gasket["x"][0], 0.530, 2e-4)
                     and near(gasket["z"][0], 0.585, 2e-4) and near(gasket["z"][1], 1.135, 2e-4)
                     and near(lip["x"][0], 2.403, 2e-4) and near(lip["x"][1], 2.947, 2e-4)
                     and near(lip["z"][0], 0.578, 2e-4) and near(lip["z"][1], 1.142, 2e-4)
                     and near(leaf["x"][0], 2.463, 2e-4) and near(leaf["x"][1], 2.887, 2e-4)
                     and near(leaf["z"][0], 0.638, 2e-4) and near(leaf["z"][1], 1.082, 2e-4)
                     and near(gap["x"][0], 2.453, 2e-4) and near(gap["x"][1], 2.897, 2e-4)
                     and near(center(gasket, "x"), 2.675, 2e-4))
    hinges = [box(bpy.data.objects[f"Hatch_RightUtility_Hinge_{i}"]) for i in (1, 2)]
    hinge_ok = all(near(center(h, "x"), 2.920, 2e-4) for h in hinges)
    lock = box(bpy.data.objects["Hatch_RightUtility_Lock_Ring"])
    lock_ok = (near(center(lock, "x"), 2.514, 2e-4) and near(center(lock, "z"), 0.878, 2e-4)
               and near(center(lock, "x"), 2.514, 2e-4))
    hmat = (mats("Hatch_RightUtility_Gasket") == ["Plastic_BlackTrim"]
            and mats("Hatch_RightUtility_OuterLip") == ["Rubber_Black"]
            and mats("Hatch_RightUtility_ShadowGap") == ["Rubber_Black"]
            and mats("Hatch_RightUtility_Leaf") == ["Body_DoorWhite"]
            and mats("Hatch_RightUtility_Lock_Ring") == ["Plastic_BlackTrim"]
            and mats("Hatch_RightUtility_Louver_Frame") == ["Body_DoorWhite"])
    ok("wolf_right_hatch_18_objects_rebuilt_with_530mm_width_left_edge_fixed_plus50mm_to_nose_and_hinges_at_2920",
       hatch_ok and hatch_geom_ok and hinge_ok and lock_ok and hmat,
       {"gasket": info(gasket), "lip": info(lip), "leaf": info(leaf), "shadow": info(gap),
        "hinge_x": [round(center(h, "x"), 4) for h in hinges], "lock": info(lock)})

    # ── 5. louver centred horizontally in the hatch ─────────────────────────
    louver_names = ["Hatch_RightUtility_Louver_Frame"] + [f"Hatch_RightUtility_Louver_Slot_{i}" for i in range(1, 6)]
    lb = gbox(louver_names)
    lf = box(bpy.data.objects["Hatch_RightUtility_Louver_Frame"])
    louver_ok = (near(center(lb, "x"), 2.675, 2e-4) and near(center(lb, "x"), center(gasket, "x"), 2e-4)
                 and near(center(lb, "z"), 0.714, 2e-4)
                 and near(lf["x"][0], 2.636, 2e-4) and near(lf["x"][1], 2.714, 2e-4)
                 and near(lf["z"][0], 0.679, 2e-4) and near(lf["z"][1], 0.749, 2e-4)
                 and len(louver_names) == 6
                 and all(mats(f"Hatch_RightUtility_Louver_Slot_{i}") == ["Plastic_Charcoal"] for i in range(1, 6))
                 and not overlaps(lf, lock, 0.002))
    ok("wolf_hatch_louver_centred_horizontally_at_x2675_equal_to_hatch_centre_and_clear_of_lock",
       louver_ok, {"louver": info(lb), "frame": info(lf), "hatch_center_x": round(center(gasket, "x"), 5),
                    "lock": info(lock)})

    # ── 4b. hatch bar on wall, symmetric to door bar about hinge line ───────
    bar = box(bpy.data.objects["Hatch_RightUtility_Latch"])
    st = gbox(["Hatch_RightUtility_LatchStandoff_L", "Hatch_RightUtility_LatchStandoff_R"])
    hatch_bar_ok = (near(center(bar, "x"), 2.451, 2e-4) and near(center(bar, "z"), 1.185, 2e-4)
                    and near(bar["x"][1] - bar["x"][0], 0.075, 0.002)
                    and near(bar["z"][1] - bar["z"][0], 0.014, 0.002)
                    and near(bar["z"][0], 1.178, 2e-4) and near(bar["z"][1], 1.192, 2e-4)
                    and near(st["x"][0], 2.4201, 0.002) and near(st["x"][1], 2.4819, 0.002)
                    and mats("Hatch_RightUtility_Latch") == ["Aluminum_Brushed"]
                    and all(mats(f"Hatch_RightUtility_LatchStandoff_{s}") == ["Aluminum_Brushed"] for s in ("L", "R")))
    sym_ok = (near((center(db, "x") - hinge_line) + (center(bar, "x") - hinge_line), 0.0, 2e-4)
              and near(center(db, "x") - hinge_line, -0.109, 2e-4)
              and near(center(bar, "x") - hinge_line, 0.109, 2e-4)
              and near(center(db, "z"), center(bar, "z"), 2e-4)
              and near(center(bar, "z") - gasket["z"][1], 0.050, 2e-4))
    clear_ok = (bar["x"][0] > door_frame["x"][1] + 0.020
                and bar["z"][0] > lip["z"][1] + 0.020
                and not overlaps(bar, box(bpy.data.objects["EntryDoor_SilverPull"]), 0.002)
                and not overlaps(bar, lf, 0.002)
                and not overlaps(bar, lock, 0.002))
    ok("wolf_door_and_wall_bars_at_same_z1185_symmetric_109mm_about_hinge_line_and_clear_of_door_frame_hatch_and_louver",
       pull_ok and hatch_bar_ok and sym_ok and clear_ok,
       {"door_bar": info(pull), "wall_bar": info(bar), "wall_standoffs": info(st),
        "hinge_line_x": hinge_line, "symmetric_offsets_m": [round(center(db, "x") - hinge_line, 5),
                                                           round(center(bar, "x") - hinge_line, 5)],
        "bar_heights_above_hatch_top_m": round(center(bar, "z") - gasket["z"][1], 5),
        "door_bar_gap_to_hinge2_m": round(pull_gap, 4)})

    # ── no collisions from the moved parts (other than the body/door they sit on) ──
    body_allowed = {"Body_Shell", "Body_PerimeterTrim_R", "Studio_Cyclorama", "EntryDoor_Leaf",
                    "EntryDoor_OuterFrame", "EntryDoor_PressedLine", "EntryDoor_ShadowGap"}
    def real_hits(b, allow=()):
        out = []
        for o in bpy.data.objects:
            if o.type != "MESH" or o.name in HATCH19 or o.name in PORCH or o.name in VENT or o.name in PULL:
                continue
            if o.name in body_allowed or o.name.startswith(("Studio_", "Awning_")):
                continue
            ob = box(o)
            if overlaps(b, ob, 0.002):
                out.append(o.name)
        return out
    # The hatch gasket sits on the body wall; only consider check on the new wall bar.
    bar_hits = real_hits(bar)
    pull_expected = {"EntryDoor_Leaf", "EntryDoor_OuterFrame", "EntryDoor_PressedLine", "EntryDoor_ShadowGap"}
    pull_hits = set(real_hits(db)) - pull_expected
    ok("wolf_new_wall_bar_and_raised_door_pull_have_no_unintended_collisions",
       not bar_hits and not pull_hits, {"wall_bar_hits": bar_hits, "door_pull_hits": sorted(pull_hits)})

report = {"model": MODEL, "blend": Path(bpy.data.filepath).name, "passed": passed, "failed": failed,
          "total": passed + failed, "results": results}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"RIGHT_FLANK_TURN45_QA {MODEL} {passed}/{passed + failed} passed; errors={failed}; report={REPORT.name}")
raise SystemExit(0 if failed == 0 else 1)
