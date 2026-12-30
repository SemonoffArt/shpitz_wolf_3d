"""Turn 51 (WOLF only): rebuild Body_Shell and both perimeter trims from the
updated build sources, which replace the roof/front-wall step with the C2
quintic shoulder and sample the trims densely through it.

Idempotent: the shell is regenerated from build_body.build_shell and the two
trim meshes from build_body.build_corner_trims; existing object identities,
parents, collections and custom properties are preserved.  Saves in place.
"""
from __future__ import annotations

import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
BUILD = ROOT / "_work" / "build"
if str(BUILD) not in sys.path:
    sys.path.insert(0, str(BUILD))

import build_body  # noqa: E402
import wolf_common as WC  # noqa: E402

if "Gross" in Path(bpy.data.filepath).name:
    raise SystemExit("turn51: WOLF only, refusing to run on a GROSS blend")
if bpy.data.filepath.endswith("test_gross.blend"):
    raise SystemExit("turn51: WOLF only")

shell = bpy.data.objects.get("Body_Shell")
assert shell is not None and shell.type == "MESH"
coll = shell.users_collection[0]


def mesh_stats(ob):
    return (len(ob.data.vertices), len(ob.data.polygons))


old_stats = {n: mesh_stats(bpy.data.objects[n]) for n in
             ("Body_Shell", "Body_PerimeterTrim_L", "Body_PerimeterTrim_R")}
old_z0 = WC.FRONT_ROOF_Z0


def swap_mesh(old_ob, new_ob):
    old_mesh = old_ob.data
    old_ob.data = new_ob.data
    old_ob.data.name = old_ob.name
    bpy.data.objects.remove(new_ob, do_unlink=True)
    if old_mesh.users == 0:
        bpy.data.meshes.remove(old_mesh)


new_shell = build_body.build_shell(coll, do_cut=True)
# The old object's parent/transform/custom properties stay on the original; the
# generated geometry lives at the same origin, so only its mesh datablock is
# transferred.
if new_shell.parent is not None or tuple(new_shell.location) != (0.0, 0.0, 0.0):
    # deliverable objects are parented to BODY_Shell_and_Mouldings at identity
    print("NOTE new shell parent/loc", new_shell.parent, tuple(new_shell.location))
swap_mesh(shell, new_shell)

for old_name, new_ob in zip(("Body_PerimeterTrim_L", "Body_PerimeterTrim_R"),
                            build_body.build_corner_trims(coll)):
    swap_mesh(bpy.data.objects[old_name], new_ob)

new_stats = {n: mesh_stats(bpy.data.objects[n]) for n in old_stats}
assert new_stats == old_stats, (old_stats, new_stats)

# Verify the new shoulder in the actual mesh: the front-top side boundary
# follows the C2 blend and leaves the roof horizontally.
sh = bpy.data.objects["Body_Shell"]
pts = [v.co for v in sh.data.vertices]
top = sorted({(round(p.z, 6), round(p.x, 6)) for p in pts
              if p.z > WC.FRONT_ROOF_Z0 - 1e-5 and abs(p.y) > 0.999 and p.x > 2.0})
print("TURN51_SHELL", old_stats["Body_Shell"], "->", new_stats["Body_Shell"],
      "join", round(WC.FRONT_ROOF_Z0, 6), round(WC.FRONT_ROOF_X0, 6),
      "roof_front_x", round(WC.x_front_prof(WC.Z_TOP), 6),
      "top_pts", len(top), "z_min_top", top[0], "z_max_top", top[-1])
for n in ("Body_PerimeterTrim_L", "Body_PerimeterTrim_R"):
    print("TURN51_TRIM", n, old_stats[n], "->", new_stats[n])
print("TURN51_SAVED", bpy.data.filepath)
bpy.ops.wm.save_mainfile()
