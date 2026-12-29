"""Turn-47 geometry QA for the current WOLF + GROSS blends (read-only).

Checks:
* left utility hatch is the same size as the right hatch (530 x 550, R95),
  centred under the vertical left window (Window_LeftFrontNarrow) at x=2.360,
  z=0.935; its silver latch bar + standoffs and 5-slot louver are gone (9 parts
  remain), gasket width 0.028 m;
* right WOLF hatch stays as after turn 46: 23 parts, 0.0308 m gasket, 530 x 550,
  heater-intake grille at x=2.675/z=0.7008, wall bar x=2.451/z=1.185;
* front amber markers are symmetric on both flanks: R2 and L2 at x=2.675, z=0.520;
  rear R1/L1 at x=0.625, z=0.600; both models;
* front WOLF/GROSS wordmarks use Manrope instead of broken Bahnschrift F/R:
  main wordmarks keep the old y extents (width and window gap) and vertical
  centre; materials and word sizes stay, mesh topology changes to the clean
  Manrope glyphs.
Run:
  blender -b deliverables/Shpitz_Wolf.blend  -P _work/tools/right_flank_turn47_qa.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/right_flank_turn47_qa.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "gross" in Path(bpy.data.filepath).name.lower() else "wolf"
OUT = ROOT / "_work" / "test_shape"
OUT.mkdir(parents=True, exist_ok=True)
REPORT = OUT / f"right_flank_turn47_report_{MODEL}.json"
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


def names(pfx):
    return sorted(o.name for o in bpy.data.objects if o.name.startswith(pfx))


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
base_names = {o.name for cn in keep if (c := bpy.data.collections.get(cn)) for o in c.objects}
base = [o for o in camp if o.name in base_names]
base_tris = 0
for o in base:
    if o.type == "MESH":
        o.data.calc_loop_triangles()
        base_tris += len(o.data.loop_triangles)
counts = {"camp_objs": len(camp), "camp_meshes": sum(1 for o in camp if o.type == "MESH"), "camp_tris": tris,
          "base_meshes": sum(1 for o in base if o.type == "MESH"), "base_tris": base_tris}
exp_counts = ({"camp_objs": 569, "camp_meshes": 558, "camp_tris": 270144,
               "base_meshes": 434, "base_tris": 208432} if MODEL == "wolf" else
              {"camp_objs": 545, "camp_meshes": 534, "camp_tris": 281088,
               "base_meshes": 410, "base_tris": 219376})
ok(f"{MODEL}_camp_and_base_counts_match_turn47_expected", counts == exp_counts, {"got": counts, "want": exp_counts})

# ── left hatch: same size as right, centred under the left window, no latch/louver ──
LEFT_EXPECT = sorted(f"Hatch_LeftUtility_{s}" for s in
                     ("Gasket", "OuterLip", "ShadowGap", "Leaf", "Lock_Ring", "Lock_KeyCylinder", "Lock_KeySlot", "Hinge_1", "Hinge_2"))
left_names = names("Hatch_LeftUtility_")
ok(f"{MODEL}_left_hatch_has_9_remaining_parts_and_no_latch_standoffs_or_louver",
   left_names == LEFT_EXPECT and not any(n.startswith(("Hatch_LeftUtility_Latch", "Hatch_LeftUtility_Louver")) for n in names("Hatch_LeftUtility")),
   {"names": left_names})
gL = box(bpy.data.objects["Hatch_LeftUtility_Gasket"])
lipL = box(bpy.data.objects["Hatch_LeftUtility_OuterLip"])
leafL = box(bpy.data.objects["Hatch_LeftUtility_Leaf"])
gapL = box(bpy.data.objects["Hatch_LeftUtility_ShadowGap"])
lockL = box(bpy.data.objects["Hatch_LeftUtility_Lock_Ring"])
hg1 = box(bpy.data.objects["Hatch_LeftUtility_Hinge_1"])
hg2 = box(bpy.data.objects["Hatch_LeftUtility_Hinge_2"])
thickL = (0.530 - dim(leafL, "x") - 0.018) / 2
left_geom_ok = (near(gL["x"][0], 2.095, 1e-4) and near(gL["x"][1], 2.625, 1e-4)
                and near(gL["z"][0], 0.660, 1e-4) and near(gL["z"][1], 1.210, 1e-4)
                and near(dim(gL, "x"), 0.530, 1e-4) and near(dim(gL, "z"), 0.550, 1e-4)
                and near(ctr(gL, "x"), 2.360, 1e-4) and near(ctr(gL, "z"), 0.935, 1e-4)
                and near(lipL["x"][0], 2.088, 1e-4) and near(lipL["x"][1], 2.632, 1e-4)
                and near(lipL["z"][0], 0.653, 1e-4) and near(lipL["z"][1], 1.217, 1e-4)
                and near(dim(leafL, "x"), 0.456, 2e-4) and near(dim(leafL, "z"), 0.476, 2e-4)
                and near(ctr(leafL, "x"), 2.360, 2e-4) and near(ctr(leafL, "z"), 0.935, 2e-4)
                and near(leafL["x"][0], 2.132, 2e-4) and near(leafL["x"][1], 2.588, 2e-4)
                and near(thickL, 0.028, 1e-4)
                and near(ctr(lockL, "x"), 2.183, 2e-4) and near(ctr(lockL, "z"), 0.953, 2e-4)
                and near(ctr(hg1, "x"), 2.605, 2e-4) and near(ctr(hg2, "x"), 2.605, 2e-4)
                and near(ctr(hg1, "z"), 0.803, 2e-4) and near(ctr(hg2, "z"), 1.067, 2e-4)
                and mats("Hatch_LeftUtility_Gasket") == ["Plastic_BlackTrim"]
                and mats("Hatch_LeftUtility_OuterLip") == ["Rubber_Black"]
                and all(o.parent and o.parent.name == "ENTRY_Door_Hatches_Vents" for o in bpy.data.objects if o.name.startswith("Hatch_LeftUtility_"))
                and all(o.name in bpy.data.collections["03_ENTRY_AND_HATCHES"].objects for o in bpy.data.objects if o.name.startswith("Hatch_LeftUtility_")))
# same size/radius as right hatch; x centre under the vertical Window_LeftFrontNarrow;
# clear the window above, the amber L2 to the right and the wheel arch
winL = box(bpy.data.objects["Window_LeftFrontNarrow_Frame"])
markL = box(bpy.data.objects["SideMarker_Gasket_L2"])
winRear = box(bpy.data.objects["Window_LeftRear_Frame"])
arch_ok = True
for hx in (2.095, 2.360, 2.625):
    dx = hx - 1.385
    if abs(dx) < 0.400:
        arch_top = 0.334 + (0.400 ** 2 - dx ** 2) ** 0.5
        if lipL["z"][0] <= arch_top + 0.01:
            arch_ok = False
same_size = (near(dim(gL, "x"), 0.530, 1e-4) and near(dim(gL, "z"), 0.550, 1e-4)
             and near(ctr(gL, "x"), 2.360, 1e-4) and near(ctr(gL, "x"), ctr(winL, "x"), 1e-4))
# L2 sits below-right of the hatch: x ranges overlap by ~3.5 mm, so clearance is
# in Z (109 mm) - check no AABB overlap using that vertical gap.
gap_mark_z = lipL["z"][0] - markL["z"][1]
clear_ok = (lipL["z"][1] < winL["z"][0] - 0.25 and gap_mark_z > 0.02
            and lipL["x"][0] > winRear["x"][1] + 0.50 and arch_ok)
ok(f"{MODEL}_left_hatch_matches_right_size_530x550_centred_under_vertical_window_x2360_with_clearances",
   left_geom_ok and same_size and clear_ok,
   {"gasket": info(gL), "lip": info(lipL), "leaf": info(leafL), "lock": info(lockL),
    "vertical_window_x": [round(ctr(winL, "x"), 5), round(dim(winL, "x"), 5)],
    "gap_vertical_window_m": round(winL["z"][0] - lipL["z"][1], 4),
    "gap_amber_L2_z_m": round(gap_mark_z, 4), "rear_window_x_max": round(winRear["x"][1], 5),
    "arch_clear": arch_ok})

# ── right hatch (WOLF only) still as turn 46 ────────────────────────────────
VENT_PARTS = ["Reveal", "Frame", "Backing", "Slat_1", "Slat_2", "Slat_3", "Slat_4",
              "Screw_1", "Screw_2", "Screw_3", "Screw_4"]
if MODEL == "wolf":
    rg = box(bpy.data.objects["Hatch_RightUtility_Gasket"])
    rl = box(bpy.data.objects["Hatch_RightUtility_Leaf"])
    vf = box(bpy.data.objects["Hatch_RightUtility_Vent_Frame"])
    vr = box(bpy.data.objects["Hatch_RightUtility_Vent_Reveal"])
    right_names = names("Hatch_RightUtility_")
    r_ok = (len(right_names) == 23 and not any(n.startswith("Hatch_RightUtility_Louver_") for n in right_names)
            and all(f"Hatch_RightUtility_Vent_{s}" in right_names for s in VENT_PARTS)
            and near(rg["x"][0], 2.410, 1e-4) and near(rg["x"][1], 2.940, 1e-4)
            and near(rg["z"][0], 0.585, 1e-4) and near(rg["z"][1], 1.135, 1e-4)
            and near(dim(rl, "x"), 0.4504, 2e-4) and near(dim(rl, "z"), 0.4704, 2e-4)
            and near(ctr(rl, "x"), 2.675, 2e-4) and near(ctr(rl, "z"), 0.860, 2e-4)
            and near(ctr(vf, "x"), 2.675, 1e-4) and near(ctr(vf, "z"), 0.7008, 1e-4)
            and near(dim(vf, "x"), 0.090, 2e-4) and near(dim(vf, "z"), 0.084, 2e-4)
            and near(dim(vr, "x"), 0.098, 2e-4) and near(dim(vr, "z"), 0.092, 2e-4)
            and near(vf["y"][0], -1.050, 3e-4) and near(vf["y"][1], -1.024, 3e-4))
    # all 11 vent parts mirror HeaterIntake topology/dimensions/materials at +28 mm depth
    parity = True
    for s in VENT_PARTS:
        hv = box(bpy.data.objects[f"HeaterIntake_{s}"]); vv = box(bpy.data.objects[f"Hatch_RightUtility_Vent_{s}"])
        if (hv["verts"], hv["polys"], round(dim(hv, "x"), 5), round(dim(hv, "z"), 5)) != (vv["verts"], vv["polys"], round(dim(vv, "x"), 5), round(dim(vv, "z"), 5)):
            parity = False
        if mats(f"HeaterIntake_{s}") != mats(f"Hatch_RightUtility_Vent_{s}"):
            parity = False
        if not near(vv["y"][0] - hv["y"][0], -0.028, 4e-4):
            parity = False
    lockR = box(bpy.data.objects["Hatch_RightUtility_Lock_Ring"])
    bar = box(bpy.data.objects["Hatch_RightUtility_Latch"])
    ok("wolf_right_hatch_keeps_23_parts_530x550_0308_gasket_heater_grille_and_wall_bar",
       r_ok and parity and near(ctr(lockR, "x"), 2.5008, 2e-4) and near(ctr(bar, "x"), 2.451, 2e-4) and near(ctr(bar, "z"), 1.185, 2e-4),
       {"names": right_names, "gasket": info(rg), "leaf": info(rl), "vent_frame": info(vf), "lock_x": round(ctr(lockR, "x"), 4)})
else:
    ok("gross_still_has_no_right_hatch_or_right_vent",
       not any(o.name.startswith("Hatch_RightUtility_") for o in bpy.data.objects),
       {"found": names("Hatch_RightUtility_")})

# ── amber markers: both front pairs at x=2.675, both rear pairs at x=0.625 ──
mR2 = box(bpy.data.objects["SideMarker_Amber_R2"]); gR2 = box(bpy.data.objects["SideMarker_Gasket_R2"])
mL2 = box(bpy.data.objects["SideMarker_Amber_L2"]); gL2 = box(bpy.data.objects["SideMarker_Gasket_L2"])
mR1 = box(bpy.data.objects["SideMarker_Amber_R1"]); gR1 = box(bpy.data.objects["SideMarker_Gasket_R1"])
mL1 = box(bpy.data.objects["SideMarker_Amber_L1"]); gL1 = box(bpy.data.objects["SideMarker_Gasket_L1"])
marker_ok = True
for r, l, zc in ((mR2, mL2, 0.520), (gR2, gL2, 0.520), (mR1, mL1, 0.600), (gR1, gL1, 0.600)):
    xc = 2.675 if zc < 0.55 else 0.625
    marker_ok = marker_ok and near(ctr(r, "x"), xc, 1e-5) and near(ctr(l, "x"), xc, 1e-5)
    marker_ok = marker_ok and near(ctr(r, "z"), zc, 1e-4) and near(ctr(l, "z"), zc, 1e-4)
    marker_ok = marker_ok and abs(ctr(r, "y") + ctr(l, "y")) < 2e-4
    for ax in ("x", "y", "z"):
        marker_ok = marker_ok and near(dim(r, ax), dim(l, ax), 2e-4)
marker_ok = (marker_ok
             and near(dim(mR2, "x"), 0.085, 2e-4) and near(dim(mR2, "z"), 0.040, 2e-4)
             and near(dim(gR2, "x"), 0.093, 2e-4) and near(dim(gR2, "z"), 0.048, 2e-4))
ok(f"{MODEL}_yellow_side_markers_are_left_right_symmetric_front_pair_x2675_rear_pair_x0625",
   marker_ok, {"front_R2": info(mR2), "front_L2": info(mL2), "front_gasket_R2": info(gR2), "front_gasket_L2": info(gL2),
               "rear_R1": info(mR1), "rear_L1": info(mL1), "rear_gasket_R1": info(gR1), "rear_gasket_L1": info(gL1)})

# ── front wordmarks: clean Manrope glyphs, same main width/left edge/centre ──
if MODEL == "wolf":
    main_nm, shadow_nm, word = "Body_WolfEmboss", "Body_WolfEmboss_Shadow", "WOLF"
    want_y = (0.10487, 0.50761); want_zc = 1.88163; want_verts, want_polys, want_mat = 1730, 1545, "Body_WolfEmboss"
    sh_y = (0.11215, 0.51264)
else:
    main_nm, shadow_nm, word = "Body_GrossEmboss", "Body_GrossWord_Shadow", "GROSS"
    want_y = (0.08431, 0.56001); want_zc = 1.85724; want_verts, want_polys, want_mat = 8890, 7993, "Body_WolfEmboss"
    sh_y = (0.09125, 0.56507)
mb = box(bpy.data.objects[main_nm]); sb = box(bpy.data.objects[shadow_nm])
wordmark_ok = (near(mb["y"][0], want_y[0], 4e-4) and near(mb["y"][1], want_y[1], 4e-4)
               and near(ctr(mb, "z"), want_zc, 6e-4)
               and mb["verts"] == want_verts and mb["polys"] == want_polys
               and sb["verts"] == want_verts and sb["polys"] == want_polys
               and near(sb["y"][0], sh_y[0], 5e-4) and near(sb["y"][1], sh_y[1], 5e-4)
               and mats(main_nm) == [want_mat] and mats(shadow_nm) == ["Body_EmbossShadow"]
               and all(o.parent and o.parent.name == "LIGHTS_Reflectors_Mudflaps" for o in (bpy.data.objects[main_nm], bpy.data.objects[shadow_nm])))
# clean Manrope meshes should be different from the old broken Bahnschrift topology
old_topology = (1570, 1413) if MODEL == "wolf" else (7100, 6344)
wordmark_ok = wordmark_ok and (mb["verts"], mb["polys"]) != old_topology
window = box(bpy.data.objects["Window_Front_Frame"])
gap = mb["y"][0] - window["y"][1]
gap_ok = near(gap, 0.38485 if MODEL == "wolf" else 0.3643, 0.001)
ok(f"{MODEL}_{word}_wordmark_uses_clean_manrope_glyphs_with_same_width_left_edge_and_window_gap",
   wordmark_ok and gap_ok,
   {"main": info(mb), "shadow": info(sb), "front_window_y_max": round(window["y"][1], 5), "gap_m": round(gap, 5),
    "materials": mats(main_nm)})

# ── shared invariants ───────────────────────────────────────────────────────
pb = group(["PorchLight_Housing", "PorchLight_LED_1", "PorchLight_LED_2", "PorchLight_LED_3", "PorchLight_LED_4", "PorchLight_LED_5"])
vb = group(["Vent_RightFront_Bezel", "Vent_RightFront_Backing", "Vent_RightFront_Slat_1", "Vent_RightFront_Slat_2",
            "Vent_RightFront_Slat_3", "Vent_RightFront_Slat_4", "Vent_RightFront_Slat_5"])
dp = box(bpy.data.objects["EntryDoor_SilverPull"])
ok(f"{MODEL}_shared_porch_lamp_vent_and_door_pull_unchanged",
   near(ctr(pb, "x"), 1.550, 2e-4) and near(ctr(pb, "z"), 2.215, 2e-4)
   and near(ctr(vb, "x"), 2.565, 2e-4) and near(ctr(vb, "z"), 1.740, 2e-4)
   and near(ctr(dp, "x"), 2.233, 2e-4) and near(ctr(dp, "z"), 1.185, 2e-4),
   {"porch": [round(ctr(pb, "x"), 4), round(ctr(pb, "z"), 4)],
    "vent": [round(ctr(vb, "x"), 4), round(ctr(vb, "z"), 4)], "door_pull_z": round(ctr(dp, "z"), 4)})

report = {"model": MODEL, "blend": Path(bpy.data.filepath).name, "passed": passed, "failed": failed,
          "total": passed + failed, "counts": counts, "results": results}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"RIGHT_FLANK_TURN47_QA {MODEL} {passed}/{passed + failed} passed; errors={failed}; report={REPORT.name}")
raise SystemExit(0 if failed == 0 else 1)
