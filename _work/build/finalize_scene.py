"""Prepare and save the final packed .blend deliverable."""
from __future__ import annotations

import sys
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


def main():
    opt = parse()
    dest = Path(opt["out"])
    dest.parent.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.name = "Shpitz_Wolf_Camp"
    build_studio.set_camp_state(True)

    # remove unused font/curve datablocks (all lettering is already real mesh geometry)
    for f in list(bpy.data.fonts):
        if f.users == 0:
            try:
                bpy.data.fonts.remove(f)
            except Exception:
                pass
    for c in list(bpy.data.curves):
        if c.users == 0 and c.type != "FONT":
            try:
                bpy.data.curves.remove(c)
            except Exception:
                pass

    # pack all images and keep only used data
    try:
        bpy.ops.file.pack_all()
    except Exception as e:
        print("pack warning", e)
    for img in bpy.data.images:
        if img.source == "FILE" and img.size[0] > 0:
            try:
                if not img.packed_file:
                    img.pack()
            except Exception:
                pass

    # default state: camp configuration, hero camera, clean selection
    for m in list(scene.timeline_markers):
        # keep camera markers (useful in Blender); the first is the hero camera
        pass
    scene.frame_set(1)
    hero = bpy.data.objects.get("CAM_Hero_FrontRight_Camp")
    if hero:
        scene.camera = hero
    scene.render.filepath = "//renders/"
    scene.render.resolution_x = 2400
    scene.render.resolution_y = 1600
    for ob in bpy.context.view_layer.objects:
        ob.select_set(False)

    # metadata
    root = bpy.data.objects.get("Shpitz_Wolf")
    if root:
        root["default_configuration"] = "Camp (all accessories and entry step visible; stabiliser legs removed)"
        root["render_engine_recommended"] = "Cycles CPU (studio) or Eevee Next"

    note = bpy.data.texts.get("README_Shpitz_Wolf")
    if note is not None:
        note.use_fake_user = True

    # no .blend1 backup next to the deliverable when refreshing it in place
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest), compress=True)
    print("FINAL_BLEND_SAVED", str(dest), dest.stat().st_size)


if __name__ == "__main__":
    main()
