"""Fast preview renders of the current .blend, used during modelling."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

argv = sys.argv
args = argv[argv.index("--") + 1:] if "--" in argv else []
out_dir = Path(args[0]) if args else Path(r"D:\7Art\shptz\_work\preview")
out_dir.mkdir(parents=True, exist_ok=True)
views = args[1].split(",") if len(args) > 1 else ["front_right", "rear_left"]
engine = args[2] if len(args) > 2 else "EEVEE"

scene = bpy.context.scene
bpy.ops.wm.read_factory_settings(use_empty=False) if False else None


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


# world
world = bpy.data.worlds.get("QuickWorld") or bpy.data.worlds.new("QuickWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.62, 0.68, 0.75, 1)
bg.inputs[1].default_value = 0.7

# floor
if "QuickFloor" not in bpy.data.objects:
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -0.002))
    floor = bpy.context.object
    floor.name = "QuickFloor"
    m = bpy.data.materials.new("QuickFloorMat")
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (0.42, 0.42, 0.42, 1)
    b.inputs["Roughness"].default_value = 0.55
    floor.data.materials.append(m)

def area(name, loc, energy, size, color=(1, 1, 1)):
    if name in bpy.data.objects:
        return bpy.data.objects[name]
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.shape = "DISK"
    data.size = size
    data.color = color
    ob = bpy.data.objects.new(name, data)
    scene.collection.objects.link(ob)
    ob.location = loc
    look_at(ob, (1.6, 0, 1.1))
    return ob

area("QuickKey", (3.0, -4.0, 6.5), 1300, 5.0, (1.0, 0.96, 0.90))
area("QuickFill", (-3.5, -4.5, 3.5), 700, 5.0, (0.86, 0.92, 1.0))
area("QuickRim", (0.5, 5.0, 5.0), 900, 4.0, (1.0, 0.98, 0.95))

cam = bpy.data.objects.get("QuickCam")
if cam is None:
    cd = bpy.data.cameras.new("QuickCam")
    cam = bpy.data.objects.new("QuickCam", cd)
    scene.collection.objects.link(cam)
scene.camera = cam
cam.data.lens = 58
cam.data.sensor_width = 36

view_positions = {
    "front_right": ((6.2, -5.6, 2.65), (1.60, -0.05, 1.05), 58),
    "front_left": ((6.2, 5.6, 2.65), (1.60, 0.05, 1.05), 58),
    "rear_left": ((-2.9, 5.9, 2.75), (1.45, 0.0, 1.05), 58),
    "rear_right": ((-2.8, -5.9, 2.75), (1.45, 0.0, 1.05), 58),
    "side_right": ((1.55, -7.7, 1.60), (1.55, 0, 1.25), 62),
    "side_left": ((1.55, 7.7, 1.60), (1.55, 0, 1.25), 62),
    "front": ((7.8, 0, 1.7), (2.0, 0, 1.25), 70),
    "rear": ((-6.2, 0, 1.6), (1.3, 0, 1.15), 70),
    "top": ((2.2, 0, 8.0), (1.7, 0, 1.2), 55),
}

scene.render.resolution_x = 1280
scene.render.resolution_y = 860
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.film_transparent = False
scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass

if engine.upper() == "CYCLES":
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "CUDA"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type != "CPU"
    scene.cycles.device = "GPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
else:
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    try:
        scene.eevee.taa_render_samples = 24
        scene.eevee.use_raytracing = True
    except Exception:
        pass

for v in views:
    loc, target, lens = view_positions[v]
    cam.location = loc
    cam.data.lens = lens
    look_at(cam, target)
    scene.render.filepath = str(out_dir / f"{v}.png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", scene.render.filepath)
