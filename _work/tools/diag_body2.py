import bpy, bmesh
from mathutils import Vector
obj=bpy.data.objects["Body_Shell"]
bm=bmesh.new(); bm.from_mesh(obj.data)
nm=[e for e in bm.edges if not e.is_manifold]
for e in nm[:3]:
    print("EDGE", [tuple(round(x,3) for x in v.co) for v in e.verts])
    for f in e.link_faces:
        c=f.calc_center_median(); print("  face",f.index,"center",tuple(round(x,3) for x in c),"normal",tuple(round(x,2) for x in f.normal),"area",round(f.calc_area(),5),"verts",len(f.verts))
print("boundary count", sum(1 for e in bm.edges if e.is_boundary))
for v in bm.verts:
    if abs(v.co.x)<0.001: pass
# count x values histogram near 0-0.1
import collections
h=collections.Counter(round(v.co.x,3) for v in bm.verts if v.co.x<0.1)
print(h.most_common(15))
# presence of x near 0 at top
print("x0 verts", sum(1 for v in bm.verts if v.co.x<0.001))
# Is boolean perhaps returning partial? 
bm.free()
