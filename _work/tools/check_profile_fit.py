import sys, bpy
sys.path.insert(0, r'D:\7Art\shptz\_work\build')
from wolf_common import x_rear_prof, x_front_prof, Z_BOTTOM, Z_TOP
rows = [(50,172,672),(54,141,681),(66,127,710),(86,102,734),(110,83,753),(146,67,770),(194,65,782),
        (254,63,797),(302,63,809),(350,63,821),(398,63,833),(410,63,835),(434,64,844),(458,67,847),
        (470,71,847),(482,75,847),(494,82,845),(506,90,842),(518,100,837),(532,116,830),(544,136,820),(550,148,815),
        (556,166,809),(562,185,800),(568,219,790),(574,253,774),(580,272,762),(586,280,740)]
print('py    z     Lpx  Rpx   target_xr target_xf   ours_xr ours_xf   dR    dF')
for py,L,R in rows:
    z=.33+(584-py)*.003985
    xr_t=(L-63)*.003954; xf_t=(R-63)*.003954
    if z<Z_BOTTOM or z>Z_TOP: continue
    xr=x_rear_prof(z); xf=x_front_prof(z)
    print(f'{py:4d} {z:5.3f} {L:4d} {R:4d}   {xr_t:7.3f} {xf_t:7.3f}    {xr:7.3f} {xf:7.3f}  {xr-xr_t:+.3f} {xf-xf_t:+.3f}')
