"""Move the front window 220 mm toward the right-hand (door-side) edge, y=-1.

The front wall is flat across Y, so a pure Y translation of all three window
meshes places Window_Front_* at the new centre without changing their shape,
size, height, materials or topology.  Idempotent: a second run detects the
already-moved centre and only checks/report the final state.

Run on each delivered blend (saves in place, geometry otherwise untouched):
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/move_front_window_right_2027.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/move_front_window_right_2027.py
"""
from __future__ import annotations

import json
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
OUT = ROOT / "_work" / "theme42"
OUT.mkdir(parents=True, exist_ok=True)
TARGETS = ("Window_Front_Frame", "Window_Front_Glass", "Window_Front_InnerBead")
OLD_CY, NEW_CY, SHIFT = -0.400, -0.620, -0.220
SIDE_Y = -1.000  # right flank (door side)
EXPECT_COUNTS = {"Window_Front_Frame": (432, 432), "Window_Front_Glass": (290, 324), "Window_Front_InnerBead": (432, 432)}


def world_bounds(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {
        "x": [min(p.x for p in pts), max(p.x for p in pts)],
        "y": [min(p.y for p in pts), max(p.y for p in pts)],
        "z": [min(p.z for p in pts), max(p.z for p in pts)],
    }


def cy_of(bb):
    return (bb["y"][0] + bb["y"][1]) / 2


obs = [bpy.data.objects.get(n) for n in TARGETS]
assert all(o is not None and o.type == "MESH" for o in obs), f"missing window meshes: {[o.name if o else None for o in obs]}"
before = {o.name: world_bounds(o) for o in obs}
before_counts = {o.name: (len(o.data.vertices), len(o.data.polygons)) for o in obs}
before_verts = {o.name: [(o.matrix_world @ v.co).copy() for v in o.data.vertices] for o in obs}
frame_cy = cy_of(before["Window_Front_Frame"])
already = abs(frame_cy - NEW_CY) < 1e-4
if not already:
    assert abs(frame_cy - OLD_CY) < 1e-4, f"unexpected front-window centre y={frame_cy}"
    for o in obs:
        mw = o.matrix_world.copy()
        inv = mw.inverted()
        for v in o.data.vertices:
            w = mw @ v.co
            w.y += SHIFT
            v.co = inv @ w
        o.data.update()
    bpy.context.view_layer.update()
after = {o.name: world_bounds(o) for o in obs}
after_counts = {o.name: (len(o.data.vertices), len(o.data.polygons)) for o in obs}

assert {n: before_counts[n] for n in TARGETS} == EXPECT_COUNTS, before_counts
assert after_counts == before_counts, "window topology changed"
for name in TARGETS:
    b, a = before[name], after[name]
    ob = bpy.data.objects[name]
    after_verts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    assert len(after_verts) == len(before_verts[name])
    for p0, p1 in zip(before_verts[name], after_verts):
        assert abs(p1.x - p0.x) < 1e-6 and abs(p1.z - p0.z) < 1e-6, (name, "x/z vertex moved")
        if not already:
            assert abs((p1.y - p0.y) - SHIFT) < 1e-6, (name, "wrong vertex y shift")
        else:
            assert abs(p1.y - p0.y) < 1e-6, (name, "unexpected vertex y shift")
    assert abs((a["y"][0] + a["y"][1]) / 2 - NEW_CY) < 1e-5, (name, a)
    if not already:
        assert abs((a["y"][0] - b["y"][0]) - SHIFT) < 1e-5 and abs((a["y"][1] - b["y"][1]) - SHIFT) < 1e-5, (name, b, a)
        assert max(abs(a["x"][k] - b["x"][k]) for k in (0, 1)) < 1e-6, (name, "x changed", b, a)
        assert max(abs(a["z"][k] - b["z"][k]) for k in (0, 1)) < 1e-6, (name, "z changed", b, a)

frame = after["Window_Front_Frame"]
assert abs(frame["y"][0] - (-0.940)) < 1e-5 and abs(frame["y"][1] - (-0.300)) < 1e-5, frame
assert abs(frame["y"][0] - SIDE_Y - 0.060) < 1e-5, "door-side margin is not 60 mm"
assert abs((frame["z"][1] - frame["z"][0]) - (before["Window_Front_Frame"]["z"][1] - before["Window_Front_Frame"]["z"][0])) < 1e-6, "frame height changed"
logo_name = "Body_WolfEmboss" if MODEL == "wolf" else "Body_GrossEmboss"
logo = bpy.data.objects.get(logo_name)
assert logo is not None, f"missing emboss {logo_name}"
lb = world_bounds(logo)
logo_gap = lb["y"][0] - frame["y"][1]
assert logo_gap > 0.30, f"window too close to {logo_name}: {logo_gap}"
for name in ("EntryDoor_Leaf", "Window_RightRear_Glass", "Window_LeftRear_Glass", "Window_LeftFrontNarrow_Glass", "Window_RearPanorama_Glass"):
    assert bpy.data.objects.get(name) is not None, f"missing unaffected object {name}"

report = {
    "model": MODEL, "blend": str(Path(bpy.data.filepath).name),
    "already_at_new_centre": already, "old_cy": OLD_CY, "new_cy": NEW_CY, "shift_m": SHIFT,
    "margin_to_right_door_side_m": round(frame["y"][0] - SIDE_Y, 6),
    "emboss": logo_name, "gap_window_to_emboss_m": round(logo_gap, 6),
    "counts_vertices_polygons": {n: list(after_counts[n]) for n in TARGETS},
    "bounds_before": before, "bounds_after": after,
    "materials": {n: [s.material.name if s.material else None for s in bpy.data.objects[n].material_slots] for n in TARGETS},
    "emboss_bounds": lb,
}
(OUT / f"front_window_move_{MODEL}.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_mainfile()
print("FRONT_WINDOW_MOVE", MODEL, "already=", already, "frame y", [round(v, 5) for v in frame["y"]], "gap door side", round(frame["y"][0] - SIDE_Y, 4), "gap emboss", round(logo_gap, 4), "blend", Path(bpy.data.filepath).name)
