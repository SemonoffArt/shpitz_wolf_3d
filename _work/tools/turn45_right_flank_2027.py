"""Turn 45: right-flank refinements requested from the customer's numbered photo.

* 1. PorchLight_* lowered 50 mm and shifted 50 mm left/rearwards:
      x centre 1.600 -> 1.550, z centre 2.265 -> 2.215.
* 2. WOLF Hatch_RightUtility 50 mm wider only towards the nose:
      w 0.480 -> 0.530, cx 2.650 -> 2.675 (left edge stays x=2.410,
      right edge x=2.890 -> 2.940; hinges move with the right edge).
* 3. Vent_RightFront_* raised 75 mm to the middle of the side window:
      z 1.665 -> 1.740 (x stays 2.565).
* 4. Door and hatch silver bars both at z=1.185 (50 mm above hatch top,
      symmetric about the entry-door hinge line x=2.342):
      EntryDoor_SilverPull(+standoffs): x 2.233, z 1.050 -> 1.185;
      Hatch_RightUtility_Latch(+standoffs): x 2.680 -> 2.451, z 0.711 -> 1.185
      (now mounted on the body wall above the hatch; on WOLF only, since GROSS
      intentionally has no right utility hatch).
* 5. WOLF Hatch_RightUtility_Louver_* centred horizontally in the widened hatch:
      x centre 2.539 -> 2.675 (z unchanged at 0.714).

GROSS has no right hatch, so items 2/5 and the hatch bar affect WOLF only; the
shared porch light, round vent and door bar are updated on both models.
Idempotent: geometry is rebuilt/repositioned to absolute targets, so reruns
converge. Saves in place.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy

ROOT = Path(r"D:\7Art\shptz")
MODEL = "gross" if "gross" in Path(bpy.data.filepath).name.lower() else "wolf"
OUT = ROOT / "_work" / "theme45"
OUT.mkdir(parents=True, exist_ok=True)
SRC = ROOT / "_work" / ("gross_build" if MODEL == "gross" else "build")
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))
import wolf_common as WC  # noqa: E402
import build_body as BB  # noqa: E402

WC.MATS.clear()
WC.MATS.update({m.name: m for m in bpy.data.materials})

PORCH = ("PorchLight_Housing", "PorchLight_LED_1", "PorchLight_LED_2", "PorchLight_LED_3",
         "PorchLight_LED_4", "PorchLight_LED_5")
VENT = ("Vent_RightFront_Bezel", "Vent_RightFront_Backing",
        "Vent_RightFront_Slat_1", "Vent_RightFront_Slat_2", "Vent_RightFront_Slat_3",
        "Vent_RightFront_Slat_4", "Vent_RightFront_Slat_5")
PULL = ("EntryDoor_SilverPull", "EntryDoor_PullStandoff_L", "EntryDoor_PullStandoff_R")
HATCH_PREFIX = "Hatch_RightUtility_"
NEW_HATCH = dict(cx=2.675, cz=0.860, w=0.530, h=0.550, r=0.095)
HATCH_LATCH_AT = (2.451, 1.185)
HATCH_THICK = 0.044
HATCH_COUNTS = {
    "Hatch_RightUtility_Gasket": (704, 704),
    "Hatch_RightUtility_OuterLip": (528, 528),
    "Hatch_RightUtility_ShadowGap": (144, 144),
    "Hatch_RightUtility_Leaf": (618, 660),
    "Hatch_RightUtility_Lock_Ring": (196, 196),
    "Hatch_RightUtility_Lock_KeyCylinder": (144, 144),
    "Hatch_RightUtility_Lock_KeySlot": (24, 26),
    "Hatch_RightUtility_Latch": (96, 98),
    "Hatch_RightUtility_LatchStandoff_L": (84, 72),
    "Hatch_RightUtility_LatchStandoff_R": (84, 72),
    "Hatch_RightUtility_Hinge_1": (56, 54),
    "Hatch_RightUtility_Hinge_2": (56, 54),
    "Hatch_RightUtility_Louver_Frame": (96, 98),
    **{f"Hatch_RightUtility_Louver_Slot_{i}": (56, 54) for i in range(1, 6)},
}


def bbox(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return {
        "x": [min(p.x for p in pts), max(p.x for p in pts)],
        "y": [min(p.y for p in pts), max(p.y for p in pts)],
        "z": [min(p.z for p in pts), max(p.z for p in pts)],
    }


def group_bbox(names):
    boxes = [bbox(bpy.data.objects[n]) for n in names]
    return {axis: [min(b[axis][0] for b in boxes), max(b[axis][1] for b in boxes)] for axis in ("x", "y", "z")}


def shift_group(names, target_cx=None, target_cz=None, only_delta_x=None):
    """Translate mesh vertices in world space so the group centre reaches target."""
    obs = [bpy.data.objects[n] for n in names]
    bb = group_bbox(names)
    cx = (bb["x"][0] + bb["x"][1]) / 2
    cz = (bb["z"][0] + bb["z"][1]) / 2
    dx = 0.0 if target_cx is None else target_cx - cx
    dz = 0.0 if target_cz is None else target_cz - cz
    if only_delta_x is not None:
        dx = only_delta_x
    print(f"SHIFT {MODEL} {names[0]}..{len(names)} from ({cx:.5f},{cz:.5f}) dx={dx:.5f} dz={dz:.5f}")
    if abs(dx) < 1e-7 and abs(dz) < 1e-7:
        return
    for ob in obs:
        mw = ob.matrix_world.copy()
        inv = mw.inverted()
        for v in ob.data.vertices:
            p = mw @ v.co
            p.x += dx
            p.z += dz
            v.co = inv @ p
        ob.data.update()
    bpy.context.view_layer.update()


# ── 1. Porch light: lower 50 mm, left/rearward 50 mm ───────────────────────
assert all(bpy.data.objects.get(n) is not None for n in PORCH), "missing PorchLight parts"
shift_group(PORCH, target_cx=1.550, target_cz=2.215)
pb = group_bbox(PORCH)
assert abs((pb["x"][0] + pb["x"][1]) / 2 - 1.550) < 1e-5
assert abs((pb["z"][0] + pb["z"][1]) / 2 - 2.215) < 1e-5
assert abs((pb["x"][1] - pb["x"][0]) - 0.235) < 0.002
assert abs((pb["z"][1] - pb["z"][0]) - 0.050) < 0.002

# ── 3. Round vent on the right wall: raise to the side-window middle ────────
assert all(bpy.data.objects.get(n) is not None for n in VENT), "missing Vent_RightFront parts"
shift_group(VENT, target_cz=1.740)
vb = group_bbox(VENT)
assert abs((vb["z"][0] + vb["z"][1]) / 2 - 1.740) < 1e-5
assert abs((vb["x"][0] + vb["x"][1]) / 2 - 2.565) < 1e-5
assert abs((vb["x"][1] - vb["x"][0]) - 0.086) < 0.002
assert abs((vb["z"][1] - vb["z"][0]) - 0.086) < 0.002

# ── 4a. Door silver pull + standoffs: z 1.050 -> 1.185 ──────────────────────
assert all(bpy.data.objects.get(n) is not None for n in PULL), "missing door pull parts"
shift_group(PULL, target_cx=2.233, target_cz=1.185)
db = group_bbox(PULL)
assert abs((db["x"][0] + db["x"][1]) / 2 - 2.233) < 1e-5
assert abs((db["z"][0] + db["z"][1]) / 2 - 1.185) < 1e-5
assert abs((db["x"][1] - db["x"][0]) - 0.082) < 0.002
assert abs((db["z"][1] - db["z"][0]) - 0.014) < 0.002

hatch_report = {"present": MODEL == "wolf"}
if MODEL == "wolf":
    old = sorted((o for o in bpy.data.objects if o.name.startswith(HATCH_PREFIX)), key=lambda o: o.name)
    assert len(old) == 18, [o.name for o in old]
    assert all(o.parent and o.parent.name == "ENTRY_Door_Hatches_Vents" for o in old), "unexpected parent"
    assert all(o.users_collection and o.users_collection[0].name == "03_ENTRY_AND_HATCHES" for o in old), "unexpected collection"
    old_counts = {o.name: (len(o.data.vertices), len(o.data.polygons)) for o in old}
    assert old_counts == HATCH_COUNTS, {"old_counts": old_counts}
    for o in old:
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)
    bpy.context.view_layer.update()
    coll = bpy.data.collections.get("03_ENTRY_AND_HATCHES")
    asm = bpy.data.objects.get("ENTRY_Door_Hatches_Vents")
    assert coll is not None and asm is not None
    # Material slot references: reuse the exact existing material datablocks.
    # `build_hatch` uses WC.material -> WC.MATS, normalised just above.
    built = BB.build_hatch("Hatch_RightUtility", coll, -1, NEW_HATCH, latch=True, louver=True,
                           hinges=True, thick=HATCH_THICK, louver_center=True, latch_at=HATCH_LATCH_AT)
    assert {o.name for o in built} == set(HATCH_COUNTS), sorted(o.name for o in built)
    for o in built:
        mw = o.matrix_world.copy()
        o.parent = asm
        o.matrix_parent_inverse = asm.matrix_world.inverted()
        o.matrix_world = mw
        o["turn45_rebuilt"] = True
    bpy.context.view_layer.update()
    new_counts = {o.name: (len(o.data.vertices), len(o.data.polygons)) for o in built}
    assert new_counts == HATCH_COUNTS, {"new_counts": new_counts}
    assert all(o.parent == asm and o.name in coll.objects for o in built)

    # 2. Hatch 530 mm wide, left edge fixed, right edge +50 mm
    gasket = bbox(bpy.data.objects["Hatch_RightUtility_Gasket"])
    lip = bbox(bpy.data.objects["Hatch_RightUtility_OuterLip"])
    leaf = bbox(bpy.data.objects["Hatch_RightUtility_Leaf"])
    assert abs(gasket["x"][0] - 2.410) < 1e-4 and abs(gasket["x"][1] - 2.940) < 1e-4, gasket
    assert abs((gasket["x"][1] - gasket["x"][0]) - 0.530) < 1e-4
    assert abs(gasket["z"][0] - 0.585) < 1e-4 and abs(gasket["z"][1] - 1.135) < 1e-4
    assert abs(lip["x"][0] - 2.403) < 1e-4 and abs(lip["x"][1] - 2.947) < 1e-4, lip
    assert abs(leaf["x"][0] - 2.463) < 1e-4 and abs(leaf["x"][1] - 2.887) < 1e-4, leaf
    assert abs((gasket["x"][0] + gasket["x"][1]) / 2 - 2.675) < 1e-4
    for i in (1, 2):
        hg = bbox(bpy.data.objects[f"Hatch_RightUtility_Hinge_{i}"])
        assert abs((hg["x"][0] + hg["x"][1]) / 2 - 2.920) < 1e-4, (i, hg)
    # Lock stays at its old absolute position (anchored to the left edge).
    lock = bbox(bpy.data.objects["Hatch_RightUtility_Lock_Ring"])
    assert abs((lock["x"][0] + lock["x"][1]) / 2 - 2.514) < 1e-4, lock
    # 5. Louver centred in the hatch horizontally (x=cx=2.675), z unchanged.
    louver_names = ["Hatch_RightUtility_Louver_Frame"] + [f"Hatch_RightUtility_Louver_Slot_{i}" for i in range(1, 6)]
    lb = group_bbox(louver_names)
    assert abs((lb["x"][0] + lb["x"][1]) / 2 - 2.675) < 1e-4, lb
    assert abs((lb["z"][0] + lb["z"][1]) / 2 - 0.714) < 1e-3, lb
    lf = bbox(bpy.data.objects["Hatch_RightUtility_Louver_Frame"])
    assert abs(lf["x"][0] - 2.636) < 1e-4 and abs(lf["x"][1] - 2.714) < 1e-4, lf
    assert abs(lf["z"][0] - 0.679) < 1e-4 and abs(lf["z"][1] - 0.749) < 1e-4, lf
    # 4b. Hatch silver bar on the wall: x=2.451, z=1.185 (symmetric to door bar).
    lb_bar = bbox(bpy.data.objects["Hatch_RightUtility_Latch"])
    assert abs((lb_bar["x"][0] + lb_bar["x"][1]) / 2 - 2.451) < 1e-4, lb_bar
    assert abs((lb_bar["z"][0] + lb_bar["z"][1]) / 2 - 1.185) < 1e-4, lb_bar
    assert abs((lb_bar["x"][1] - lb_bar["x"][0]) - 0.075) < 0.002
    assert abs((lb_bar["z"][1] - lb_bar["z"][0]) - 0.014) < 0.002
    assert lb_bar["z"][0] > 1.142 + 0.02, "wall bar must clear hatch lip top (1.142)"
    assert lb_bar["x"][0] > 2.360 + 0.02, "wall bar must clear door outer frame (2.360)"
    # standoffs at +-26 mm from bar centre
    st = group_bbox(["Hatch_RightUtility_LatchStandoff_L", "Hatch_RightUtility_LatchStandoff_R"])
    assert abs(st["x"][0] - (2.451 - 0.0309)) < 0.002 and abs(st["x"][1] - (2.451 + 0.0309)) < 0.002, st
    assert all(bpy.data.objects[n].material_slots[0].material.name == "Aluminum_Brushed"
               for n in ("Hatch_RightUtility_Latch", "Hatch_RightUtility_LatchStandoff_L",
                         "Hatch_RightUtility_LatchStandoff_R"))
    hatch_report.update({
        "gasket": gasket, "lip": lip, "leaf": leaf, "louver": lb, "latch_bar": lb_bar,
        "latch_standoffs": st, "lock_ring": lock, "hinge_centres_x": [2.920, 2.920],
        "counts": new_counts,
    })
else:
    assert not any(o.name.startswith(HATCH_PREFIX) for o in bpy.data.objects), "GROSS unexpectedly has right hatch"

# ── Cross-object clearances and symmetry ────────────────────────────────────
assert abs(((2.233 - 2.342) + (2.451 - 2.342))) < 1e-6, "bars not symmetric about hinge line"
# door pull and hinges do not collide (hinge x starts 2.327)
assert db["x"][1] < 2.327 - 0.04, ("door pull too close to hinge 2", db)
# porch lamp below awning cassette, above side window top (window top z 1.960)
assert pb["z"][0] > 1.960 + 0.15 and pb["x"][1] < 1.760, ("porch lamp clearance", pb)
# vent clear of door frame (ends 2.360), between side-window mid and door hinges
assert vb["x"][0] > 2.360 + 0.10 and vb["z"][1] < 1.96, ("vent clearance", vb)

bpy.context.view_layer.update()
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
report = {"model": MODEL, "blend": bpy.data.filepath, "porch_light": pb, "vent_right_front": vb,
          "door_pull": db, "hatch": hatch_report, "saved": True}
(OUT / f"blend_patch_report_{MODEL}.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
print("TURN45_PATCH_OK", MODEL, "porch", [round(pb[a][0], 4) for a in "xz"], [round(pb[a][1], 4) for a in "xz"],
      "vent_z", [round(vb["z"][0], 4), round(vb["z"][1], 4)], "door_pull_z", [round(db["z"][0], 4), round(db["z"][1], 4)])
