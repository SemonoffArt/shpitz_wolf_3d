import bpy
from mathutils import Vector
rows=[]
for o in bpy.data.objects:
    if o.type!="MESH": continue
    bb=[o.matrix_world@Vector(c) for c in o.bound_box]
    zmin=min(p.z for p in bb); zmax=max(p.z for p in bb)
    if zmin < -0.005:
        rows.append((round(zmin,3), round(zmax,3), o.name))
for r in sorted(rows)[:30]: print("LOWZ", r)
# model bbox excluding accessories and step? body only
for cname in ["01_BODY","02_GLAZING","03_ENTRY_AND_HATCHES","04_CHASSIS","05_WHEELS","06_LIGHTS_AND_TRIM","07_ENTRY_STEP","08_STABILISERS","ACC_AWNING_UseRoof","ACC_BIKE_RACK","ACC_PLATE"]:
    c=bpy.data.collections.get(cname)
    if not c: continue
    mn=Vector((1e9,)*3); mx=Vector((-1e9,)*3)
    for o in c.objects:
        if o.type!="MESH": continue
        for k in o.bound_box:
            p=o.matrix_world@Vector(k)
            for i in range(3): mn[i]=min(mn[i],p[i]); mx[i]=max(mx[i],p[i])
    print("COLL", cname, "min", tuple(round(v,3) for v in mn), "max", tuple(round(v,3) for v in mx))
