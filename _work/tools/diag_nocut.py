import sys
sys.path.insert(0, r"D:\7Art\shptz\_work\build")
import bpy, bmesh
from wolf_common import build_materials, get_collection, WORK
import build_body
bpy.ops.wm.read_factory_settings(use_empty=True)
build_materials()
coll=get_collection("01_BODY")
obj=build_body.build_shell(coll, do_cut=False)
bm=bmesh.new(); bm.from_mesh(obj.data)
from collections import Counter
print("COUNTS",len(bm.verts),len(bm.faces),len(bm.edges))
print("EDGES",Counter((len(e.link_faces),e.is_manifold,e.is_boundary) for e in bm.edges))
print("ZERO",sum(1 for f in bm.faces if f.calc_area()<1e-10))
bm.free()
bpy.ops.wm.save_as_mainfile(filepath=str(WORK/"test_body_nocut.blend"))
