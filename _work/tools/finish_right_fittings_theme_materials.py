"""Turn-40 follow-up: make the right-flank fittings theme-neutral and reserve
theme colour/art for the folding-table lid only.

Run on each delivered blend (after update_right_fittings_2027.py):
  blender -b deliverables/Shpitz_Wolf.blend  -P _work/tools/finish_right_fittings_theme_materials.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/finish_right_fittings_theme_materials.py

Creates four dedicated materials (RightTrim_White / RightTrim_Leaf /
RightTrim_Seam / TableLid_Theme) and remaps the new fitting slots:
  * FoldingTable_Frame / RearGasket / LatchBezel -> fixed white/neutral trim
  * FoldingTable_Leaf -> TableLid_Theme (livery sets its colour + clips the
    theme artwork onto this leaf only)
  * ShowerHatch_* -> fixed white / light-grey / seam trim
  * HeaterIntake_* -> fixed white / seam trim
  * WaterFill_* already uses Chrome_Dull / Aluminum_Satin / dark plastics.
The old Body_* materials stay on the rest of the camper and keep theming.
"""
import importlib
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "Gross" in Path(bpy.data.filepath).name else "wolf"
BUILD = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
sys.path.insert(0, str(BUILD))
WC = importlib.import_module("wolf_common")
WC.MATS.clear(); WC.MATS.update({m.name: m for m in bpy.data.materials})

# 1) create / fetch the four dedicated neutral materials (same recipes as build_materials)
mats = {}
mats["RightTrim_White"] = WC._mat_nodes("RightTrim_White", "#eae7e1", metallic=0.0, roughness=0.30, coat=0.25,
                                        coat_roughness=0.10, specular=0.5) if "RightTrim_White" not in WC.MATS else WC.MATS["RightTrim_White"]
mats["RightTrim_Leaf"] = WC._mat_nodes("RightTrim_Leaf", "#d7d6d2", metallic=0.0, roughness=0.38, coat=0.12,
                                       coat_roughness=0.15, specular=0.42) if "RightTrim_Leaf" not in WC.MATS else WC.MATS["RightTrim_Leaf"]
mats["RightTrim_Seam"] = WC._mat_nodes("RightTrim_Seam", "#b9b4aa", metallic=0.0, roughness=0.55) if "RightTrim_Seam" not in WC.MATS else WC.MATS["RightTrim_Seam"]
mats["TableLid_Theme"] = WC._mat_nodes("TableLid_Theme", "#e8e5de", metallic=0.0, roughness=0.38, coat=0.12,
                                       coat_roughness=0.15, specular=0.42) if "TableLid_Theme" not in WC.MATS else WC.MATS["TableLid_Theme"]
print("NEW_MATERIALS", sorted(mats))

PREFIXES = ("FoldingTable_", "ShowerHatch_", "WaterFill_", "HeaterIntake_")
OLD = {"Body_PanelWhite", "Body_DoorWhite", "Body_Seam"}
new_objs = [o for o in bpy.data.objects if o.name.startswith(PREFIXES)]
assert len(new_objs) == 56, len(new_objs)


def target_for(name):
    if name == "FoldingTable_Leaf":
        return "TableLid_Theme"
    if name == "ShowerHatch_Leaf":
        return "RightTrim_Leaf"
    if name in ("FoldingTable_RearGasket", "FoldingTable_LatchBezel", "ShowerHatch_Reveal", "HeaterIntake_Reveal") or name.startswith("ShowerHatch_HingePin_"):
        return "RightTrim_Seam"
    return "RightTrim_White"


changed = {}; leftovers = []
for o in new_objs:
    for sl in o.material_slots:
        m = sl.material
        if m is not None and m.name in OLD:
            tgt = target_for(o.name)
            sl.material = mats[tgt]
            changed[o.name] = [m.name, tgt]
    for sl in o.material_slots:
        if sl.material is not None and sl.material.name in OLD:
            leftovers.append((o.name, sl.material.name))
assert not leftovers, leftovers
# Objects whose old material was already neutral must stay neutral & unchanged.
expected_changed = (pref_len := {
    "FoldingTable_": 4, "ShowerHatch_": 8, "HeaterIntake_": 6, "WaterFill_": 0,
})
cnt = {p: sum(1 for n in changed if n.startswith(p)) for p in expected_changed}
print("REASSIGNED_PREFIX_COUNTS", cnt)
assert cnt["WaterFill_"] == 0 and cnt["FoldingTable_"] == 4 and cnt["ShowerHatch_"] == 8 and cnt["HeaterIntake_"] == 6, cnt

# Extra explicit assertions for the slots the user cares about.
def slots(name):
    return [sl.material.name if sl.material else None for sl in bpy.data.objects[name].material_slots]
assert slots("FoldingTable_Frame") == ["RightTrim_White"], slots("FoldingTable_Frame")
assert slots("FoldingTable_Leaf") == ["TableLid_Theme"], slots("FoldingTable_Leaf")
assert slots("ShowerHatch_Frame") == ["RightTrim_White"] and slots("ShowerHatch_Leaf") == ["RightTrim_Leaf"]
assert all(m is None or not m.startswith("Body_") for n in ("WaterFill_Cap", "WaterFill_Bezel", "WaterFill_Hub") for m in slots(n))
print("SLOTS_OK frame", slots("FoldingTable_Frame"), "leaf", slots("FoldingTable_Leaf"), "shower", slots("ShowerHatch_Frame"), slots("ShowerHatch_Leaf"), "water", slots("WaterFill_Bezel"))

try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print("SAVED", bpy.data.filepath, Path(bpy.data.filepath).stat().st_size, "bytes")
