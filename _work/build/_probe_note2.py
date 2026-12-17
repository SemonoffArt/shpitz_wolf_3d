import bpy
t=bpy.data.texts.get("README_Shpitz_Wolf")
s=t.as_string() if t else ""
print("NOTE_CHARS",len(s),"box" in s,"GKA_Box" in s,"261,524" in s,"9 liveries" in s or "8 liveries" in s)
print("COLLS_BOX", "ACC_DRAWBAR_BOX" in [c.name for c in bpy.data.collections])
