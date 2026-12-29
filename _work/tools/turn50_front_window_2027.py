"""Turn 50: move the front window another 20 mm away from the right/door edge.
Centre y -0.600 -> -0.580; outer frame y -0.900..-0.260 (100 mm from y=-1),
glass -0.888..-0.272, inner bead -0.892..-0.268; x/z, width, height, topology
and materials unchanged.  Idempotent; saves in place.
"""
from __future__ import annotations

import json
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
OUT = ROOT / "_work" / "theme50"
OUT.mkdir(parents=True, exist_ok=True)
TARGETS = ("Window_Front_Frame", "Window_Front_Glass", "Window_Front_InnerBead")
OLD_CY, NEW_CY, SHIFT = -0.600, -0.580, 0.020
EXPECT = {"Window_Front_Frame": (-0.900, -0.260, 432, 432),
          "Window_Front_Glass": (-0.888, -0.272, 290, 324),
          "Window_Front_InnerBead": (-0.892, -0.268, 432, 432)}


def bbox(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {"x": [min(p.x for p in pts), max(p.x for p in pts)],
            "y": [min(p.y for p in pts), max(p.y for p in pts)],
            "z": [min(p.z for p in pts), max(p.z for p in pts)]}


obs = [bpy.data.objects.get(n) for n in TARGETS]
assert all(o is not None and o.type == "MESH" for o in obs)
before = {o.name: bbox(o) for o in obs}
before_counts = {o.name: (len(o.data.vertices), len(o.data.polygons)) for o in obs}
cy = (before["Window_Front_Frame"]["y"][0] + before["Window_Front_Frame"]["y"][1]) / 2
print(f"SHIFT FRONT WINDOW {MODEL} centre y {cy:.5f} -> {NEW_CY:.5f}")
assert abs(cy - OLD_CY) < 1e-4 or abs(cy - NEW_CY) < 1e-4, cy
if abs(cy - OLD_CY) < 1e-4:
    for o in obs:
        mw = o.matrix_world.copy(); inv = mw.inverted()
        for v in o.data.vertices:
            p = mw @ v.co; p.y += SHIFT; v.co = inv @ p
        o.data.update()
    bpy.context.view_layer.update()
after = {o.name: bbox(o) for o in obs}
after_counts = {o.name: (len(o.data.vertices), len(o.data.polygons)) for o in obs}
for n in TARGETS:
    b = after[n]; y0, y1, nv, np = EXPECT[n]
    assert abs(b["y"][0] - y0) < 1e-4 and abs(b["y"][1] - y1) < 1e-4, (n, b)
    assert before_counts[n] == after_counts[n] == (nv, np), (n, before_counts[n], after_counts[n])
    assert abs(b["x"][0] - before[n]["x"][0]) < 1e-5 and abs(b["x"][1] - before[n]["x"][1]) < 1e-5
    assert abs(b["z"][0] - before[n]["z"][0]) < 1e-5 and abs(b["z"][1] - before[n]["z"][1]) < 1e-5
assert abs(after["Window_Front_Frame"]["y"][0] - (-1.0) - 0.100) < 1e-4  # 100 mm right gap
logo = bpy.data.objects.get("Body_WolfEmboss" if MODEL == "wolf" else "Body_GrossEmboss")
assert logo is not None
gap = bbox(logo)["y"][0] - after["Window_Front_Frame"]["y"][1]
assert gap > 0.34, gap
report = {"model": MODEL, "before": before, "after": after, "door_side_gap_m": round(after["Window_Front_Frame"]["y"][0] + 1.0, 5),
          "emboss_gap_m": round(gap, 5), "counts": after_counts, "saved": True}
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
(OUT / f"front_window_patch_report_{MODEL}.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
print("TURN50_WINDOW_OK", MODEL, "frame_y", [round(v, 4) for v in after["Window_Front_Frame"]["y"]],
      "gap", round(after["Window_Front_Frame"]["y"][0] + 1.0, 4), "emboss_gap", round(gap, 5))
