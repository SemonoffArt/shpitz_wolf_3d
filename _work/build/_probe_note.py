import bpy
n=bpy.data.texts.get("README_Shpitz_Wolf")
print("NOTE_LEN", len(n.as_string()) if n else None)
print(n.as_string()[:1800] if n else "NO NOTE")
