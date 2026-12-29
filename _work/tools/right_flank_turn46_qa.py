"""Compatibility entry point for right-flank geometry QA (turn 47).

The active checks live in right_flank_turn47_qa.py; this wrapper keeps older
turn-46 QA commands working after the left-hatch and wordmark changes of p.52.
"""
from pathlib import Path

exec(compile(Path(__file__).resolve().with_name("right_flank_turn47_qa.py").read_text(encoding="utf-8"),
             str(Path(__file__).resolve().with_name("right_flank_turn47_qa.py")), "exec"))
