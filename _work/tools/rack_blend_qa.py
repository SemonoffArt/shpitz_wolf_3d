"""Blender-side QA for the final deliverable .blend files: no bike rack objects,
collections or meshes remain; counts, metadata and embedded notes are updated.
Run: blender -b --factory-startup -P _work/tools/rack_blend_qa.py
"""
import bpy, os, re, sys, json
from mathutils import Vector
ROOT = r"D:\7Art\shptz"
OUT = os.path.join(ROOT, "_work", "test_shape", "rack_blend_report.json")
res = []
def chk(name, cond, detail=None):
    res.append({"name": name, "ok": bool(cond), "detail": detail})
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " " + json.dumps(detail, ensure_ascii=False)[:900]))
for fn, rootname, exp in [
    ("Shpitz_Wolf.blend", "Shpitz_Wolf", dict(camp_objs=518, camp_meshes=507, camp_tris=242664, base_objs=390, base_meshes=383, base_tris=180952, note="README_Shpitz_Wolf", note_min=53400, old=636)),
    ("Shpitz_Gross.blend", "Shpitz_Gross", dict(camp_objs=499, camp_meshes=488, camp_tris=251180, base_objs=371, base_meshes=364, base_tris=189468, note="README_Shpitz_Gross", note_min=5500, old=617)),
]:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "deliverables", fn))
    name = fn.replace(".blend", "")
    bad_objs = [o.name for o in bpy.data.objects if re.search(r"BikeRack|ACC_BIKE_RACK|CamperSnowRack", o.name)]
    bad_meshes = [m.name for m in bpy.data.meshes if re.search(r"BikeRack|ACC_BIKE_RACK|CamperSnowRack", m.name)]
    bad_colls = [c.name for c in bpy.data.collections if re.search(r"BIKE_RACK|BikeRack|CamperSnowRack", c.name)]
    chk(f"{name}_blend_has_no_rack_objects_meshes_or_collections", not bad_objs and not bad_meshes and not bad_colls, {"objects": bad_objs[:5], "meshes": bad_meshes[:5], "collections": bad_colls})
    root = bpy.data.objects.get(rootname)
    chk(f"{name}_root_has_10_assembly_empties_no_rack", root is not None and len(root.children) == 10 and not any(re.search(r"RACK|rack", o.name) for o in root.children), {"children": [o.name for o in root.children]})
    # camp = all non-studio objects
    skip = set()
    for c in bpy.data.collections:
        if c.name.startswith("STUDIO"):
            for o in c.objects: skip.add(o.name)
    camp = [o for o in bpy.data.objects if o.name not in skip and o.type in {"MESH", "EMPTY"} and not o.name.startswith(("STUDIO_", "CAM_", "LIGHT_", "Studio_"))]
    tris = 0
    for o in camp:
        if o.type == "MESH":
            o.data.calc_loop_triangles(); tris += len(o.data.loop_triangles)
    chk(f"{name}_camp_counts_objects_meshes_tris", len(camp) == exp["camp_objs"] and sum(1 for o in camp if o.type == "MESH") == exp["camp_meshes"] and tris == exp["camp_tris"], {"objects": len(camp), "meshes": sum(1 for o in camp if o.type == "MESH"), "tris": tris, "expected": exp})
    # base selection: 01..06 collections
    keep = {"01_BODY", "02_GLAZING", "03_ENTRY_AND_HATCHES", "04_CHASSIS", "05_WHEELS", "06_LIGHTS_AND_TRIM"}
    names = set()
    for cn in keep:
        c = bpy.data.collections.get(cn)
        if c:
            for o in c.objects: names.add(o.name)
    bm = [o for o in camp if o.name in names]
    bt = 0
    for o in bm:
        if o.type == "MESH":
            o.data.calc_loop_triangles(); bt += len(o.data.loop_triangles)
    chk(f"{name}_base_counts_meshes_tris", sum(1 for o in bm if o.type == "MESH") == exp["base_meshes"] and bt == exp["base_tris"], {"collection_objects": len(bm), "meshes": sum(1 for o in bm if o.type == "MESH"), "tris": bt, "expected": exp})
    # overall length without rack: rear tail lamp x=-0.0902 .. coupling nose 4.339 = 4429.2 mm
    mn = 1e9; mx = -1e9
    for o in camp:
        if o.type != "MESH": continue
        for cr in o.bound_box:
            p = o.matrix_world @ Vector(cr); mn = min(mn, p.x); mx = max(mx, p.x)
    chk(f"{name}_overall_length_without_rack_4429mm", abs((mx - mn) * 1000 - 4429.2) < 0.6, {"min_x": round(mn, 4), "max_x": round(mx, 4), "length_mm": round((mx - mn) * 1000, 1)})
    cfg = (root.get("configuration") or "") + " " + (root.get("variant") or "")
    chk(f"{name}_root_metadata_marks_rack_removed", "rack removed" in cfg.lower(), {"configuration": root.get("configuration"), "variant": root.get("variant")})
    note = bpy.data.texts.get(exp["note"])
    txt = note.as_string() if note else ""
    chk(f"{name}_embedded_note_updated_rack_removed", note is not None and len(txt) >= exp["note_min"] and "removed" in txt.lower() and ("Bike rack" in txt or "REAR BIKE RACK REMOVED" in txt or "rack is REMOVED" in txt or "rack removed" in txt.lower() or "rack is removed" in txt.lower()) and "\\n" not in txt and "605 objects" not in txt if name == "Shpitz_Gross" else (note is not None and len(txt) >= exp["note_min"] and "Bike rack" in txt or "BIKE RACK REMOVED" in txt), {"chars": len(txt), "newlines": txt.count("\n"), "literal_backslash_n": txt.count("\\n")})
    if name == "Shpitz_Gross":
        chk("Shpitz_Gross_note_has_5587_chars_with_real_newlines", len(txt) == 5587 and txt.count("\n") == 53 and txt.count("\\n") == 0 and "5587" not in txt and "25" in txt and "24" in txt, {"chars": len(txt), "newlines": txt.count("\n")})
    else:
        chk("Shpitz_Wolf_note_has_updated_counts_and_24_clumps", "Camp 518" in txt and "242,664" in txt and "24 low-poly snow blobs" in txt and "19 blobs" in txt and "27 low-poly" not in txt and "4429 mm" in txt and "BikeRack_*" in txt and "19 blobs" in txt, {"chars": len(txt), "newlines": txt.count("\n")})
passed = sum(1 for r in res if r["ok"]); failed = len(res) - passed
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump({"passed": passed, "failed": failed, "checks": res}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"RACK_BLEND_QA {passed}/{len(res)} passed; errors={failed}")
if failed: sys.exit(1)
