import bpy, bmesh
from mathutils import Vector
obj=bpy.data.objects["Body_Shell"]
bm=bmesh.new(); bm.from_mesh(obj.data)
print("verts",len(bm.verts),"faces",len(bm.faces),"edges",len(bm.edges))
from collections import Counter
c=Counter()
for e in bm.edges:
    c[(len(e.link_faces), e.is_manifold, e.is_boundary)] += 1
print(c)
# sample nonmanifold edges positions
nm=[e for e in bm.edges if not e.is_manifold]
print("nm count",len(nm))
for e in nm[:12]:
    print("edge", [tuple(round(x,3) for x in v.co) for v in e.verts], "faces", len(e.link_faces))
# loose geometry and zero area
print("zero faces", sum(1 for f in bm.faces if f.calc_area()<1e-10))
# normals near front cap boundary
xs=[v.co.x for v in bm.verts]
print("bbox", min(xs),max(xs))
# Front face polygons: area and normal z comp
ff=[f for f in bm.faces if f.calc_center_median().x>3.0]
print("front faces", len(ff), "avg normal", sum(f.normal.x for f in ff)/len(ff), "area",sum(f.calc_area() for f in ff))
import statistics
print("front x range", min(v.co.x for f in ff for v in f.verts), max(v.co.x for f in ff for v in f.verts))
# count duplicate faces
seen={}
for f in bm.faces:
    key=tuple(sorted(v.index for v in f.verts))
    seen[key]=seen.get(key,0)+1
print("dupface", sum(1 for v in seen.values() if v>1))
bm.free()
