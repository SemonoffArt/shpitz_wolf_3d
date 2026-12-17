"""Export GLB/FBX deliverables (camp configuration + clean base/travel configuration)."""
from __future__ import annotations

import sys
import time
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import build_studio


def parse():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    out = {}
    i = 0
    while i < len(args):
        if args[i].startswith("--"):
            out[args[i][2:]] = args[i + 1] if i + 1 < len(args) else "1"
            i += 2
        else:
            i += 1
    return out


BASE_EXCLUDED = {"step", "steadies", "awning", "rack", "plate", "box"}


def collect_selection(camp: bool):
    bpy.ops.object.select_all(action="DESELECT")
    colls = {
        "body": "01_BODY",
        "glazing": "02_GLAZING",
        "entry": "03_ENTRY_AND_HATCHES",
        "chassis": "04_CHASSIS",
        "wheels": "05_WHEELS",
        "trim": "06_LIGHTS_AND_TRIM",
        "step": "07_ENTRY_STEP",
        "steadies": "08_STABILISERS",
        "awning": "ACC_AWNING_UseRoof",
        "rack": "ACC_BIKE_RACK",
        "plate": "ACC_PLATE",
        "box": "ACC_DRAWBAR_BOX",
    }
    selected = []
    root = bpy.data.objects.get("Shpitz_Wolf")
    if root:
        root.select_set(True)
        selected.append(root)
    for key, cname in colls.items():
        if not camp and key in BASE_EXCLUDED:
            continue
        coll = bpy.data.collections.get(cname)
        if coll is None:
            continue
        # group empty(s) linked to the SHPITZ_WOLF root collection
        for e in bpy.data.objects:
            if e.type == "EMPTY" and e.get("collection") == cname:
                e.select_set(True)
                selected.append(e)
        for o in coll.objects:
            o.select_set(True)
            selected.append(o)
    return selected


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


def export_fbx(path: Path):
    bpy.ops.export_scene.fbx(
        filepath=str(path),
        use_selection=True,
        object_types={"EMPTY", "MESH"},
        use_mesh_modifiers=True,
        use_mesh_modifiers_render=True,
        mesh_smooth_type="FACE",
        use_triangles=False,
        use_tspace=True,
        use_custom_props=True,
        use_metadata=True,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_ALL",
        axis_forward="-Z",
        axis_up="Y",
        global_scale=1.0,
        bake_anim=False,
        add_leaf_bones=False,
        path_mode="COPY",
        embed_textures=True,
        check_existing=False,
    )


def main():
    opt = parse()
    out_dir = Path(opt["out"])
    out_dir.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    # camera markers would otherwise override the scene camera at render time; irrelevant for export
    for m in list(scene.timeline_markers):
        scene.timeline_markers.remove(m)
    for camp, prefix in ((True, "Shpitz_Wolf"), (False, "Shpitz_Wolf_Base")):
        build_studio.set_camp_state(camp)
        sel = collect_selection(camp)
        print(f"EXPORT {prefix}: {len(sel)} objects selected")
        t0 = time.time()
        glb = out_dir / f"{prefix}.glb"
        export_glb(glb)
        print("  GLB", glb.stat().st_size, "bytes", f"{time.time()-t0:.1f}s")
        t0 = time.time()
        fbx = out_dir / f"{prefix}.fbx"
        export_fbx(fbx)
        print("  FBX", fbx.stat().st_size, "bytes", f"{time.time()-t0:.1f}s")


if __name__ == "__main__":
    main()
