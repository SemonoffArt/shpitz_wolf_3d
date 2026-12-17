import bpy
p = bpy.context.preferences.addons['cycles'].preferences
for typ in ['CUDA','OPTIX','HIP','ONEAPI']:
    try:
        p.compute_device_type = typ
        p.get_devices()
        print('TYPE', typ, [(d.name,d.type) for d in p.devices])
    except Exception as e:
        print('ERR', typ, e)
print('ENGINES', [e.block for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items])
