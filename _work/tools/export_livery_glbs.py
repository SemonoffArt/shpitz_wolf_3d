"""Bake all eight livery concepts (all four sides) into GLBs for the web viewer.

Run:  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/export_livery_glbs.py
Output: deliverables/web/assets/models/livery_{key}.glb (8 schemes) + livery_white.glb
(copied from the Camp Shpitz_Wolf.glb; every GLB includes the GKA L500 drawbar box).
The main deliverables/Shpitz_Wolf.blend is NOT saved/modified.
"""
from __future__ import annotations

import shutil
import sys
import time
from pathlib import Path

import bpy
from mathutils import Matrix

ROOT = Path(r"D:\7Art\shptz")
OUT = ROOT / "deliverables" / "web" / "assets" / "models"
OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(ROOT / "_work" / "tools"))
import render_liveries as RL  # noqa: E402  (executes only the definitions; main() is guarded)

try:
    bpy.ops.wm.save_version = 0
except Exception:
    pass


def studio_objects():
    skip = set()
    for coll in bpy.data.collections:
        if coll.name.startswith("STUDIO"):
            for o in coll.objects:
                skip.add(o.name)
    for o in bpy.context.scene.objects:
        if o.type in {"CAMERA", "LIGHT"} or o.name.startswith(("STUDIO_", "CAM_", "LIGHT_", "Studio_")):
            skip.add(o.name)
    return skip


def export_glb(path: Path):
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_extras=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_skins=False,
        export_morph=False,
        export_attributes=False,
        export_vertex_color="NONE",
        export_all_influences=False,
        export_try_sparse_sk=False,
        check_existing=False,
    )


def main():
    scene = bpy.context.scene
    for m in list(scene.timeline_markers):
        scene.timeline_markers.remove(m)
    root = bpy.data.objects["Shpitz_Wolf"]
    skip = studio_objects()
    for s in RL.SCHEMES:
        RL.apply_scheme(s)
        # parent decals to the model root (identity transform) for a clean hierarchy
        for ov in RL.overlay_objs:
            ov.parent = root
            ov.matrix_parent_inverse = Matrix.Identity(4)
        bpy.context.view_layer.update()
        bpy.ops.object.select_all(action="DESELECT")
        n = 0
        for o in scene.objects:
            if o.name in skip:
                continue
            o.hide_set(False)
            o.select_set(True)
            n += 1
        bpy.context.view_layer.objects.active = root
        out = OUT / f"livery_{s['key']}.glb"
        t0 = time.time()
        export_glb(out)
        print(f"LIVERY_GLB {out.name} objects={n} size={out.stat().st_size} in {time.time()-t0:.1f}s", flush=True)
    RL.reset()
    # white factory model = exact copy of the delivered Camp GLB
    white = OUT / "livery_white.glb"
    shutil.copyfile(ROOT / "deliverables" / "Shpitz_Wolf.glb", white)
    print("WHITE_GLB", white.name, white.stat().st_size)


if __name__ == "__main__":
    main()
