import bpy, mathutils
objs=[o for o in bpy.data.objects if o.type=="MESH" and o.name.startswith("GKA_Box")]
mn=mathutils.Vector((1e9,1e9,1e9)); mx=mathutils.Vector((-1e9,-1e9,-1e9))
for o in objs:
    for c in o.bound_box:
        p=o.matrix_world @ mathutils.Vector(c)
        for i in range(3):
            mn[i]=min(mn[i],p[i]); mx[i]=max(mx[i],p[i])
print("BOX_MESHES", len(objs))
print("BOX_BBOX", [round(v,4) for v in mn], [round(v,4) for v in mx], "SIZE", [round(mx[i]-mn[i],4) for i in range(3)])
for o in sorted(objs, key=lambda o:o.name):
    if any(k in o.name for k in ("Tub","LidShell","Badge_Text","Beam","LidPlateau","Handle_L_Grip","Latch_R1_Lever","Reflector_R_Lens")):
        print(o.name, tuple(round(v,4) for v in o.dimensions), [round(v,4) for v in o.location], len(o.data.polygons))
print("COLLS", [c.name for c in bpy.data.collections])
