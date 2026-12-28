"""Lock the entry-door outer frame ring and its four hinge plates to fixed white (turn 41).

The ring used Body_PanelWhite, which is repainted by livery themes; the hinge
plates inherited the same theme panel colour.  This idempotent patch gives the
ring and its four hinges one dedicated fixed white material (same warm white
as the factory finish) without touching geometry, the door leaf, the pressed
bead, the handle, rubber seals or any other Body_PanelWhite part.

Run on each delivered blend (saves in place, no geometry changes):
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/set_entry_door_frame_white_2027.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/set_entry_door_frame_white_2027.py
"""
from __future__ import annotations

import json
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
OUT = ROOT / "_work" / "theme41"
OUT.mkdir(parents=True, exist_ok=True)
FRAME = "EntryDoor_OuterFrame"
HINGES = [f"EntryDoor_Hinge_{i}" for i in range(1, 5)]
TARGETS = [FRAME] + HINGES
MATNAME = "EntryDoorFrame_White"
SOURCE = "Body_PanelWhite"


def srgb(hex_color):
    h = hex_color.strip("#")
    vals = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in vals) + (1.0,)


def principled(mat):
    return next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)


mat = bpy.data.materials.get(MATNAME)
created = False
if mat is None:
    src = bpy.data.materials.get(SOURCE)
    assert src is not None, f"missing source material {SOURCE}"
    mat = src.copy()
    mat.name = MATNAME
    created = True
b = principled(mat)
assert b is not None, "frame material has no Principled BSDF"
b.inputs["Base Color"].default_value = srgb("#eae7e1")
b.inputs["Roughness"].default_value = 0.30
b.inputs["Metallic"].default_value = 0.0
for key, val in (("Coat Weight", 0.25), ("Coat Roughness", 0.10), ("Specular IOR Level", 0.50)):
    try:
        b.inputs[key].default_value = val
    except Exception:
        pass
mat.diffuse_color = srgb("#eae7e1")

rows = {}
for name in TARGETS:
    ob = bpy.data.objects.get(name)
    assert ob is not None and ob.type == "MESH", f"missing mesh {name}"
    me = ob.data
    assert len(me.polygons) > 0 and len(me.vertices) > 0, f"empty mesh {name}"
    old_slots = [s.material.name if s.material else None for s in ob.material_slots]
    assert old_slots in ([SOURCE], [MATNAME]), f"unexpected slots on {name}: {old_slots}"
    verts_before = [(v.co.x, v.co.y, v.co.z) for v in me.vertices]
    polys_before = len(me.polygons)
    # One fixed material slot on the whole part; no painted or art material.
    me.materials.clear()
    me.materials.append(mat)
    for p in me.polygons:
        p.material_index = 0
    me.update()
    after_slots = [s.material.name if s.material else None for s in ob.material_slots]
    after_polys = sorted(set(p.material_index for p in me.polygons))
    assert after_slots == [MATNAME] and after_polys == [0], (name, after_slots, after_polys)
    assert len(me.vertices) == len(verts_before) and len(me.polygons) == polys_before
    assert all((v.co.x, v.co.y, v.co.z) == old for v, old in zip(me.vertices, verts_before)), f"geometry changed on {name}"
    rows[name] = {
        "slots_before": old_slots, "slots_after": after_slots, "polygons": len(me.polygons),
        "vertices": len(me.vertices), "all_polygons_slot_0": True, "geometry_unchanged": True,
    }

bpy.context.view_layer.update()
report = {
    "model": MODEL, "blend": str(Path(bpy.data.filepath).name), "material": MATNAME,
    "created": created, "source_material": SOURCE, "base_color_hex": "#eae7e1",
    "base_color_linear": [round(v, 6) for v in b.inputs["Base Color"].default_value],
    "roughness": round(b.inputs["Roughness"].default_value, 4), "objects": rows,
}
(OUT / f"frame_material_patch_{MODEL}.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_mainfile()
print("FRAME_MATERIAL_PATCH", MODEL, "created=", created, "objects=", TARGETS, "color=", report["base_color_linear"], "blend=", Path(bpy.data.filepath).name)
