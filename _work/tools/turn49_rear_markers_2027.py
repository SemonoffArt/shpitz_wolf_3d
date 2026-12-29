"""Turn 49: lower the rear pair of yellow side markers on both flanks to the
front-pair level z=0.520 m (from z=0.600).  Affects SideMarker_Amber_R1/L1 and
SideMarker_Gasket_R1/L1 (z -0.080 m, x=0.625 unchanged).  Front markers already
sit at x=2.675, z=0.520 and are not touched.  Idempotent; saves in place.
Run on each delivered blend:
  blender -b deliverables/Shpitz_Wolf.blend  -P _work/tools/turn49_rear_markers_2027.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/turn49_rear_markers_2027.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "gross" in Path(bpy.data.filepath).name.lower() else "wolf"
OUT = ROOT / "_work" / "theme49"
OUT.mkdir(parents=True, exist_ok=True)
TARGET_Z = 0.520
NAMES = ["SideMarker_Amber_R1", "SideMarker_Gasket_R1", "SideMarker_Amber_L1", "SideMarker_Gasket_L1",
         "SideMarker_Amber_R2", "SideMarker_Gasket_R2", "SideMarker_Amber_L2", "SideMarker_Gasket_L2"]


def bbox(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {"x": [min(p.x for p in pts), max(p.x for p in pts)],
            "y": [min(p.y for p in pts), max(p.y for p in pts)],
            "z": [min(p.z for p in pts), max(p.z for p in pts)]}


def info(b):
    return {k: [round(v, 5) for v in b[k]] for k in ("x", "y", "z")}


def ctr(b, ax):
    return (b[ax][0] + b[ax][1]) / 2


assert all(bpy.data.objects.get(n) is not None for n in NAMES)
before = {n: bbox(bpy.data.objects[n]) for n in NAMES}
REAR = ["SideMarker_Amber_R1", "SideMarker_Gasket_R1", "SideMarker_Amber_L1", "SideMarker_Gasket_L1"]
dz = TARGET_Z - ((before["SideMarker_Amber_R1"]["z"][0] + before["SideMarker_Amber_R1"]["z"][1]) / 2
                 + (before["SideMarker_Gasket_R1"]["z"][0] + before["SideMarker_Gasket_R1"]["z"][1]) / 2) / 2
print(f"SHIFT REAR MARKERS {MODEL} mean z {TARGET_Z - dz:.5f} -> {TARGET_Z:.5f} dz={dz:.5f}")
if abs(dz) > 1e-7:
    for n in REAR:
        ob = bpy.data.objects[n]
        mw = ob.matrix_world.copy(); inv = mw.inverted()
        for v in ob.data.vertices:
            p = mw @ v.co; p.z += dz; v.co = inv @ p
        ob.data.update()
    bpy.context.view_layer.update()
after = {n: bbox(bpy.data.objects[n]) for n in NAMES}
# rear markers: x=0.625, z=0.520; front markers: x=2.675, z=0.520; sizes unchanged
for n in REAR:
    b, a = before[n], after[n]
    assert abs(ctr(a, "x") - 0.625) < 1e-5, (n, a)
    assert abs(ctr(a, "z") - 0.520) < 1e-5, (n, a)
    assert abs((a["z"][1] - a["z"][0]) - (b["z"][1] - b["z"][0])) < 2e-5, (n, b, a)
    assert abs((a["x"][1] - a["x"][0]) - (b["x"][1] - b["x"][0])) < 2e-5, (n, b, a)
    assert abs(a["y"][0] - b["y"][0]) < 2e-5 and abs(a["y"][1] - b["y"][1]) < 2e-5, (n, b, a)
for n in ("SideMarker_Amber_R2", "SideMarker_Gasket_R2", "SideMarker_Amber_L2", "SideMarker_Gasket_L2"):
    a = after[n]
    assert abs(ctr(a, "x") - 2.675) < 1e-5 and abs(ctr(a, "z") - 0.520) < 1e-5, (n, a)
# all four amber+gasket pairs at z=0.520 now
for n in ("SideMarker_Amber_R1", "SideMarker_Amber_L1", "SideMarker_Amber_R2", "SideMarker_Amber_L2"):
    assert abs(ctr(after[n], "z") - 0.520) < 1e-5
# symmetry left/right preserved
for r, l in (("SideMarker_Amber_R1", "SideMarker_Amber_L1"), ("SideMarker_Gasket_R1", "SideMarker_Gasket_L1"),
             ("SideMarker_Amber_R2", "SideMarker_Amber_L2"), ("SideMarker_Gasket_R2", "SideMarker_Gasket_L2")):
    assert abs(ctr(after[r], "z") - ctr(after[l], "z")) < 1e-5
    assert abs(ctr(after[r], "x") - ctr(after[l], "x")) < 1e-5
    assert abs(ctr(after[r], "y") + ctr(after[l], "y")) < 2e-4
# check no collision with any unrelated mesh bbox in the moved region (rear markers, both walls)
def overlaps(a, b, eps=0.002):
    return (a["x"][0] < b["x"][1] - eps and b["x"][0] < a["x"][1] - eps
            and a["y"][0] < b["y"][1] - eps and b["y"][0] < a["y"][1] - eps
            and a["z"][0] < b["z"][1] - eps and b["z"][0] < a["z"][1] - eps)


collisions = {}
for n in REAR:
    a = after[n]; hits = []
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name == n or o.name in NAMES: continue
        if o.name.startswith(("Body_Shell", "Body_PerimeterTrim", "SideMarker_", "Studio_")):
            continue  # wall/skirt surface the markers sit on
        b = bbox(o)
        if overlaps(a, b):
            hits.append(o.name)
    collisions[n] = hits
    assert not hits, (n, hits)
report = {"model": MODEL, "blend": bpy.data.filepath, "dz": dz, "before": {n: info(before[n]) for n in NAMES},
          "after": {n: info(after[n]) for n in NAMES}, "collisions": collisions, "saved": True}
bpy.context.view_layer.update()
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
(OUT / f"blend_patch_report_{MODEL}.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
print("TURN49_PATCH_OK", MODEL, "rear_center_z", round(ctr(after["SideMarker_Amber_R1"], "z"), 5),
      "front_center_z", round(ctr(after["SideMarker_Amber_R2"], "z"), 5), "dz", round(dz, 5))
