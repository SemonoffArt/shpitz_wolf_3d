"""Blend QA for the 2027 licence plate (run in Blender on WOLF and GROSS, never saves).
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/plate_blend_qa.py
"""
import bpy, hashlib, json
from pathlib import Path

ROOT = Path(r"D:\7Art\shptz")
NEWTEX = ROOT / "_work" / "textures" / "plate_2027_66.png"
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
ROOT_NAME = "Shpitz_Gross" if MODEL == "gross" else "Shpitz_Wolf"
REPORT = ROOT / "_work" / "test_shape" / f"plate_blend_report_{MODEL}.json"
checks = []
def chk(name, cond, detail=None):
    checks.append({"name": name, "ok": bool(cond), "detail": detail})
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " " + json.dumps(detail, ensure_ascii=False, default=str)[:900]))

new_sha = hashlib.sha256(NEWTEX.read_bytes()).hexdigest().upper()
imgs = {im.name: im for im in bpy.data.images}
img = imgs.get("plate_2027_66.png")
old_img = [n for n in imgs if "7777" in n]
packed_sha = None
if img and img.packed_file:
    packed_sha = hashlib.sha256(bytes(img.packed_file.data)).hexdigest().upper()
chk("blend_has_packed_plate_2027_66_only", img is not None and img.packed_file is not None and packed_sha == new_sha and not old_img,
    {"images": sorted(imgs), "size": list(img.size) if img else None, "packed": bool(img and img.packed_file), "packed_sha": packed_sha, "new_sha": new_sha, "old_images": old_img})
chk("blend_old_7777_image_material_group_datablocks_absent",
    not any("7777" in x.name for coll in (bpy.data.images, bpy.data.materials, bpy.data.objects, bpy.data.collections) for x in coll),
    {"materials": [m.name for m in bpy.data.materials if "Plate" in m.name], "empties": [o.name for o in bpy.data.objects if o.name.startswith("ACC_PLATE")]})
mat = bpy.data.materials.get("LicensePlate_2027_66")
tnodes = [n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE"] if mat and mat.use_nodes else []
bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if mat else None
linked = False
if bsdf:
    linked = any(l.from_node in tnodes and l.to_node == bsdf and l.to_socket.name == "Base Color" for l in mat.node_tree.links)
chk("license_material_uses_new_texture_as_base_color",
    mat is not None and len(tnodes) == 1 and tnodes[0].image == img and linked,
    {"material": mat.name if mat else None, "tex_image": tnodes[0].image.name if tnodes else None, "linked_to_base_color": linked})
empty = bpy.data.objects.get("ACC_PLATE_2027_66")
plate_objs = list(bpy.data.collections.get("ACC_PLATE").objects) if bpy.data.collections.get("ACC_PLATE") else []
face = bpy.data.objects.get("Plate_PrintedFace")
face_mats = [sl.material.name if sl.material else None for sl in face.material_slots] if face else []
chk("plate_group_and_printed_face_intact",
    empty is not None and empty.type == "EMPTY" and empty.parent and empty.parent.name == ROOT_NAME and empty.get("collection") == "ACC_PLATE"
    and len(empty.children) == 7 and len(plate_objs) == 7 and face is not None and face.parent == empty and mat.name in face_mats and len(face.data.uv_layers) >= 1,
    {"empty": empty.name if empty else None, "parent": empty.parent.name if empty and empty.parent else None, "children": len(empty.children) if empty else None, "collection_objects": len(plate_objs), "face_materials": face_mats, "face_verts": len(face.data.vertices) if face else None, "uv_layers": len(face.data.uv_layers) if face else None})
note = bpy.data.texts.get(f"README_{ROOT_NAME}")
text = note.as_string() if note else ""
old_ids = [s for s in ("plate_7777_66", "LicensePlate_7777_66", "ACC_PLATE_7777_66") if s in text]
new_ids = [s for s in ("2027 | 66 RUS", "plate_2027_66", "LicensePlate_2027_66", "ACC_PLATE_2027_66") if s in text]
required = ["2027 | 66 RUS", "plate_2027_66", "LicensePlate_2027_66", "ACC_PLATE_2027_66"] if MODEL == "wolf" else ["2027 | 66 RUS"]
chk("embedded_readme_describes_2027_plate_and_old_identifiers_absent",
    note is not None and all(s in text for s in required) and not old_ids and "7777 | 66 RUS" not in text,
    {"required": required, "new_ids": new_ids, "old_ids": old_ids, "note_chars": len(text)})
report = {"model": MODEL, "blend": Path(bpy.data.filepath).name, "passed": sum(c["ok"] for c in checks), "failed": sum(not c["ok"] for c in checks), "total": len(checks), "checks": checks}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"PLATE_BLEND_QA {MODEL} {report['passed']}/{report['total']} passed; errors={report['failed']}")
raise SystemExit(0 if report["failed"] == 0 else 1)
