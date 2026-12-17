"""Studio environment: seamless cyclorama, lights, cameras, presets."""
from __future__ import annotations

import math
from math import cos, sin, pi, radians, atan, tan

import bpy
from mathutils import Vector

from wolf_common import get_collection, link_obj, srgb


def _look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


# view -> camera position, target, focal length (mm, 36 mm sensor)
VIEWS = {
    "Hero_FrontRight_Camp": dict(pos=(8.55, -8.55, 3.95), target=(2.12, -0.02, 1.19), lens=68),
    "Hero_RearLeft_Camp": dict(pos=(-4.55, 8.62, 3.72), target=(1.94, 0.02, 1.24), lens=76),
    "Hero_FrontLeft_Camp": dict(pos=(8.60, 8.20, 3.75), target=(2.08, 0.02, 1.22), lens=80),
    "Hero_RearRight_Camp": dict(pos=(-4.50, -8.75, 3.65), target=(1.88, -0.02, 1.24), lens=74),
    "Side_Right": dict(pos=(2.12, -13.0, 1.68), target=(2.12, 0.0, 1.28), lens=86),
    "Side_Left": dict(pos=(2.12, 13.0, 1.68), target=(2.12, 0.0, 1.28), lens=86),
    "Rear_Elevation": dict(pos=(-8.8, 0.0, 1.56), target=(0.0, 0.0, 1.30), lens=96, res=(1800, 1800)),
    "Front_Elevation": dict(pos=(11.9, 0.0, 1.56), target=(1.75, 0.0, 1.30), lens=100, res=(1800, 1800)),
"Detail_Rear_Lower": dict(pos=(-4.15, -1.35, 1.38), target=(0.0, 0.0, 1.02), lens=58, res=(1800, 1200)),
"Detail_Rear_Rack": dict(pos=(-2.74, -1.56, 2.55), target=(-0.04, -0.02, 1.63), lens=53, res=(1800, 1200)),
    "Detail_Front_Nose": dict(pos=(6.15, -2.95, 2.08), target=(2.84, -0.22, 1.66), lens=61, res=(1800, 1200)),
    "Detail_Wheel_Step": dict(pos=(4.25, -4.20, 1.06), target=(1.90, -1.02, 0.62), lens=59, res=(1800, 1200)),
"Detail_Awning": dict(pos=(4.55, -3.35, 2.95), target=(1.95, -1.03, 2.37), lens=66, res=(1800, 1200)),
    "Detail_Drawbar": dict(pos=(5.55, -2.80, 1.24), target=(3.76, 0.02, 0.36), lens=60, res=(1800, 1200)),
    "Detail_Left_Front": dict(pos=(4.65, 5.25, 2.10), target=(2.35, 0.95, 1.40), lens=62, res=(1800, 1200)),
    "Base_Hero_FrontRight": dict(pos=(8.05, -8.10, 3.75), target=(1.94, -0.02, 1.18), lens=72),
    "Base_Hero_RearLeft": dict(pos=(-4.25, 8.15, 3.63), target=(1.82, 0.02, 1.22), lens=78),
}


def _build_cove(coll):
    # floor -> curved cove -> tall wall, revolved around the origin
    r_flat = 15.0
    r_cove = 5.2
    h_wall = 12.0
    # radial profile (r, z)
    prof = [(0.0, 0.0)]
    for i in range(1, 31):
        prof.append((r_flat * i / 30.0, 0.0))
    for i in range(1, 21):
        a = (pi / 2) * i / 20
        prof.append((r_flat + r_cove * sin(a), r_cove * (1 - cos(a))))
    for i in range(1, 13):
        prof.append((r_flat + r_cove, r_cove + (h_wall - r_cove) * i / 12))
    nseg = 160
    verts = []
    for j in range(nseg):
        a = 2 * pi * j / nseg
        ca, sa = cos(a), sin(a)
        for r, z in prof:
            verts.append((r * ca, r * sa, z))
    # centre vertex
    cidx = len(verts)
    verts.append((0.0, 0.0, 0.0))
    faces = []
    m = len(prof)
    # centre fan to first ring
    for j in range(nseg):
        j1 = (j + 1) % nseg
        faces.append((cidx, j * m + 0, j1 * m + 0))
    for j in range(nseg):
        j1 = (j + 1) % nseg
        for i in range(m - 1):
            faces.append((j * m + i, j * m + i + 1, j1 * m + i + 1, j1 * m + i))
    obj = bpy.data.objects.new("Studio_Cyclorama", bpy.data.meshes.new("Studio_Cyclorama"))
    obj.data.from_pydata(verts, [], faces)
    obj.data.update()
    coll.objects.link(obj)
    mat = bpy.data.materials.new("Studio_CoveMat")
    mat.use_nodes = True
    mat.use_backface_culling = False
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb("#7b756e")
    bsdf.inputs["Roughness"].default_value = 0.55
    try:
        bsdf.inputs["Specular IOR Level"].default_value = 0.32
    except Exception:
        pass
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def _make_light(coll, name, loc, target, energy, size, color=(1.0, 1.0, 1.0), size_y=None, spread=180.0):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = "RECTANGLE" if size_y is not None else "DISK"
    data.size = size
    if size_y is not None:
        data.size_y = size_y
    try:
        data.spread = radians(spread)
    except Exception:
        pass
    ob = bpy.data.objects.new(name, data)
    coll.objects.link(ob)
    ob.location = loc
    _look_at(ob, target)
    return ob


def build_studio(scene, model_root=None):
    studio = get_collection("STUDIO")
    env_coll = get_collection("STUDIO_Cyclorama", studio)
    lights_coll = get_collection("STUDIO_Lights", studio)
    cams_coll = get_collection("STUDIO_Cameras", studio)

    cove = _build_cove(env_coll)
    cove.hide_select = True

    # World: very low warm ambient, mainly for glass reflections
    world = bpy.data.worlds.new("Studio_World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.055, 0.050, 0.046, 1.0)
    bg.inputs["Strength"].default_value = 0.45
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Four big softboxes around the product + soft top light; tuned for AgX
    _make_light(lights_coll, "LIGHT_Key_Warm", (4.9, -6.2, 6.8), (1.9, 0.0, 1.15), 2250, 6.2, (1.0, 0.935, 0.86), size_y=4.6)
    _make_light(lights_coll, "LIGHT_Fill_Cool", (-3.4, -7.6, 3.9), (1.8, 0.0, 1.1), 850, 6.0, (0.82, 0.89, 1.0), size_y=4.4)
    _make_light(lights_coll, "LIGHT_Rim_BackLeft", (-5.0, 5.2, 5.4), (1.4, 0.2, 1.4), 1850, 5.4, (1.0, 0.95, 0.89), size_y=3.8)
    _make_light(lights_coll, "LIGHT_BackRight", (4.6, 5.4, 3.6), (2.1, 0.0, 1.2), 760, 5.0, (0.88, 0.92, 1.0), size_y=3.6)
    _make_light(lights_coll, "LIGHT_Top_Soft", (2.0, 0.0, 8.8), (2.0, 0.0, 1.0), 700, 6.0, (1.0, 0.985, 0.96), size_y=4.0)
    _make_light(lights_coll, "LIGHT_Front_Accent", (7.4, -1.5, 3.35), (3.0, -0.18, 1.74), 540, 2.5, (1.0, 0.955, 0.90), size_y=1.8)
    # gentle backdrop wash to get a soft gradient behind the trailer
    _make_light(lights_coll, "LIGHT_Backdrop_Wash", (0.0, 0.0, 11.5), (0.0, 13.5, 1.2), 900, 7.0, (0.95, 0.93, 0.90), size_y=4.5)

    # Cameras
    cams = {}
    for vname, cfg in VIEWS.items():
        cd = bpy.data.cameras.new("CAM_" + vname)
        cd.lens = cfg["lens"]
        cd.sensor_width = 36.0
        cd.sensor_fit = "AUTO"
        # reasonable clip planes
        cd.clip_start = 0.1
        cd.clip_end = 100.0
        ob = bpy.data.objects.new("CAM_" + vname, cd)
        cams_coll.objects.link(ob)
        ob.location = cfg["pos"]
        _look_at(ob, cfg["target"])
        cams[vname] = ob
    scene.camera = cams["Hero_FrontRight_Camp"]

    # view transform
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.20
    scene.view_settings.gamma = 1.0
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.resolution_x = 2400
    scene.render.resolution_y = 1600
    scene.render.resolution_percentage = 100
    scene.render.use_file_extension = True
    scene.render.image_settings.compression = 30
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 6
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.use_fast_gi = False
    scene.cycles.device = "GPU"
    scene.cycles.tile_size = 2048
    # enable GPU devices (CUDA)
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "CUDA"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type != "CPU"
    except Exception as e:
        print("GPU setup warning:", e)

    # timeline markers for all cameras (click marker / switch camera by frame in sequencer is not needed;
    # markers with cameras make it easy to switch & render stills)
    for i, (vname, ob) in enumerate(cams.items()):
        m = scene.timeline_markers.new("CAM_" + vname, frame=1 + i * 10)
        m.camera = ob
    scene.frame_set(1)
    scene.camera = cams["Hero_FrontRight_Camp"]

    return {
        "studio_coll": studio,
        "views": cams,
        "model_root": model_root,
    }


ACC_COLLECTIONS = ["ACC_AWNING_UseRoof", "ACC_BIKE_RACK", "ACC_PLATE", "ACC_DRAWBAR_BOX"]
CAMP_COLLECTIONS = ACC_COLLECTIONS + ["07_ENTRY_STEP"]


def set_camp_state(enabled: bool):
    """Show/hide removable accessories and camping equipment."""
    for cname in CAMP_COLLECTIONS:
        coll = bpy.data.collections.get(cname)
        if coll is None:
            continue
        coll.hide_render = not enabled
        coll.hide_viewport = not enabled
    # studio remains visible
    for obj in bpy.data.objects:
        if obj.name.startswith(("Awning_", "BikeRack_", "Plate_")) or obj.name.startswith(("EntryStep_",)):
            try:
                obj.hide_render = not enabled
                obj.hide_set(not enabled)
            except Exception:
                pass


def setup_render(scene, samples=96, res=None, engine="CYCLES"):
    scene.render.engine = engine
    if engine == "CYCLES":
        scene.cycles.samples = samples
        scene.cycles.use_denoising = True
        scene.cycles.device = "GPU"
        try:
            prefs = bpy.context.preferences.addons["cycles"].preferences
            prefs.compute_device_type = "CUDA"
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type != "CPU"
        except Exception:
            pass
    if res:
        scene.render.resolution_x, scene.render.resolution_y = res
