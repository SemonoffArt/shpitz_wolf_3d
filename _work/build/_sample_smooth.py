import sys
sys.path.insert(0, r"D:\7Art\shptz\_work\build")
import numpy as np
from profile_smooth_data import *

def ev(br, c, z):
    i = np.clip(np.searchsorted(br, z, side="right") - 1, 0, len(br) - 2)
    t = z - br[i]
    return ((c[0, i] * t + c[1, i]) * t + c[2, i]) * t + c[3, i]

def rear(z):
    if z <= .930: return max(0., ev(REAR_LOWER_BREAKS, REAR_LOWER_COEFFS, z))
    if z >= 1.985: return max(0., ev(REAR_UPPER_BREAKS, REAR_UPPER_COEFFS, z))
    return 0.

def front(z): return ev(FRONT_BREAKS, FRONT_COEFFS, z)

print("TAIL_LOW", [(z, round(rear(z), 3)) for z in (.330, .340, .350, .370, .402, .444, .494, .600, .800, .900)])
print("TAIL_WALL", [(z, round(rear(z), 4)) for z in (.900, .930, 1.0, 1.5, 1.985)])
print("TAIL_UP", [(z, round(rear(z), 3)) for z in (2.03, 2.13, 2.23, 2.32, 2.395, 2.452, 2.460, 2.465, 2.470)])
print("NOSE_UP", [(z, round(front(z), 3)) for z in (2.465, 2.435, 2.370, 2.330, 2.220, 2.095, 1.985, 1.850, 1.670, 1.450, 1.200, .985, .900, .800, .747)])
print("NOSE_LOW", [(z, round(front(z), 3)) for z in (.747, .700, .600, .500, .420, .360, .340, .330)])
print("ROOF", round(rear(2.470), 3), round(front(2.470), 3), "FLOOR", round(rear(.330), 3), round(front(.330), 3))
print("PEAK", max((round(front(z), 4), round(z, 4)) for z in np.linspace(.72, .77, 501)))
