"""Texture QA for the 2027 plate ("2027 | 66 RUS").
Checks the main field changed from 7777 to 2027 while the region block
(66 RUS + flag + divider) is pixel-identical to the previous 7777 texture.
Run: python _work/tools/plate_texture_qa.py
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image

ROOT = Path(r"D:\7Art\shptz")
OLD = ROOT / "_work" / "textures" / "plate_7777_66.png"
NEW = ROOT / "_work" / "textures" / "plate_2027_66.png"
REF = ROOT / "deliverables" / "refs" / "plate_2027_66.png"
REPORT = ROOT / "_work" / "test_shape" / "plate_texture_report.json"
old = np.asarray(Image.open(OLD).convert("RGB")).astype(np.int16)
new = np.asarray(Image.open(NEW).convert("RGB")).astype(np.int16)
assert old.shape == new.shape == (448, 2080, 3)
# divider is drawn at x=1563..1576; the whole region block (66, RUS, flag) is right of it
DIV0, DIV1 = 1563, 1577
main_diff = np.abs(new[:, :DIV0] - old[:, :DIV0]).max(axis=2)
region_diff = np.abs(new[:, DIV1:] - old[:, DIV1:]).max(axis=2)
div_diff = np.abs(new[:, DIV0:DIV1] - old[:, DIV0:DIV1]).max(axis=2)
# ink columns in the main field: dark pixels above the border strip
ink = (new[50:405, 20:DIV0].mean(axis=2) < 80)
cols = ink.any(axis=0)
groups = []
start = None
for i, on in enumerate(cols):
    if on and start is None:
        start = i
    if not on and start is not None:
        groups.append((start + 20, i - 1 + 20))
        start = None
if start is not None:
    groups.append((start + 20, len(cols) - 1 + 20))
# ignore border columns outside the four glyphs by keeping groups fully inside the main field
glyphs = [g for g in groups if g[0] > 200 and g[1] < 1500]
report = {
    "new_size": [int(new.shape[1]), int(new.shape[0])],
    "new_sha": __import__("hashlib").sha256(NEW.read_bytes()).hexdigest().upper(),
    "ref_matches_new": REF.read_bytes() == NEW.read_bytes(),
    "changed_main_field_pixels": int((main_diff > 8).sum()),
    "max_main_field_diff": int(main_diff.max()),
    "region_block_max_diff_66_RUS_flag_divider": int(max(region_diff.max(), div_diff.max())),
    "ink_glyph_groups_main_field": glyphs,
    "ink_groups_count": len(glyphs),
}
ok = (report["new_size"] == [2080, 448] and report["ref_matches_new"] and report["changed_main_field_pixels"] > 30000
      and report["region_block_max_diff_66_RUS_flag_divider"] == 0 and report["ink_groups_count"] == 4
      and all(200 < g[0] and g[1] < 1400 and 200 < g[1] - g[0] < 260 for g in glyphs))
report["ok"] = bool(ok)
REPORT.parent.mkdir(exist_ok=True)
REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
print(("PASS" if ok else "FAIL"), "plate_texture_2027_changed_digits_kept_66_RUS_flag_exactly", json.dumps(report, ensure_ascii=False))
raise SystemExit(0 if ok else 1)
