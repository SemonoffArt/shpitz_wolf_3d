"""Blender QA for the front-window position (turns 42 + 44 + 50).

Run on each delivered blend (never saves):
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/front_window_qa.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/front_window_qa.py

Checks: Frame/Glass/InnerBead all sit at y centre -0.580 (outer frame
y -0.900..-0.260, 100 mm from the right flank y=-1; turn 50 moved the window
another 20 mm away from that edge after turn 44's 20 mm); their sizes, z/x
bounds, topology and materials stay unchanged; the embossed WOLF/GROSS wordmark
remains clear to the right.
"""
from __future__ import annotations

import json
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
BLEND = Path(bpy.data.filepath).name
MODEL = "gross" if "Gross" in BLEND else "wolf"
OUT = ROOT / "_work" / "test_shape"
OUT.mkdir(parents=True, exist_ok=True)
REPORT = OUT / f"front_window_report_{MODEL}.json"
TARGETS = ("Window_Front_Frame", "Window_Front_Glass", "Window_Front_InnerBead")
passed = failed = 0
results = []


def ok(name, cond, detail=None):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
    results.append({"name": name, "ok": bool(cond), "detail": detail})
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " " + json.dumps(detail, ensure_ascii=False, default=str)[:1200]))


def close(a, b, eps=0.001):
    return abs(a - b) <= eps


def world_bounds(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {
        "x": [min(p.x for p in pts), max(p.x for p in pts)],
        "y": [min(p.y for p in pts), max(p.y for p in pts)],
        "z": [min(p.z for p in pts), max(p.z for p in pts)],
    }


def rounded(bb):
    return {k: [round(v, 5) for v in pair] for k, pair in bb.items()}


obs = {n: bpy.data.objects.get(n) for n in TARGETS}
bb = {n: world_bounds(o) for n, o in obs.items()}

# 1. Exact target centre and width for every window mesh.
want_y = {
    "Window_Front_Frame": (-0.900, -0.260),
    "Window_Front_Glass": (-0.888, -0.272),
    "Window_Front_InnerBead": (-0.892, -0.268),
}
ok(f"{MODEL}_front_window_frame_centre_y_minus_0p580_and_640mm_width",
   close(bb["Window_Front_Frame"]["y"][0], want_y["Window_Front_Frame"][0])
   and close(bb["Window_Front_Frame"]["y"][1], want_y["Window_Front_Frame"][1]),
   rounded(bb["Window_Front_Frame"]))
ok(f"{MODEL}_front_window_glass_and_inner_bead_share_same_new_centre",
   close(bb["Window_Front_Glass"]["y"][0], want_y["Window_Front_Glass"][0])
   and close(bb["Window_Front_Glass"]["y"][1], want_y["Window_Front_Glass"][1])
   and close(bb["Window_Front_InnerBead"]["y"][0], want_y["Window_Front_InnerBead"][0])
   and close(bb["Window_Front_InnerBead"]["y"][1], want_y["Window_Front_InnerBead"][1]),
   {n: rounded(bb[n]) for n in TARGETS})

# 2. Distance to door-side flank and clearance from left edge.
margin = bb["Window_Front_Frame"]["y"][0] - (-1.0)
opposite = 1.0 - bb["Window_Front_Frame"]["y"][1]
ok(f"{MODEL}_front_window_gap_to_right_door_side_is_100mm_turn50",
   close(margin, 0.100, 1e-4) and close(opposite, 1.260, 1e-4), {"door_side_gap_m": round(margin, 5), "left_side_gap_m": round(opposite, 5)})

# 3. x/z unchanged: front wall geometry and vertical height are untouched.
base_x = {
    "wolf": {"Window_Front_Frame": (2.79612, 2.93372), "Window_Front_Glass": (2.819, 2.92445), "Window_Front_InnerBead": (2.80943, 2.93745)},
    "gross": {"Window_Front_Frame": (2.784, 2.830), "Window_Front_Glass": (2.806, 2.822), "Window_Front_InnerBead": (2.796, 2.8355)},
}[MODEL]
base_z = {
    "wolf": {"Window_Front_Frame": (1.58485, 1.97279), "Window_Front_Glass": (1.60069, 1.96026), "Window_Front_InnerBead": (1.59537, 1.96653)},
    "gross": {"Window_Front_Frame": (1.58725, 1.96675), "Window_Front_Glass": (1.59925, 1.95475), "Window_Front_InnerBead": (1.59525, 1.95875)},
}[MODEL]
xz_ok = all(close(bb[n]["x"][i], base_x[n][i]) and close(bb[n]["z"][i], base_z[n][i]) for n in TARGETS for i in (0, 1))
ok(f"{MODEL}_front_window_shape_nose_profile_and_height_unchanged", xz_ok,
   {n: {"x": [round(v, 5) for v in bb[n]["x"]], "z": [round(v, 5) for v in bb[n]["z"]]} for n in TARGETS})

# 4. Topology and materials stay as built.
counts = {n: [len(obs[n].data.vertices), len(obs[n].data.polygons)] for n in TARGETS}
want_counts = {"Window_Front_Frame": [432, 432], "Window_Front_Glass": [290, 324], "Window_Front_InnerBead": [432, 432]}
mats = {n: [s.material.name if s.material else None for s in obs[n].material_slots] for n in TARGETS}
want_mats = {"Window_Front_Frame": ["Plastic_BlackTrim"], "Window_Front_Glass": ["Glass_Tinted"], "Window_Front_InnerBead": ["Plastic_BlackTrim"]}
ok(f"{MODEL}_front_window_topology_and_materials_unchanged", counts == want_counts and mats == want_mats,
   {"counts": counts, "materials": mats})

# 5. No remnants of the old position; all three meshes remain under the glazing group.
parents = {n: obs[n].parent.name if obs[n].parent else None for n in TARGETS}
ok(f"{MODEL}_front_window_remains_in_glazing_group_with_no_old_centre_remnant",
   parents == {n: "GLAZING_Windows" for n in TARGETS}
   and all(not close((bb[n]["y"][0] + bb[n]["y"][1]) / 2, -0.400, 0.01) for n in TARGETS)
   and all(not close((bb[n]["y"][0] + bb[n]["y"][1]) / 2, -0.620, 0.01) for n in TARGETS)
   and all(not close((bb[n]["y"][0] + bb[n]["y"][1]) / 2, -0.600, 0.01) for n in TARGETS),
   {"parents": parents, "centres_y": {n: round((bb[n]["y"][0] + bb[n]["y"][1]) / 2, 5) for n in TARGETS}})

# 6. Embossed wordmark remains clear to the right.
logo_name = "Body_WolfEmboss" if MODEL == "wolf" else "Body_GrossEmboss"
logo = bpy.data.objects.get(logo_name)
lbb = world_bounds(logo)
gap = lbb["y"][0] - bb["Window_Front_Frame"]["y"][1]
want_gap = 0.36483 if MODEL == "wolf" else 0.34425
ok(f"{MODEL}_front_window_clear_of_{logo_name}_by_expected_gap",
   close(gap, want_gap, 0.002),
   {"gap_m": round(gap, 5), "window_y_max": round(bb["Window_Front_Frame"]["y"][1], 5), "emboss_y_min": round(lbb["y"][0], 5), "emboss_bounds": rounded(lbb)})

report = {"model": MODEL, "blend": BLEND, "passed": passed, "failed": failed, "total": passed + failed, "results": results,
          "window_bounds": {n: rounded(bb[n]) for n in TARGETS}, "door_side_gap_m": round(margin, 5), "emboss_gap_m": round(gap, 5)}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"FRONT_WINDOW_QA {MODEL} {passed}/{passed + failed} passed; errors={failed}; report={REPORT.name}")
