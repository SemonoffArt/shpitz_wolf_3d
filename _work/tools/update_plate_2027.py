"""Replace the embedded rear licence plate texture 7777 -> 2027 in a delivered blend.

Run on each deliverable (never run on both at once):
  blender -b deliverables/Shpitz_Wolf.blend  -P _work/tools/update_plate_2027.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/update_plate_2027.py

Only the packed plate image, its material/group names and the root README text are
touched (README is refreshed afterwards by update_readme_note*.py).  Geometry,
collections and triangle counts are unchanged.  Old texture files stay on disk as
history; only the unused packed image datablock inside the blend is replaced.
"""
import bpy
import os
from pathlib import Path

ROOT = Path(r"D:\7Art\shptz")
NEW_TEX = ROOT / "_work" / "textures" / "plate_2027_66.png"
OLD_IMG_NAME = "plate_7777_66.png"
NEW_IMG_NAME = "plate_2027_66.png"
OLD_MAT = "LicensePlate_7777_66"
NEW_MAT = "LicensePlate_2027_66"
OLD_EMPTY = "ACC_PLATE_7777_66"
NEW_EMPTY = "ACC_PLATE_2027_66"

assert NEW_TEX.is_file(), NEW_TEX
blend = Path(bpy.data.filepath)
print("UPDATE_PLATE", blend.name, "bytes_before", blend.stat().st_size)

old_img = bpy.data.images.get(OLD_IMG_NAME)
old_mat = bpy.data.materials.get(OLD_MAT)
old_empty = bpy.data.objects.get(OLD_EMPTY)
print("  before:", old_img is not None, old_mat is not None, old_empty is not None)

# 1) new packed texture, replacing every user of the old image datablock
new_img = bpy.data.images.load(str(NEW_TEX), check_existing=False)
new_img.name = NEW_IMG_NAME
if old_img is not None:
    try:
        new_img.colorspace_settings.name = old_img.colorspace_settings.name
    except Exception as exc:
        print("  colorspace warning", exc)
new_img.filepath = "//..\\_work\\textures\\plate_2027_66.png"
new_img.pack()
if old_img is not None:
    old_img.user_remap(new_img)
    if old_img.users == 0:
        bpy.data.images.remove(old_img)
        print("  removed old packed image datablock")
    else:
        print("  WARN old image still used by", old_img.users)

# 2) material + texture node
if old_mat is not None:
    old_mat.name = NEW_MAT
mat = bpy.data.materials.get(NEW_MAT)
assert mat is not None, "plate material missing"
tex_nodes = [n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE"]
assert len(tex_nodes) == 1, [n.name for n in tex_nodes]
tex_nodes[0].image = new_img
print("  material", mat.name, "image", new_img.name, "packed", bool(new_img.packed_file), "size", tuple(new_img.size))

# 3) accessory empty (children keep pointing at it)
if old_empty is not None:
    old_empty.name = NEW_EMPTY
empty = bpy.data.objects.get(NEW_EMPTY)
assert empty is not None and empty.get("collection") == "ACC_PLATE"
print("  empty", empty.name, "children", len(empty.children), "collection prop", empty.get("collection"))

# 4) ensure all images packed; save without .blend1 backup
bpy.ops.file.pack_all()
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
print("  saved", blend.name, "bytes_after", blend.stat().st_size)
