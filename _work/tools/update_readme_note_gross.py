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
    "  front window y=-0.600 z=1.777 on the vertical wall (80 mm from the right/door side; was -0.620 in turn 42, factory -0.400), door\n"
    "  x=2.060 z=1.430).\n"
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
NOTE += (
    "\n\nLATEST EDITS (turn 40): right-flank fittings from the customer photos + doubled rear reflectors + themed lid.\n"
    "  * Same four photo-calibrated elements as WOLF on the shared right flank (y=-1.0; axles x=1.385 both):\n"
    "    NEW FoldingTable_* 18 objects - closed exterior table 820 x 440 mm, R60, x .215-1.035, z .865-1.305\n"
    "    (centre .625,1.085), white 40 mm rounded frame, recessed light-grey lid 734 x 354 (R16, 9 mm recess),\n"
    "    charcoal shadow reveal, seam gasket 834 x 454, 3 bottom hinges at x=.355/.625/.895 z=.905, 2 top-frame\n"
    "    chrome screws, recessed top-centre paddle latch 178 x 34 at z=1.201.\n"
    "    NEW WaterFill_* 16 objects - chrome fresh-water neck replacing old WaterOutlet_RightRear: x=.155,z=.865,\n"
    "    bezel O114 mm, 3 dark screws (90/210/330 deg), satin-grey cap O90 mm, 6 radial charcoal grip grooves,\n"
    "    chrome hub O21 mm + key slot; old outlet x=.365,z=.985,r=.033 removed.\n"
    "    ShowerHatch_* 11 objects replaces ServiceHatch_*: 264 x 182 mm outdoor-shower hatch x=1.185,z=.858\n"
    "    (x 1.053-1.317,z .767-.949), white frame, recessed light-grey lid 238 x 156, pressed inner lip, chrome\n"
    "    lock ring O35 + dark cylinder O20 + key slot at x=1.189,z=.868 (on the lid face), 2 bottom hinges;\n"
    "    38.8 mm above wheel arch, 18 mm left of table.\n"
    "    HeaterIntake_* 11 objects replaces SideLouver_*: 90 x 84 mm white louvered intake x=.910,z=.798\n"
    "    (x .865-.955,z .756-.840), charcoal recess, 4 tilted white slats (60 mm long, 13.8 mm pitch), 4 dark\n"
    "    corner screws; 25 mm below table, 30 mm left of the arch.\n"
    "    Removed ServiceHatch_* (6), SideLouver_* (6), WaterOutlet_RightRear (1) and right compliance sticker\n"
    "    Side_ComplianceLabel_R (1, ghost rectangle); left sticker stays. All 56 new parts under\n"
    "    ENTRY_Door_Hatches_Vents in 03_ENTRY_AND_HATCHES.\n"
    "  * Rear reflectors: ReflectorTriangle_Left/Right (backing + red lens + 3 chrome studs) EXACTLY x2 in YZ about pivot (y=+-.515,z=.990): y span\n"
    "    .09464->.18928, z span .08752->.17504; z .9144-1.08944, centre z=1.00192, left y .42036-.60964,\n"
    "    right -.60964..-.42036. Small reflector moved inboard 35 mm to y centre .365 (span .323-.407); gaps\n"
    "    13.4 mm to triangle, 12.4 mm triangle to lamp, 53.0 mm plate to small (right symmetric).\n"
    "  * Themes: only the folding-table lid is painted/illustrated; its frame is fixed white RightTrim_White and\n"
    "    the water neck / shower hatch / intake keep neutral RightTrim_* + chrome/dark materials in all themes.\n"
    "    Dedicated TableLid_Theme receives theme base/lower colour (Quiet lower + upper sand strip z=1.24-1.262);\n"
    "    right-flank theme art is clipped to a 730 x 350 R14 inset on the leaf (Dune 3, Ochre 1, Quiet 1+fill,\n"
    "    Sunset 4, Sail 2, Fuji 3, Peaks 8, Avant 5 objects; other themes solid colour). Factory white #E8E5DE.\n"
    "  * Exports: GROSS Camp 541 objects/267,644 tris, Base 413/205,932 (+42 nodes/+42 meshes/+16,464 tris vs\n"
    "    turn 39); 30 livery GLBs regenerated (GROSS 6,200,476..6,884,084 B; WOLF 5,913,144..6,679,784 B).\n"
    "    FBX: 7,102,332 / 5,204,156 GROSS, 6,589,244 / 4,691,740 WOLF bytes.\n"
    "  * QA: right_fittings_qa.py 12/12 both blends; right_livery_qa.mjs 6/6; right_fittings_browser_qa.mjs\n"
    "    21/21 both models. See deliverables/README.md item 45 / section 13.10.\n"
)
NOTE += (
    "\n\nLATEST EDITS (turn 41): entry-door outer frame locked fixed white; goat coin burst doubled.\n"
    "  * EntryDoor_OuterFrame and its four hinge plates (EntryDoor_Hinge_1..4) now use dedicated EntryDoorFrame_White\n"
    "    (#EAE7E1, roughness 0.30, coat 0.25) instead of themed Body_PanelWhite. The assembly stays white in the\n"
    "    factory state and all 14 themes on GROSS + WOLF,\n"
    "    including Quiet/Slate/Sail. Ring geometry is unchanged.\n"
    "  * Entry-door theme art is clipped to the leaf only: no *_Rdoor_frame layers exist. Leaf layer counts stay\n"
    "    unchanged (Ochre/Clay/Quiet/Sage/Terracotta/Slate/Bordeaux 2 each, Sunset 3, Sail 4, Fuji 3, Peaks 5;\n"
    "    other themes 0). Sail's lower-sea split reaches the leaf and pressed bead only, never the frame.\n"
    "  * Web goat: pawing burst 1.55 -> 3.10 s, 4 -> 8 strikes at 0.24..2.76 s; 7 -> 14 coins per burst\n"
    "    (payout 1+2+2+2+2+2+2+1). Bursts still start every 60 s; each coin still fades 30 s after landing.\n"
    "  * Camp/Base GLB+FBX and all 30 web GLBs re-exported; preview images intentionally NOT refreshed (customer\n"
    "    request). QA: livery_theme_qa.py 20/20 both blends; door_frame_qa.mjs and goat_qa.mjs updated; see\n"
    "    deliverables/README.md item 46 / section 13.11.\n"
)
NOTE += (
    "\n\nLATEST EDITS (turn 42): front window moved 220 mm toward the right/door side.\n"
    "  * Window_Front_Frame / Window_Front_Glass / Window_Front_InnerBead: centre y -0.400 -> -0.620. The outer\n"
    "    640 x 390 mm frame spans y -0.940..-0.300, leaving 60 mm to the right flank y=-1.0 (was 280 mm). X/Z,\n"
    "    width, height, corners, topology (432/290/432 vertices) and materials are unchanged. GROSS emboss stays\n"
    "    to the right (clear gap 0.384 m from the window edge). Both models; Camp/Base GLB+FBX and all 30 web GLBs\n"
    "    re-exported. No previews refreshed (customer request). See deliverables/README.md item 47 / section 13.12.\n"
)
NOTE += (
    "\n\nLATEST EDITS (turn 43): upper front/side stripe removed; white front marker lamps and reflectors added.\n"
    "  * Removed the thin stripe Body_BeltSeam_FrontAndSides at z=2.140 from both flanks and the front wall;\n"
    "    the rear belt seam Body_BeltSeam_Rear at z=1.850 is kept.\n"
    "  * NEW 12 neutral white fittings in 06_LIGHTS_AND_TRIM under LIGHTS_Reflectors_Mudflaps:\n"
    "    - FrontMarker_{R,L}_{Gasket,Bezel,Lens}: oval white clearance lamps at y=+-0.860,z=1.200\n"
    "      (gasket 136 x 80 Plastic_Charcoal, chrome bezel 126 x 72 Chrome_Dull, white lens 104 x 56\n"
    "      Lamp_White #edf0ec); on the vertical GROSS wall the lens centre stays z=1.200. Bezel/lens reach\n"
    "      d=0.018 / 0.025 m, above every theme overlay at those parts.\n"
    "    - FrontReflector_{R,L}_{Gasket,Lens,Prism}: white reflex reflectors at y=+-0.840,z=0.580\n"
    "      (gasket 122 x 70 RightTrim_Seam, white lens 114 x 62 + raised prism 84 x 38 Reflector_White #f7f6f0).\n"
    "  * Counts after turn 43: Camp 552 objects / 541 meshes / 274,416 tris for GROSS; WOLF 571 / 560 / 265,900\n"
    "    (+11 objects/meshes and +6,772 tris vs turn 42). Camp/Base GLB+FBX and all 30 web GLBs re-exported.\n"
    "    No previews refreshed (customer request). See deliverables/README.md item 48 / section 13.13.\n"
)
NOTE += (
    "\n\nLATEST EDITS (turn 44): front lamps/reflectors are natural clear glass-plastic; front window moved 20 mm away from the right edge.\n"
    "  * FrontMarker_R/L_Lens and FrontReflector_R/L_Lens/Prism: opaque emitting Lamp_White / Reflector_White\n"
    "    replaced by alpha-blended clear glass-plastic Lamp_ClearPlastic (#cbd8d4, alpha 0.46, roughness 0.11,\n"
    "    coat 0.55/0.04) and Reflector_ClearPlastic (#e1eae6, alpha 0.34, roughness 0.10, coat 0.45/0.05).\n"
    "    No emission, no transmission; glTF alphaMode BLEND, no emissiveFactor. Chrome bezel stays behind the\n"
    "    clear lamp lenses. Each reflector keeps its solid RightTrim_Seam gasket 122 x 70 and gains NEW opaque\n"
    "    FrontReflector_R/L_Backing 114 x 62 (Reflector_Backing #e6ece9, metallic 0.35, roughness 0.24,\n"
    "    coat 0.30/0.08, silver-white) at d 0.0028..0.0040 between gasket and clear lens/prism, so artwork\n"
    "    never shows through; fixed, non-themed, 14 front fittings total with unchanged positions/sizes.\n"
    "  * Window_Front_* moved +0.020 m along Y away from the right/door side: centre y -0.620 -> -0.600; frame\n"
    "    y -0.920..-0.280, right gap 80 mm (was 60 mm); GROSS emboss gap 0.3643 m. Shape/topology/materials\n"
    "    unchanged. Counts: GROSS 554 objects / 543 meshes / 276,528 tris; WOLF 573 / 562 / 268,012 (+2\n"
    "    objects/meshes, +2,112 tris vs turn 43: two reflective backing panels). Camp/Base GLB+FBX and all 30\n"
    "    web GLBs re-exported; no previews refreshed. See deliverables/README.md item 49 / section 13.14.\n"
)

NOTE += (
    "\n\nLATEST EDITS (turn 45): right-flank adjustments; shared parts updated, GROSS still has no right hatch.\n"
    "  * Porch light lowered 50 mm and shifted 50 mm left: x 1.600 -> 1.550, z 2.265 -> 2.215.\n"
    "  * Vent_RightFront raised 75 mm to the side-window middle: z 1.665 -> 1.740.\n"
    "  * EntryDoor_SilverPull + standoffs raised to z=1.185 (50 mm above WOLF hatch top / aligned with its wall bar).\n"
    "  * The WOLF-only right utility hatch (530 mm wide, louver centred, wall bar at x=2.451 z=1.185) is still absent\n"
    "    on GROSS. Counts unchanged: GROSS 554 / 543 / 276,528. Camp/Base GLB+FBX and all 30 web GLBs re-exported;\n"
    "    no previews refreshed. See deliverables/README.md item 50 / section 13.15.\n"
)

NOTE += (
    "\n\nLATEST EDITS (turn 46): thinner left-hatch gasket and centred right amber marker; no right hatch on GROSS.\n"
    "  * Hatch_LeftUtility: outer footprint stays 455 x 565 mm (x 2.1325..2.5875, z 0.6525..1.2175); gasket radial\n"
    "    width 0.040 -> 0.028 m (-30%); leaf 381 x 491 mm; classic 5-slot louver kept at x=2.2455, z=0.7655;\n"
    "    lock x=2.2205, z=0.953. The right-WOLF hatch gasket reduction and heater grille do not apply (no right hatch).\n"
    "  * SideMarker_Amber_R2 + SideMarker_Gasket_R2 moved -45 mm to x=2.675, z=0.520 unchanged; left L2 stays x=2.720.\n"
    "  * Counts unchanged: GROSS 554 objects / 543 meshes / 276,528 tris; Base 419 meshes / 214,816 tris. WOLF grows\n"
    "    to 578 / 567 / 270,900. Camp/Base GLB+FBX and all 30 web GLBs re-exported; no previews refreshed.\n"
    "    See deliverables/README.md item 51 / section 13.16.\n"
)

NOTE += (
    "\n\nLATEST EDITS (turn 47): left hatch resized/moved under the left window and stripped of latch/louver; GROSS wordmark R fixed.\n"
    "  * Hatch_LeftUtility (GROSS + WOLF): 530 x 550 mm R95 like the right hatch, centred under Window_LeftRear at\n"
    "    x=0.760, z=0.935; gasket 0.028 m, leaf 456 x 476 mm; outer lip a 0.488..1.032, z 0.653..1.217. Removed the\n"
    "    silver latch + 2 standoffs and the 5-slot louver (9 parts remain: Gasket, OuterLip, ShadowGap, Leaf, Lock_Ring,\n"
    "    Lock_KeyCylinder, Lock_KeySlot, Hinge_1, Hinge_2). Right WOLF hatch unchanged (23 parts).\n"
    "  * GROSS front wordmark now uses Manrope.ttf 0.155559 (clean R; same width/left edge, y 0.08425..0.56007,\n"
    "    window gap 0.36425 m); WOLF WOLF wordmark also switches to Manrope for clean F.\n"
    "  * Right amber marker R2 already at x=2.675 on GROSS too (same as WOLF). app.js now versions GLB URLs (?v=51)\n"
    "    and index.html loads app.js?v=51 so a stale cached GROSS model is not shown.\n"
    "  * Counts: GROSS 545 objects / 534 meshes / 281,088 tris; Base 410 meshes / 219,376 tris. WOLF 569 / 558 /\n"
    "    270,144; Base 434 / 208,432. Camp/Base GLB+FBX and all 30 web GLBs re-exported; no previews refreshed.\n"
    "    See deliverables/README.md item 52 / section 13.17.\n"
)

NOTE += (
    "\n\nLATEST EDITS (turn 48): left hatch under the vertical left window; yellow side markers symmetric left/right.\n"
    "  * Hatch_LeftUtility (GROSS + WOLF): centre x 0.760 -> 2.360 = centre of vertical Window_LeftFrontNarrow; z=0.935;\n"
    "    stays 530 x 550 R95, gasket 0.028, leaf 456 x 476, 9 parts (no latch/louver). Gasket x 2.095..2.625,\n"
    "    z 0.660..1.210; OuterLip x 2.088..2.632, z 0.653..1.217; lock x=2.183, z=0.953; hinges x=2.605.\n"
    "  * Yellow side markers: SideMarker_Amber_L2 + Gasket_L2 moved -45 mm to x=2.675, z=0.520, mirroring right R2;\n"
    "    rear R1/L1 stay x=0.625, z=0.600; all left/right marker pairs are symmetric.\n"
    "  * Web: MODEL_ASSET_VERSION 51 -> 53; every GLB URL ?v=53 and index.html app.js?v=53.\n"
    "  * Counts unchanged: GROSS 545/534/281,088; Base 417/410/219,376; WOLF 569/558/270,144. Camp/Base GLB+FBX and\n"
    "    all 30 web GLBs re-exported; no previews refreshed. See deliverables/README.md item 53 / section 13.18.\n"
)

NOTE += (
    "\n\nLATEST EDITS (turn 49): rear yellow side markers lowered to the front-pair level on both models.\n"
    "  * SideMarker_Amber_R1/L1 and Gasket_R1/L1: z 0.600 -> 0.520 (-80 mm), x=0.625 unchanged; sizes unchanged.\n"
    "  * Front R2/L2 and gaskets remain x=2.675, z=0.520; all pairs on one level and mirror-symmetric left/right.\n"
    "  * Counts unchanged: GROSS 545/534/281,088; Base 417/410/219,376; WOLF 569/558/270,144. Web asset version 53 -> 54\n"
    "    (?v=54, app.js?v=54); Camp/Base GLB+FBX and all 30 web GLBs re-exported; no previews refreshed. See item 54 / section 13.19.\n"
)

NOTE += (
    "\n\nLATEST EDITS (turn 50): glowing camper garland; front window moved another 20 mm from the edge.\n"
    "  * Winter camper garland (12 bulbs above the side window): normal-blended colour halo (CamperGarlandHalo),\n"
    "    additive glow, two warm PointLights (CamperGarlandLight_1/2, 0xffc479, base 0.34, distance 1.8) and gentle\n"
    "    twinkle update(t) from the animation loop; summer hides the decor and switches the lights off.\n"
    "  * Front window: cy -0.600 -> -0.580 (+20 mm from the right edge): frame y -0.900..-0.260, glass\n"
    "    -0.888..-0.272, bead -0.892..-0.268; 100 mm right gap, 1,260 mm left gap; emboss gap 0.34425 m (GROSS),\n"
    "    0.36483 m (WOLF); shape/topology/materials unchanged.\n"
    "  * Web asset version 54 -> 55 (?v=55, app.js?v=55). Counts unchanged: GROSS 545/534/281,088; Base\n"
    "    417/410/219,376; WOLF 569/558/270,144. GLBs re-exported; no previews refreshed. See item 55 / section 13.20.\n"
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
