import bpy
scene=bpy.context.scene
def stats(camp=True):
    skip=set()
    for c in bpy.data.collections:
        if c.name.startswith("STUDIO"):
            for o in c.objects: skip.add(o.name)
    objs=[o for o in scene.objects if o.name not in skip and o.type in {"MESH","EMPTY"} and not o.name.startswith(("STUDIO_","CAM_","LIGHT_","Studio_"))]
    if not camp:
        # base excludes collections like export_model
        excluded={"07_ENTRY_STEP","ACC_AWNING_UseRoof","ACC_BIKE_RACK","ACC_PLATE","ACC_DRAWBAR_BOX"}
        exobjs=set()
        for cn in excluded:
            c=bpy.data.collections.get(cn)
            if c:
                for o in c.objects: exobjs.add(o.name)
        # group empties for excluded collections
        for o in list(objs):
            if o.type=="EMPTY" and o.get("collection") in excluded: exobjs.add(o.name)
        objs=[o for o in objs if o.name not in exobjs]
    meshes=[o for o in objs if o.type=="MESH"]
    tris=0
    for o in meshes:
        o.data.calc_loop_triangles(); tris+=len(o.data.loop_triangles)
    box=[o for o in meshes if o.name.startswith("GKA_Box")]
    btris=0
    for o in box:
        o.data.calc_loop_triangles(); btris+=len(o.data.loop_triangles)
    return len(objs),len(meshes),len(objs)-len(meshes),tris,len(box),btris
print("CAMP_STATS", stats(True))
print("BASE_STATS", stats(False))
for cn in ("ACC_DRAWBAR_BOX","ACC_DRAWBAR_BOX_GKA_L500"):
    print(cn, bpy.data.collections.get(cn) is not None)
