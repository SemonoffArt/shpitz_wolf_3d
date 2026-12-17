from pathlib import Path
p = Path(r"D:\7Art\shptz\_work\tools\make_sheets.py")
s = p.read_text(encoding="utf-8")
start = s.index("def arr(name):")
end = s.index("ROWS = [", start)
new = '''sys.path.insert(0, str(BUILD))
from profile_smooth_data import (REAR_LOWER_BREAKS, REAR_LOWER_COEFFS, REAR_UPPER_BREAKS,
                                 REAR_UPPER_COEFFS, FRONT_BREAKS, FRONT_COEFFS)


def _pp_eval(br, c, z):
    import bisect
    z = min(max(z, br[0]), br[-1])
    i = min(bisect.bisect_right(br, z) - 1, len(br) - 2)
    t = z - br[i]
    return float(((c[0, i] * t + c[1, i]) * t + c[2, i]) * t + c[3, i])


def x_rear(z):
    if z <= 0.930:
        return max(0.0, _pp_eval(REAR_LOWER_BREAKS, REAR_LOWER_COEFFS, z))
    if z >= 1.985:
        return max(0.0, _pp_eval(REAR_UPPER_BREAKS, REAR_UPPER_COEFFS, z))
    return 0.0


def x_front(z):
    return _pp_eval(FRONT_BREAKS, FRONT_COEFFS, z)


'''
p.write_text(s[:start] + new + s[end:], encoding="utf-8")
print("MAKE_SHEETS_PATCHED")
