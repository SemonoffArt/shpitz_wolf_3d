import bpy
for c in bpy.data.collections:
    if c.name.startswith("STUDIO") or c.name in ("STUDIO","SHPITZ_WOLF"): continue
    meshes=[o for o in c.objects if o.type=="MESH"]
    if c.name=="01_BODY" or c.name=="ACC_DRAWBAR_BOX" or meshes:
        print("COLL", c.name, len(c.objects), "meshes", len(meshes))
root=bpy.data.collections.get("SHPITZ_WOLF")
print("ROOT_COLL_OBJS", len(root.objects) if root else None, [o.name for o in root.objects][:20])
print("GROUPS", [o.name for o in bpy.data.objects if o.type=="EMPTY"])
