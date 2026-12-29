"""Compatibility entry point for right-flank geometry QA (turn 47).

The active checks live in right_flank_turn47_qa.py (right/left hatches, heater
grille, markers, wordmarks, counts).  This wrapper keeps older turn-45 QA
commands working.
"""
from pathlib import Path

exec(compile(Path(__file__).resolve().with_name("right_flank_turn47_qa.py").read_text(encoding="utf-8"),
             str(Path(__file__).resolve().with_name("right_flank_turn47_qa.py")), "exec"))
