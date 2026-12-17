import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_body
from wolf_common import WORK, build_materials, get_collection

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
build_materials()
colls = {
    "body": get_collection("01_BODY"),
    "glazing": get_collection("02_GLAZING"),
    "entry": get_collection("03_ENTRY_AND_HATCHES"),
    "trim": get_collection("06_LIGHTS_AND_TRIM"),
}
build_body.build_all(colls)
bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "test_body.blend"))
print("SAVED", WORK / "test_body.blend")
print("OBJECTS", len(bpy.data.objects))
bm_issues = []
for obj in bpy.data.objects:
    if obj.type == "MESH":
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        nonman = sum(1 for e in bm.edges if not e.is_manifold)
        if nonman:
            bm_issues.append((obj.name, nonman, len(bm.faces)))
        bm.free()
print("NONMANIFOLD", bm_issues[:20], "COUNT", len(bm_issues))
