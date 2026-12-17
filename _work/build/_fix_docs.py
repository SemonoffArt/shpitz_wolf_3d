from pathlib import Path
p = Path(r"D:\7Art\shptz\deliverables\README.md")
s = p.read_text(encoding="utf-8")
a = "Base и кофр не затронуты."
b = "Base (без кофра) также пересобран со сглаженным кузовом; его состав (390 объектов, 180 952 треуг.) и габариты 4429 × 2125 × 2483 мм не изменились."
assert a in s, "a not found"
s = s.replace(a, b)
a = "В `Shpitz_Wolf_Base.glb/.fbx` кофр и кронштейны не входят — Base остаётся без изменений: 390 объектов"
b = "В `Shpitz_Wolf_Base.glb/.fbx` кофр и кронштейны не входят; Base пересобран со сглаженным кузовом, его состав и габариты прежние: 390 объектов"
assert a in s, "b not found"
s = s.replace(a, b)
p.write_text(s, encoding="utf-8")
print("updated Base wording")
