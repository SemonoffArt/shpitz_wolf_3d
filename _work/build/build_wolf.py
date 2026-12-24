"""Build the complete Shpitz WOLF (Petsun) camper trailer scene.

Run:
    blender -b --factory-startup -P build_wolf.py
"""
from __future__ import annotations

import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import build_body
import build_under
import build_accessories
import build_box
from wolf_common import WORK, build_materials, get_collection


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Shpitz_Wolf"
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "MILLIMETERS"
    return scene


def build_collections():
    names = {
        "body": "01_BODY",
        "glazing": "02_GLAZING",
        "entry": "03_ENTRY_AND_HATCHES",
        "chassis": "04_CHASSIS",
        "wheels": "05_WHEELS",
        "trim": "06_LIGHTS_AND_TRIM",
        "step": "07_ENTRY_STEP",
        "awning": "ACC_AWNING_UseRoof",
        "plate": "ACC_PLATE",
        "box": "ACC_DRAWBAR_BOX",
    }
    return {k: get_collection(v) for k, v in names.items()}


def group_into_root(colls):
    """Put model collections under a single SHPITZ_WOLF root collection."""
    scene_coll = bpy.context.scene.collection
    root = bpy.data.collections.new("SHPITZ_WOLF")
    scene_coll.children.link(root)
    for c in colls.values():
        if c.name in scene_coll.children:
            scene_coll.children.unlink(c)
        root.children.link(c)
    return root


ASSEMBLY_LABELS = {
    "body": "BODY_Shell_and_Mouldings",
    "glazing": "GLAZING_Windows",
    "entry": "ENTRY_Door_Hatches_Vents",
    "chassis": "CHASSIS_Drawbar_Axle",
    "wheels": "WHEELS_Tyres_Fenders",
    "trim": "LIGHTS_Reflectors_Mudflaps",
    "step": "ENTRY_STEP_Aluminium",
    "awning": "ACC_AWNING_UseRoof",
    "plate": "ACC_PLATE_7777_66",
    "box": "ACC_DRAWBAR_BOX_GKA_L500",
}


def create_hierarchy(colls, root_coll):
    """Add a clean empty-object hierarchy for GLB/FBX and general scene navigation."""
    from mathutils import Matrix
    root = bpy.data.objects.new("Shpitz_Wolf", None)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = 0.35
    root_coll.objects.link(root)
    root["model"] = "Shpitz WOLF camper trailer"
    root["manufacturer"] = "PETSUN"
    root["units"] = "metres / Z-up in Blender (Y-up in GLB)"
    root["body_length_mm"] = 3100
    root["body_width_mm"] = 2000
    root["body_height_mm"] = 2140
    root["total_length_with_coupling_mm"] = 4340
    root["total_height_mm"] = 2640
    root["inner_length_mm"] = 3030
    root["inner_width_mm"] = 1930
    root["inner_height_mm"] = 1860
    root["configuration"] = "Camp: side awning, license plate and entry step shown; no stabilisers; accessories are separate assemblies; rear bike rack removed"
    empties = {}
    for key, coll in colls.items():
        e = bpy.data.objects.new(ASSEMBLY_LABELS.get(key, key.upper()), None)
        e.empty_display_type = "PLAIN_AXES"
        e.empty_display_size = 0.18
        root_coll.objects.link(e)
        e.parent = root
        e.matrix_parent_inverse = Matrix.Identity(4)
        e["collection"] = coll.name
        for o in list(coll.objects):
            o.parent = e
            o.matrix_parent_inverse = Matrix.Identity(4)
        empties[key] = e
    return root, empties


def main(with_studio=False):
    scene = reset_scene()
    build_materials()
    colls = build_collections()
    build_body.build_all(colls)
    build_under.build_all(colls)
    build_accessories.build_all(colls)
    build_box.build_all(colls)
    root = group_into_root(colls)
    root_empty, assembly_empties = create_hierarchy(colls, root)

    bpy.context.view_layer.update()
    # report bounding boxes for the model objects
    import mathutils
    mn = mathutils.Vector((1e9, 1e9, 1e9))
    mx = mathutils.Vector((-1e9, -1e9, -1e9))
    for coll in colls.values():
        for obj in coll.objects:
            if obj.type != "MESH":
                continue
            for corner in obj.bound_box:
                p = obj.matrix_world @ mathutils.Vector(corner)
                mn.x, mn.y, mn.z = min(mn.x, p.x), min(mn.y, p.y), min(mn.z, p.z)
                mx.x, mx.y, mx.z = max(mx.x, p.x), max(mx.y, p.y), max(mx.z, p.z)
    print("MODEL_BBOX_MIN", tuple(round(v, 4) for v in mn))
    print("MODEL_BBOX_MAX", tuple(round(v, 4) for v in mx))
    print("MODEL_SIZE", tuple(round(mx[i] - mn[i], 4) for i in range(3)))
    total_tris = 0
    for coll in colls.values():
        for obj in coll.objects:
            if obj.type == "MESH":
                obj.data.calc_loop_triangles()
                total_tris += len(obj.data.loop_triangles)
    print("MODEL_OBJECTS", sum(len(c.objects) for c in colls.values()), "TRIANGLES", total_tris)

    if with_studio:
        import build_studio
        build_studio.build_studio(scene, root)
        build_studio.set_camp_state(True)

    # store a small in-file note for the next person opening the .blend
    note = bpy.data.texts.new("README_Shpitz_Wolf")
    note.write(
        "SHPITZ WOLF / PETSUN — 3D model\n"
        "Units: metres, Z-up. X: rear -> tow hitch; Y: left(+)/right(-); Z: up.\n"
        "Body module: 3100 x 2000 x 2140 mm; total length with coupling: 4340 mm; height: 2640 mm.\n"
        "Shape: body shell = the customer's clean side profile extruded across 2000 mm.\n"
        "  Flat vertical sides meet roof / floor / front / rear at 90 degrees, no fillets.\n"
        "  Only the roof and floor lines blend smoothly into the swept nose and rounded tail.\n"
        "  Side profile sampled from user_side_clean.png; max deviation <= 10 mm.\n"
        "  Front window is a wide horizontal unit (0.62 x 0.32 m) per the customer's photo.\n"
        "Collections: 01..08 = base trailer, ACC_AWNING/ACC_PLATE/ACC_DRAWBAR_BOX = removable accessories (rear bike rack removed).\n"
        "Camp configuration: accessories, entry step and stabilisers visible.\n"
        "For a clean travel/base view hide ACC_*, 07_ENTRY_STEP, 08_STABILISERS.\n"
        "Studio collection is for rendering only and is not part of the exported model.\n"
        "Windows are opaque dark-tinted (exterior-only model, no interior).\n"
        "License plate reads 7777 | 66 RUS (customer request; region block/flag kept from the reference plate); remove ACC_PLATE to omit it.\n"
        "GKA L500 'Лось' drawbar box: collection ACC_DRAWBAR_BOX, 80 meshes, mounted crosswise at x=3.390;\n"
        "  hides/shows in the web via the 'Кофр' button or B; excluded from Base. Run _work/tools/update_readme_note.py\n"
        "  on deliverables/Shpitz_Wolf.blend after the final save to embed the complete, current README note.\n"
    )

    try:
        bpy.ops.file.pack_all()
    except Exception as ex:
        print("pack_all warning:", ex)
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "wolf_wip.blend"))
    print("SAVED", str(WORK / "wolf_wip.blend"))


if __name__ == "__main__":
    main(with_studio=("--studio" in sys.argv))
