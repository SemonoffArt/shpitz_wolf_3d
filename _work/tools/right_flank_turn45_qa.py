"""Compatibility entry point for right-flank geometry QA.

The original turn-45 expectations (18 right-hatch parts, 5-slot louver at
z=0.714, gasket widths 44/40 mm) were superseded by turn 46 (item 51):
right hatch = 23 parts with the heater-intake grille at z=0.7008 and 30.8 mm
gasket; left hatch keeps its 5-slot louver with a 28 mm gasket.  The active
right-flank checks (lamp, round vent, door/wall bars, both hatches, heater
grille and amber markers) live in right_flank_turn46_qa.py.  Running this file
executes exactly that QA so older commands still work.

  blender -b deliverables/Shpitz_Wolf.blend  -P _work/tools/right_flank_turn45_qa.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/right_flank_turn45_qa.py
"""
from pathlib import Path

_target = Path(__file__).resolve().with_name("right_flank_turn46_qa.py")
exec(compile(_target.read_text(encoding="utf-8"), str(_target), "exec"))
