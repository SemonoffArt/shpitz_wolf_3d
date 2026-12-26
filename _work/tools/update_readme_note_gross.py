"""Write the up-to-date README_Shpitz_Gross text block into deliverables/Shpitz_Gross.blend.
Run: blender -b deliverables/Shpitz_Gross.blend -P _work/tools/update_readme_note_gross.py
Only the text datablock is replaced; geometry/materials are untouched. No backup is kept.
"""
import bpy
NOTE = (
    "SHPITZ GROSS / PETSUN — 3D model (exterior only; second body variant next to SHPITZ WOLF)\n"
    "Units: metres, Z-up. X: rear wall (0) -> tow coupling (4.339 m); Y: left (+)/right (-); Z: up.\n"
    "Body shell: 2800 x 2000 mm module, z 0.241..2.470 (roof flat at 2.470); overall height 2497 mm (awning top).\n"
    "  Overall length with WOLF chassis/coupling: 4429 mm (tail lamps x=-0.090..coupling nose x=4.339); the folded rear\n"
    "  bike rack (previously reaching x=-0.1655, making 4504.5 mm) is REMOVED completely.\n"
    "SIDE PROFILE — corrected to the user's clean silhouette (user_profile_new.png; deliverables/Shpitz_Gross_profile_check.png):\n"
    "  Rounded roof corners: matching arcs dx=0.495 m, dz=0.500 m; flat roof touches x=0.495 and x=2.305.\n"
    "  Vertical REAR wall x=0 for z=0.916..1.970; VERTICAL FRONT wall x=2.800 for z=0.472..1.970.\n"
    "  Curved lower BELAY/hull: PCHIP through 26 hand-levelled knots (no pixel-trace waves; max curvature ~5 1/m):\n"
    "  from rear wall bottom (0,0.916) down round the wheel skirt (lowest z=0.241 near x=1.34) and up to the front wall\n"
    "  bottom (2.800,0.472).  Body shell is this single side silhouette extruded across 2000 mm, flat sides, crisp 90 deg sides.\n"
    "  Wheel arch: boolean cut radius 0.400 at x=1.385,z=0.334; black perimeter trim follows the entire new outline.\n"
    "SHPITZ GROSS vs WOLF (per customer): vertical front wall (WOLF has a swept teardrop nose); NO hatch to the right of the\n"
    "  entry door (WOLF Hatch_RightUtility at x=2.650 omitted; left utility hatch + left shower window kept); all WOLF\n"
    "  windows, entry door and panoramic rear window are kept at the same positions/sizes (rear bike rack removed)\n"
    "  (right rear window x=0.720 z=1.740, left rear x=0.760 z=1.740, left shower x=2.360 z=1.990, rear panorama z=1.595,\n"
    "  front window y=-0.400 z=1.777 on the vertical wall, door x=2.060 z=1.430).\n"
    "  Branding: embossed GROSS wordmark on the vertical front wall (Body_GrossEmboss; WOLF emboss removed).\n"
    "  GKA L500 box moved 0.305 m towards the front wall: centre x=3.085, body x=2.8445..3.3255 -> ~45 mm gap to wall.\n"
    "  Mudflaps behind both wheels moved outward to the tire/body edge: centre y=+/-0.865, outer edge y=+/-0.986 m.\n"
    "  Everything else (chassis, axle, drawbar, coupling, awning x=0.190..2.620, plate 2027 | 66 RUS, step, GKA box\n"
    "  1038 x 481 x 441 mm) is the proven WOLF hardware, unchanged.\n"
    "Objects: Camp 499 objects (488 meshes + 11 empties incl. root), ~251,180 triangles; GLB 499 nodes, livery GLBs 515 (Dune)\n"
    "  or 511 (02..08) / 525..874 (posters) nodes.  REAR BIKE RACK REMOVED: 117 BikeRack_* meshes + ACC_BIKE_RACK empty\n"
    "  = 118 objects / 18,860 triangles deleted (Camp was 617 / 270,040).  GLB includes the awning, plate, GKA box, entry step.\n"
    "  Base export excludes ACC_* and the step (same exporter rules as WOLF): 371 objects, 189,468 triangles, no rack.\n"
    "Collections: 01_BODY, 02_GLAZING, 03_ENTRY_AND_HATCHES, 04_CHASSIS, 05_WHEELS, 06_LIGHTS_AND_TRIM, 07_ENTRY_STEP,\n"
    "  ACC_AWNING_UseRoof, ACC_PLATE, ACC_DRAWBAR_BOX; root Empty Shpitz_Gross under collection SHPITZ_GROSS (10 group empties; ACC_BIKE_RACK removed).\n"
    "STUDIO_* collections/cameras/lights are for rendering only and are not exported.\n"
    "Web: deliverables/web/ (web assets: gross_white.glb + gross_livery_<theme>.glb for all 14 GROSS liveries, same 15 themes\n"
    "  as WOLF).  Selector label 'SHPITZ' + buttons 'WOLF | GROSS' in the top row (no icons; G toggles); switching\n"
    "  keeps the current livery.  All flat side paint on GROSS is clamped to x<=2.775 m, 25 mm inside the 2.800 m\n"
    "  front edge (Ochre pin, Sail far islands, Avant front diagonals; also Clay/Quiet right-side segments).\n"
    "  The natural GINGER-RUSSET goat (#c96a2a coat, #97451d saddle, #f2d8b3 cream, #874519 legs; zero coat emission),\n"
    "  its 5 ray-cast roof hoofprints (4 under the hooves + 1 short trail; the outermost pair that reached the rear\n"
    "  edge was removed) and the silver-hoof glow exist only in winter.  In summer the goat is hidden and a small\n"
    "  procedural HEDGEHOG dwells under the camper: it scurries about beneath the floor and periodically pokes its\n"
    "  sniffing snout out from alternating flanks (right-front, left-rear, right-rear, left-front), clickable only\n"
    "  while peeking.  Clicking curls it into a tight spiny ball: it rolls out from the flank, rocks in place\n"
    "  for ~3.8 s fully curled (curl phase 4.55 s: 0.34 s in, hold to 4.15 s, 0.40 s out), then uncurls and scuttles\n"
    "  back under the camper; clicking the ball again restarts the curl.\n"
    "  Coins show $, EUR, CNY yuan, RUB on both faces and fade 30 s after landing.\n"
    "  Sun/circle decals were REMOVED from themes 02 OCHRE, 03 CLAY, 04 QUIET, 05 SAGE, 06 TERRACOTTA,\n"
    "  07 SLATE and 08 BORDEAUX (both WOLF and GROSS GLBs); stripes, lines and hairline accents stay.  Dune\n"
    "  (01) and the six poster themes (09..14) keep their suns.\n"
    "  Brand card: overlines stay model-specific (SHPITZ WOLF / PETSUN, SHPITZ GROSS / PETSUN); the old one-line\n"
    "  subtitles ('только экстерьер · Camp' / 'вертикальная передняя стенка · Camp') were removed.\n"
    "  Camper snow after rack removal: WOLF 24 clumps (roof 10 + awning 3 + box 5 + tail lights 6; 19 with box hidden),\n"
    "  GROSS 25 (roof 11 + awning 3 + box 5 + tail lights 6; 20 with box hidden); the 3 rack clumps (CamperSnowRack) are gone.\n"
    "  GROSS box snow, grooved roof snow and ray-cast roof hoofprints are web-only layers.\n"
    "Build sources (not tracked in git): _work/gross_build/ — build_wolf.py wrapper, wolf_common.py profile, build_body.py,\n"
    "  build_box.py (BOX_CX=3.085), build_under.py (mudflap yc=0.865), gross_liveries.py / gross_export_liveries.py.\n"
    "Full documentation: deliverables/README.md §13 and deliverables/web/README.md.\n"
)
NOTE += (
    "\n\nLATEST EDITS (turn 39): license plate 2027 | 66 RUS (was 7777; packed plate_2027_66.png,\n"
    "material LicensePlate_2027_66, group ACC_PLATE_2027_66; Camp GLB/FBX + all GROSS web liveries embed the new PNG);\n"
    "Dune rear sun removed and rear dune stripes at flank heights 0.800-1.128 m; side separators on themes 02-08 and\n"
    "Sail sand/horizon/sea-lap extended to both real flank edges (GROSS front x=2.800 m); choosing GROSS preloads all\n"
    "15 GROSS web variants. See deliverables/README.md item 44 / section 13.9 and deliverables/web/README.md.\n"
)
note = bpy.data.texts.get("README_Shpitz_Gross")
if note is None:
    note = bpy.data.texts.new("README_Shpitz_Gross")
note.clear()
note.write(NOTE)
try:
    bpy.context.preferences.filepaths.save_version = 0
except Exception:
    pass
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print("GROSS_NOTE_UPDATED", len(NOTE), "chars; TEXTLEN", note.as_string().__len__(), "file", bpy.data.filepath)
