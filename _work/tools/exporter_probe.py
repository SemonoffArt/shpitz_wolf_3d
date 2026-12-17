import bpy
print("GLTF_KEYS", sorted(bpy.ops.export_scene.gltf.get_rna_type().properties.keys()))
print("FBX_KEYS", sorted(bpy.ops.export_scene.fbx.get_rna_type().properties.keys()))
