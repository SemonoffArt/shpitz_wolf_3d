"""Turn 44: natural transparent glass/plastic front fixtures, an opaque
reflective backing behind every reflector, and the front window 20 mm further
from the right/door edge.

* Renames/re-tunes `Lamp_White` -> `Lamp_ClearPlastic` (alpha 0.46) and
  `Reflector_White` -> `Reflector_ClearPlastic` (alpha 0.34): cool grey-green
  clear plastic, glossy clearcoat, NO emission; glTF alphaMode BLEND.
* Creates the fixed opaque `Reflector_Backing` material (silver-white
  retroreflective base) and adds `FrontReflector_{R,L}_Backing` panels
  (114 x 62 mm, d 2.8..4.0 mm) between the solid seam gasket (122 x 70 mm)
  and the clear lens/prism, so theme artwork can never show through the
  reflector and the lens/prism read as clear plastic over a reflective base.
  The two gasket panels are solid (`turn44_solid_gasket=True`), the two
  backing panels are marked `turn44_backing=True`.
* Moves Window_Front_Frame / Glass / InnerBead by +20 mm along world Y
  (right/door flank is y=-1): centre y -0.620 -> -0.600, outer frame
  y -0.920..-0.280, right margin 80 mm.  No shape/topology change there.

Idempotent: a second run only verifies/retunes the final state.  Saves in place.
Run on each delivered blend:
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/turn44_clear_plastics_window_2027.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/turn44_clear_plastics_window_2027.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
OUT = ROOT / "_work" / "theme44"
OUT.mkdir(parents=True, exist_ok=True)
SRC = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))
import wolf_common as WC  # noqa: E402
import build_body as BB  # noqa: E402

MAT_SPECS = {
    "Lamp_ClearPlastic": dict(
        old="Lamp_White", hex="#cbd8d4", roughness=0.11, coat=0.55,
        coat_roughness=0.04, alpha=0.46, specular=0.55, metallic=0.0, blend="BLEND"),
    "Reflector_ClearPlastic": dict(
        old="Reflector_White", hex="#e1eae6", roughness=0.10, coat=0.45,
        coat_roughness=0.05, alpha=0.34, specular=0.55, metallic=0.0, blend="BLEND"),
    "Reflector_Backing": dict(
        old=None, hex="#e6ece9", roughness=0.24, coat=0.30,
        coat_roughness=0.08, alpha=1.0, specular=0.55, metallic=0.35, blend="OPAQUE"),
}
EXPECTED_USERS = {
    "Lamp_ClearPlastic": ["FrontMarker_L_Lens", "FrontMarker_R_Lens"],
    "Reflector_ClearPlastic": [
        "FrontReflector_L_Lens", "FrontReflector_L_Prism",
        "FrontReflector_R_Lens", "FrontReflector_R_Prism"],
    "Reflector_Backing": ["FrontReflector_L_Backing", "FrontReflector_R_Backing"],
}


def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_linear(h: str):
    h = h.lstrip("#")
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (1.0,)


def material_users(mat):
    return sorted(
        ob.name for ob in bpy.data.objects
        if any(s.material == mat for s in ob.material_slots)
    )


def set_input(bsdf, name, value, optional=False):
    if name in bsdf.inputs:
        bsdf.inputs[name].default_value = value
        return True
    if not optional:
        raise AssertionError(f"Principled BSDF input missing: {name}")
    return False


def apply_material(mat, spec):
    assert mat.use_nodes and mat.node_tree
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    assert bsdf is not None, f"no Principled BSDF in {mat.name}"
    set_input(bsdf, "Base Color", hex_linear(spec["hex"]))
    set_input(bsdf, "Metallic", spec["metallic"])
    set_input(bsdf, "Roughness", spec["roughness"])
    set_input(bsdf, "IOR", 1.45)
    set_input(bsdf, "Alpha", spec["alpha"])
    set_input(bsdf, "Coat Weight", spec["coat"])
    set_input(bsdf, "Coat Roughness", spec["coat_roughness"])
    set_input(bsdf, "Specular IOR Level", spec["specular"], optional=True)
    set_input(bsdf, "Transmission Weight", 0.0, optional=True)
    set_input(bsdf, "Emission Color", (0.0, 0.0, 0.0, 1.0), optional=True)
    set_input(bsdf, "Emission Strength", 0.0, optional=True)
    mat.use_backface_culling = False
    if spec["blend"] == "BLEND":
        try:
            mat.blend_method = "BLEND"
        except Exception as exc:  # pragma: no cover - Blender 4.5 still exposes it
            print("WARN blend_method:", exc)
        try:
            mat.surface_render_method = "BLENDED"
        except Exception as exc:
            print("WARN surface_render_method:", exc)
        try:
            mat.show_transparent_back = True
        except Exception:
            pass
    else:
        try:
            mat.blend_method = "OPAQUE"
        except Exception as exc:
            print("WARN blend_method opaque:", exc)
        try:
            mat.surface_render_method = "DITHERED"
        except Exception:
            pass
    c = hex_linear(spec["hex"])
    mat.diffuse_color = (c[0], c[1], c[2], spec["alpha"] if spec["alpha"] < 1 else 1.0)


# ── Materials ───────────────────────────────────────────────────────────────
mat_report = {}
for new_name, spec in MAT_SPECS.items():
    old_name = spec["old"]
    old = bpy.data.materials.get(old_name) if old_name else None
    mat = bpy.data.materials.get(new_name)
    if mat is None:
        if old is not None:
            old.name = new_name
            mat = old
            old = None
        else:
            mat = WC._mat_nodes(
                new_name, spec["hex"], metallic=spec["metallic"], roughness=spec["roughness"],
                coat=spec["coat"], coat_roughness=spec["coat_roughness"],
                alpha=spec["alpha"], specular=spec["specular"])
    elif old is not None and old != mat:
        for ob in bpy.data.objects:
            for slot in ob.material_slots:
                if slot.material == old:
                    slot.material = mat
        bpy.data.materials.remove(old)
        old = None
    assert mat is not None
    apply_material(mat, spec)
    mat_report[new_name] = {
        "renamed_from": old_name, "hex": spec["hex"],
        "base_linear": list(hex_linear(spec["hex"])[:3]),
        "roughness": spec["roughness"], "metallic": spec["metallic"],
        "coat": spec["coat"], "coat_roughness": spec["coat_roughness"],
        "alpha": spec["alpha"], "specular": spec["specular"],
        "emission_strength": 0.0, "blend": spec["blend"],
        "blend_method": getattr(mat, "blend_method", None),
        "surface_render_method": getattr(mat, "surface_render_method", None),
    }
assert bpy.data.materials.get("Lamp_White") is None, "old Lamp_White still exists"
assert bpy.data.materials.get("Reflector_White") is None, "old Reflector_White still exists"


# ── Reflector panels: solid gasket + opaque reflective backing + clear lens/prism
def set_parent_keep_world(obj, parent):
    mw = obj.matrix_world.copy()
    obj.parent = parent
    obj.matrix_parent_inverse = parent.matrix_world.inverted()
    obj.matrix_world = mw


def world_bounds(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {
        "x": [min(p.x for p in pts), max(p.x for p in pts)],
        "y": [min(p.y for p in pts), max(p.y for p in pts)],
        "z": [min(p.z for p in pts), max(p.z for p in pts)],
    }


def yz_covered(ob, y, z):
    me = ob.data
    mw = ob.matrix_world
    for poly in me.polygons:
        pts = [mw @ me.vertices[i].co for i in poly.vertices]
        inside = False
        n = len(pts)
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            if (a.z > z) != (b.z > z):
                yy = (b.y - a.y) * (z - a.z) / (b.z - a.z) + a.y
                if y < yy:
                    inside = not inside
        if inside:
            return True
    return False


coll = bpy.data.collections.get("06_LIGHTS_AND_TRIM")
asm = bpy.data.objects.get("LIGHTS_Reflectors_Mudflaps")
assert coll is not None and asm is not None, "missing lights collection/assembly"
materials_by_name = {}
for mn in ("RightTrim_Seam", "Reflector_Backing", "Plastic_Charcoal", "Chrome_Dull"):
    m = bpy.data.materials.get(mn)
    assert m is not None, f"missing material {mn}"
    WC.MATS[mn] = m
    materials_by_name[mn] = m


def ensure_panel(name, sign, w, h, r, seg, d_back, d_front, mat_name, rings, bevel, marker):
    obj = bpy.data.objects.get(name)
    rebuilt = False
    if obj is None or obj.get(marker) is not True:
        old_mesh = obj.data if (obj is not None and obj.type == "MESH") else None
        if obj is not None:
            bpy.data.objects.remove(obj, do_unlink=True)
        if old_mesh is not None and old_mesh.users == 0:
            bpy.data.meshes.remove(old_mesh)
        rp = BB.front_mapper(sign * BB.FRONT_REFLECTOR_Y, BB.FRONT_REFLECTOR_Z)
        obj = BB.make_surface_panel(name, (0, 0), w, h, r, rp, d_back, d_front,
                                    materials_by_name[mat_name], coll, seg=seg,
                                    rings=rings, bevel=bevel, bevel_segs=2)
        set_parent_keep_world(obj, asm)
        obj[marker] = True
        rebuilt = True
    bpy.context.view_layer.update()
    assert obj.parent == asm, (name, "parent lost")
    assert obj.material_slots and obj.material_slots[0].material == materials_by_name[mat_name], name
    return obj, rebuilt


panel_report = {}
for sign, lab in ((-1, "R"), (1, "L")):
    gasket, g_rebuilt = ensure_panel(
        f"FrontReflector_{lab}_Gasket", sign, 0.122, 0.070, 0.009, 8, -0.001, 0.003,
        "RightTrim_Seam", (0.0, 0.5, 1.0), 0.0015, "turn44_solid_gasket")
    backing, b_rebuilt = ensure_panel(
        f"FrontReflector_{lab}_Backing", sign, 0.114, 0.062, 0.007, 10, 0.0028, 0.0040,
        "Reflector_Backing", (0.0, 0.35, 0.7, 0.92, 1.0), 0.0012, "turn44_backing")
    lens = bpy.data.objects.get(f"FrontReflector_{lab}_Lens")
    prism = bpy.data.objects.get(f"FrontReflector_{lab}_Prism")
    assert lens is not None and prism is not None, f"missing lens/prism {lab}"
    cy, cz = sign * BB.FRONT_REFLECTOR_Y, BB.FRONT_REFLECTOR_Z
    # Glass apron must be fully covered by the opaque backing and the solid gasket
    # (so no body/theme artwork is visible through the reflector).
    for dy, dz in ((0.0, 0.0), (0.045, 0.022), (-0.045, 0.022), (0.045, -0.022), (-0.045, -0.022),
                   (0.0, 0.022), (0.0, -0.022)):
        y, z = cy + dy, cz + dz
        assert yz_covered(backing, y, z), (f"{lab}_Backing", "aperture sample not covered", dy, dz)
        assert yz_covered(gasket, y, z), (f"{lab}_Gasket", "aperture sample not covered", dy, dz)
        assert yz_covered(lens, y, z), (f"{lab}_Lens", "no lens at sample", dy, dz)
    assert yz_covered(prism, cy, cz) and yz_covered(prism, cy + 0.025, cz + 0.010), (f"{lab}_Prism", "coverage")
    gb, bb = world_bounds(gasket), world_bounds(backing)
    panel_report[f"FrontReflector_{lab}_Gasket"] = {
        "rebuilt": g_rebuilt, "vertices": len(gasket.data.vertices), "polygons": len(gasket.data.polygons),
        "bounds": gb, "material": gasket.material_slots[0].material.name}
    panel_report[f"FrontReflector_{lab}_Backing"] = {
        "rebuilt": b_rebuilt, "vertices": len(backing.data.vertices), "polygons": len(backing.data.polygons),
        "bounds": bb, "material": backing.material_slots[0].material.name,
        "centre_covered": yz_covered(backing, cy, cz)}

# Now that the backing panels exist, verify exclusive material user sets.
for new_name, expected in EXPECTED_USERS.items():
    mat = bpy.data.materials[new_name]
    users = material_users(mat)
    assert users == sorted(expected), (new_name, users, expected)
    mat_report[new_name]["users"] = users
    mat_report[new_name]["blend_method"] = getattr(mat, "blend_method", None)
    mat_report[new_name]["surface_render_method"] = getattr(mat, "surface_render_method", None)

# ── Front window +20 mm away from the right/door edge ───────────────────────
TARGETS = ("Window_Front_Frame", "Window_Front_Glass", "Window_Front_InnerBead")
OLD_CY, NEW_CY, SHIFT = -0.620, -0.600, 0.020
SIDE_Y = -1.000
EXPECT_COUNTS = {"Window_Front_Frame": (432, 432), "Window_Front_Glass": (290, 324),
                 "Window_Front_InnerBead": (432, 432)}


def cy_of(bb):
    return (bb["y"][0] + bb["y"][1]) / 2


obs = [bpy.data.objects.get(n) for n in TARGETS]
assert all(o is not None and o.type == "MESH" for o in obs), "missing window meshes"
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
assert before_counts == EXPECT_COUNTS, before_counts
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
    assert abs(max(abs(p1.x - p0.x) for p0, p1 in zip(before_verts[name], after_verts))) < 1e-6, (name, "x moved")
    assert abs(max(abs(p1.z - p0.z) for p0, p1 in zip(before_verts[name], after_verts))) < 1e-6, (name, "z moved")

frame = after["Window_Front_Frame"]
assert abs(frame["y"][0] - (-0.920)) < 1e-5 and abs(frame["y"][1] - (-0.280)) < 1e-5, frame
assert abs(frame["y"][0] - SIDE_Y - 0.080) < 1e-5, "door-side margin is not 80 mm"
assert abs((after["Window_Front_Frame"]["z"][1] - after["Window_Front_Frame"]["z"][0])
           - (before["Window_Front_Frame"]["z"][1] - before["Window_Front_Frame"]["z"][0])) < 1e-6

report = {
    "model": MODEL, "blend": Path(bpy.data.filepath).name, "materials": mat_report,
    "panels": panel_report,
    "window": {
        "already_at_target": bool(already), "center_y": NEW_CY,
        "shift_this_run": 0.0 if already else SHIFT, "right_margin": 0.080,
        "counts": after_counts, "bounds_before": before, "bounds_after": after,
    },
    "saved": False,
}
bpy.ops.wm.save_mainfile()
report["saved"] = True
out = OUT / f"patch_{MODEL}.json"
out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(
    f"TURN44_PATCH {MODEL} window_already={already} "
    f"materials={ {k: (v['blend_method'], v['surface_render_method'], v['users']) for k, v in mat_report.items()} } "
    f"panels={ {k: (v['vertices'], v['polygons'], v['rebuilt']) for k, v in panel_report.items()} } "
    f"window_y={frame['y']} report={out.name}")
