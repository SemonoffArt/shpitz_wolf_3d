"""Re-import exported GLB/FBX into a clean scene, report stats and optionally render a check image."""
from __future__ import annotations

import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector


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


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def main():
    opt = parse()
    path = Path(opt["file"])
    kind = opt.get("kind", "glb").lower()
    render_out = opt.get("render")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    t0 = time.time()
    if kind == "glb":
        bpy.ops.import_scene.gltf(filepath=str(path))
    else:
        bpy.ops.import_scene.fbx(filepath=str(path))
    print(f"IMPORTED {path.name} in {time.time()-t0:.2f}s")
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    empties = [o for o in bpy.data.objects if o.type == "EMPTY"]
    tris = 0
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
        for c in o.bound_box:
            p = o.matrix_world @ Vector(c)
            for i in range(3):
                mn[i] = min(mn[i], p[i])
                mx[i] = max(mx[i], p[i])
    print("OBJECTS", len(bpy.data.objects), "MESHES", len(meshes), "EMPTIES", len(empties), "TRIS", tris)
    print("MATERIALS", len(bpy.data.materials), sorted(m.name for m in bpy.data.materials)[:40])
    print("IMAGES", [(i.name, tuple(i.size), bool(i.packed_file)) for i in bpy.data.images if i.type == "IMAGE"])
    print("BBOX_MIN", tuple(round(v, 4) for v in mn), "BBOX_MAX", tuple(round(v, 4) for v in mx))
    print("SIZE", tuple(round(mx[i] - mn[i], 4) for i in range(3)))
    roots = [o.name for o in bpy.data.objects if o.parent is None and o.type == "EMPTY"]
    print("ROOT_EMPTIES", roots[:20])
    print("TOP_EMPTIES", sorted(o.name for o in empties)[:40])

    if render_out:
        out = Path(render_out)
        out.parent.mkdir(parents=True, exist_ok=True)
        scene = bpy.context.scene
        world = bpy.data.worlds.new("CheckWorld")
        world.use_nodes = True
        bg = world.node_tree.nodes.get("Background")
        bg.inputs[0].default_value = (0.5, 0.55, 0.6, 1)
        bg.inputs[1].default_value = 0.8
        scene.world = world
        bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -0.003))
        floor = bpy.context.object
        fm = bpy.data.materials.new("CheckFloor")
        fm.use_nodes = True
        fb = fm.node_tree.nodes.get("Principled BSDF")
        fb.inputs["Base Color"].default_value = (0.35, 0.35, 0.35, 1)
        fb.inputs["Roughness"].default_value = 0.6
        floor.data.materials.append(fm)
        for name, loc, energy, size, col in (
            ("K", (4, -5, 7), 1500, 5.0, (1, 0.95, 0.9)),
            ("F", (-4, -5, 4), 800, 5.0, (0.85, 0.9, 1)),
            ("R", (-2, 5, 5), 1100, 4.0, (1, 0.96, 0.9)),
        ):
            ld = bpy.data.lights.new(name, "AREA")
            ld.energy = energy
            ld.size = size
            ld.color = col
            lo = bpy.data.objects.new(name, ld)
            scene.collection.objects.link(lo)
            lo.location = loc
            look_at(lo, (1.8, 0, 1.1))
        cd = bpy.data.cameras.new("CheckCam")
        cam = bpy.data.objects.new("CheckCam", cd)
        scene.collection.objects.link(cam)
        cam.location = (8.55, -8.55, 3.95)
        cd.lens = 68
        look_at(cam, (2.12, -0.02, 1.19))
        scene.camera = cam
        scene.render.engine = "BLENDER_EEVEE_NEXT"
        scene.render.resolution_x = 1100
        scene.render.resolution_y = 733
        scene.view_settings.view_transform = "AgX"
        scene.render.filepath = str(out)
        bpy.ops.render.render(write_still=True)
        print("CHECK_RENDER", str(out))


if __name__ == "__main__":
    main()
