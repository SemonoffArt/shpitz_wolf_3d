import bpy, bmesh
from mathutils import Vector
o = bpy.data.objects.get('Body_Shell')
me = o.data
print('BODY verts', len(me.vertices), 'polys', len(me.polygons))
top = [p for p in me.polygons if p.center.z > 2.465]
print('TOP polys', len(top))
up = sum(1 for p in top if p.normal.z > 0)
dn = sum(1 for p in top if p.normal.z <= 0)
print('TOP up/down', up, dn)
for p in sorted(top, key=lambda p: -p.area)[:12]:
    print('  poly', p.index, 'n', tuple(round(v,3) for v in p.normal), 'c', tuple(round(v,3) for v in p.center), 'area', round(p.area,4), 'verts', [tuple(round(c,3) for c in me.vertices[i].co) for i in p.vertices])
# cap by z
high = [p for p in me.polygons if p.center.z > 2.45]
print('HIGH polys', len(high))
# material on top
print('top slots', set(p.material_index for p in top))
# show roof hatch base bounds
for name in ('RoofHatch_Base', 'RoofHatch_Gasket'):
    ob = bpy.data.objects.get(name)
    if ob:
        ws = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
        print(name, 'z', min(v.z for v in ws), max(v.z for v in ws), 'x', min(v.x for v in ws), max(v.x for v in ws), 'y', min(v.y for v in ws), max(v.y for v in ws))
