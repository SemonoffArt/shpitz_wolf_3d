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
    ("Shpitz_Wolf.blend", "Shpitz_Wolf", dict(camp_objs=569, camp_meshes=558, camp_tris=270144, base_objs=450, base_meshes=434, base_tris=208432, note="README_Shpitz_Wolf", note_min=73773, old=636)),
    ("Shpitz_Gross.blend", "Shpitz_Gross", dict(camp_objs=545, camp_meshes=534, camp_tris=281088, base_objs=426, base_meshes=410, base_tris=219376, note="README_Shpitz_Gross", note_min=19045, old=617)),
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
    # Turn-40: notes carry real newlines and both the historical rack-removal notes
    # and the current turn-39/turn-40 addenda with the new fitting/reflector counts.
    chk(f"{name}_embedded_note_current_with_real_newlines",
        note is not None and len(txt) >= exp["note_min"] and txt.count("\\n") == 0 and txt.count("\n") > 80
        and "removed" in txt.lower() and "LATEST EDITS (turn 40)" in txt and "FoldingTable_" in txt
        and "ReflectorTriangle_Left/Right" in txt and "RightTrim_White" in txt
        and "LATEST EDITS (turn 41)" in txt and "EntryDoorFrame_White" in txt and "3.10" in txt
        and "LATEST EDITS (turn 42)" in txt and "y -0.400 -> -0.620" in txt and "60 mm" in txt
        and "LATEST EDITS (turn 43)" in txt and "FrontMarker_{R,L}" in txt and "Reflector_White" in txt
        and "LATEST EDITS (turn 44)" in txt and "Lamp_ClearPlastic" in txt and "Reflector_ClearPlastic" in txt
        and "Reflector_Backing" in txt and "268,012" in txt and "276,528" in txt
        and "y -0.620 -> -0.600" in txt and "80 mm" in txt and "alphaMode BLEND" in txt
        and "LATEST EDITS (turn 45)" in txt and "530 mm" in txt
        and "z=1.185" in txt and "x=2.451" in txt
        and (("z=1.740" in txt and "x=2.675" in txt) if name == "Shpitz_Wolf"
             else ("z 1.665 -> 1.740" in txt and "no right hatch" in txt))
        and "LATEST EDITS (turn 46)" in txt and "x=2.675" in txt
        and (("Hatch_RightUtility_Vent_" in txt and "0.0308" in txt and "270,900" in txt)
             if name == "Shpitz_Wolf" else ("0.028" in txt and "no right hatch" in txt))
        and "LATEST EDITS (turn 47)" in txt and "Manrope.ttf" in txt and "x=0.760" in txt
        and (("569 objects" in txt and "270,144" in txt and "456 x 476" in txt)
             if name == "Shpitz_Wolf" else ("545 objects" in txt and "281,088" in txt and "R fixed" in txt))
        and "LATEST EDITS (turn 48)" in txt and "0.760 -> 2.360" in txt and "Amber_L2" in txt and "?v=53" in txt
        and "LATEST EDITS (turn 49)" in txt and "0.600 -> 0.520" in txt and "?v=54" in txt
        and "LATEST EDITS (turn 50)" in txt and "CamperGarlandHalo" in txt and "100 mm" in txt and "?v=55" in txt
        and (("LATEST EDITS (turn 51)" in txt and "C2 quintic" in txt and "?v=56" in txt and "87.2 mm" in txt)
             if name == "Shpitz_Wolf" else ("LATEST EDITS (turn 51)" not in txt))
        and (("560" in txt and "259,128" in txt) if name == "Shpitz_Wolf" else ("541" in txt and "267,644" in txt)),
        {"chars": len(txt), "newlines": txt.count("\n"), "literal_backslash_n": txt.count("\\n")})
passed = sum(1 for r in res if r["ok"]); failed = len(res) - passed
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump({"passed": passed, "failed": failed, "checks": res}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"RACK_BLEND_QA {passed}/{len(res)} passed; errors={failed}")
if failed: sys.exit(1)
