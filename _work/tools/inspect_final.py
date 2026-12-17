import bpy
from mathutils import Vector
print('OBJECTS', len(bpy.data.objects), 'MESHES', sum(1 for o in bpy.data.objects if o.type=='MESH'), 'EMPTIES', sum(1 for o in bpy.data.objects if o.type=='EMPTY'), 'TRIS', sum(len(o.data.loop_triangles) if o.type=='MESH' and (o.data.calc_loop_triangles() or True) else 0 for o in bpy.data.objects))
print('COLLECTIONS', [c.name for c in bpy.data.collections])
root = bpy.data.objects.get('Shpitz_Wolf')
print('ROOT_CHILDREN', [(o.name, o.type) for o in root.children] if root else None)
for c in bpy.data.collections:
    print('  coll', c.name, len(c.objects), [o.name for o in c.objects][:4])
print('MATERIALS', sorted(m.name for m in bpy.data.materials if m.users>0))
print('IMAGES', [(i.name, tuple(i.size), bool(i.packed_file)) for i in bpy.data.images if i.type=='IMAGE'])
for n in ('Body_Shell','Window_Front_Frame','Window_Front_Glass','EntryDoor_Leaf','Hatch_Right_Leaf','RoofHatch_SmokedLid','Awning_Fabric','BikeRack_OuterUpright_R_1','Plate_PrintedFace','Step_Frame','Stabilizer_R_Leg'):
    o=bpy.data.objects.get(n)
    print('OBJ', n, 'FOUND' if o else 'MISSING')
# bounds of non-studio mesh objects
mn=Vector((1e9,)*3); mx=Vector((-1e9,)*3)
for o in bpy.data.objects:
    if o.type!='MESH' or o.name.startswith('STUDIO'): continue
    for c in o.bound_box:
        p=o.matrix_world @ Vector(c)
        for i in range(3):
            mn[i]=min(mn[i],p[i]); mx[i]=max(mx[i],p[i])
print('MODEL_BBOX', tuple(round(v,4) for v in mn), tuple(round(v,4) for v in mx), 'SIZE', tuple(round(mx[i]-mn[i],4) for i in range(3)))
# names in key groups
for pref in ('Window_','Hatch_','EntryDoor_','RoofHatch_','Awning_UseRoof_Logo','Body_CornerTrim','Body_BeltSeam','BikeRack_') :
    names=sorted({o.name.split('_')[0]+'_'+o.name.split('_')[1] for o in bpy.data.objects if o.name.startswith(pref.split('_')[0]) and o.type=='MESH'})
    print('PREFIX', pref, len([o for o in bpy.data.objects if o.name.startswith(pref.split('_')[0]) and o.type=='MESH']))
# key object list by patterns
for pat in ('Window_', 'Hatch_', 'EntryDoor_', 'RoofHatch_', 'Stabilizer', 'Steady'):
    print('NAMES', pat, sorted(o.name for o in bpy.data.objects if o.name.startswith(pat))[:16])
