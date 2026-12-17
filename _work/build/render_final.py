"""Render named studio views from the final / WIP scene.

Usage:
  blender -b FILE.blend -P render_final.py -- --out DIR --views "Hero_FrontRight_Camp,Side_Right" --state camp --samples 96 --res 1200x800 --tag _test
"""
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
            k = args[i][2:]
            v = args[i + 1] if i + 1 < len(args) else "1"
            out[k] = v
            i += 2
        else:
            i += 1
    return out


def main():
    opt = parse()
    out_dir = Path(opt.get("out", r"D:\7Art\shptz\_work\preview_final"))
    out_dir.mkdir(parents=True, exist_ok=True)
    views = [v for v in opt.get("views", "Hero_FrontRight_Camp").split(",") if v]
    state = opt.get("state", "camp")
    samples = int(opt.get("samples", "96"))
    engine = opt.get("engine", "CYCLES")
    res = opt.get("res")
    res_wh = tuple(int(x) for x in res.lower().split("x")) if res else None
    tag = opt.get("tag", "")
    exposure = opt.get("exposure")
    scene = bpy.context.scene
    # camera-bound timeline markers override scene.camera at the current frame; clear them for stills
    for m in list(scene.timeline_markers):
        scene.timeline_markers.remove(m)
    build_studio.set_camp_state(state == "camp")
    if exposure is not None:
        scene.view_settings.exposure = float(exposure)
    build_studio.setup_render(scene, samples=samples, res=res_wh, engine=engine)
    if opt.get("device", "cpu").lower() == "cpu":
        scene.cycles.device = "CPU"
    else:
        scene.cycles.device = "GPU"
    if opt.get("threads"):
        try:
            scene.render.threads_mode = "FIXED"
            scene.render.threads = int(opt["threads"])
        except Exception as e:
            print("threads setting warning", e)
    for v in views:
        cfg = build_studio.VIEWS.get(v)
        if cfg is None:
            print("UNKNOWN VIEW", v)
            continue
        cam = bpy.data.objects.get("CAM_" + v)
        if cam is None:
            print("MISSING CAMERA", v)
            continue
        scene.camera = cam
        if res_wh is not None:
            scene.render.resolution_x, scene.render.resolution_y = res_wh
        else:
            scene.render.resolution_x, scene.render.resolution_y = cfg.get("res", (2400, 1600))
        scene.render.resolution_percentage = 100
        prefix = "Base_" if state == "base" and not v.startswith("Base_") else ""
        fname = f"{prefix}{v}{tag}.png"
        scene.render.filepath = str(out_dir / fname)
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED {fname} in {time.time() - t0:.1f}s -> {scene.render.filepath}")


if __name__ == "__main__":
    main()
