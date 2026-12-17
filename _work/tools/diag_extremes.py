import bpy
from mathutils import Vector
base_excl={"07_ENTRY_STEP","08_STABILISERS","ACC_AWNING_UseRoof","ACC_BIKE_RACK","ACC_PLATE"}
rows=[]
for cname in ["01_BODY","02_GLAZING","03_ENTRY_AND_HATCHES","04_CHASSIS","05_WHEELS","06_LIGHTS_AND_TRIM"]:
    c=bpy.data.collections.get(cname)
    for o in c.objects:
        if o.type!="MESH": continue
        bb=[o.matrix_world@Vector(k) for k in o.bound_box]
        xs=[p.x for p in bb]; ys=[p.y for p in bb]; zs=[p.z for p in bb]
        rows.append((min(xs),max(xs),min(ys),max(ys),min(zs),max(zs),o.name))
print("MINX", sorted(rows)[:8])
print("MAXX", sorted(rows,key=lambda r:-r[1])[:5])
print("MINY", sorted(rows,key=lambda r:r[2])[:10])
print("MAXY", sorted(rows,key=lambda r:-r[3])[:10])
print("MINZ", sorted(rows,key=lambda r:r[4])[:5])
print("MAXZ", sorted(rows,key=lambda r:-r[5])[:8])
