"""Common helpers and materials for the Shpitz WOLF 3D model.

Coordinate system (metres):
    X : rear (0) -> front / tow hitch (+4.34)
    Y : trailer left (+1.0) / right (-1.0, entry door side)
    Z : ground (0) -> up
"""
from __future__ import annotations

import math
import random
from math import sin, cos, pi, radians, sqrt, atan2
from pathlib import Path
from typing import Callable, Iterable, Sequence

import bmesh
import bpy
from mathutils import Matrix, Vector


ROOT = Path(r"D:\7Art\shptz")
WORK = ROOT / "_work"
TEXTURES = WORK / "textures"
FONTS = Path(r"C:\Windows\Fonts")

# ---------------------------------------------------------------------------
# Main dimensions (metres, derived from size.png / size_width.png and Petsun)
# ---------------------------------------------------------------------------
L_BODY = 3.100
W_BODY = 2.000
H_BODY = 2.140
Z_BOTTOM = 0.330
Z_TOP = Z_BOTTOM + H_BODY  # 2.470
ZC = 1.400
H_MID = 1.070
# Sides are flat vertical planes at y = +/- W_BODY/2.  They meet the roof,
# floor, front and rear at crisp 90-degree edges (no fillets).  Only the
# roof/floor-to-front/rear contours are blended, following the side profile.

WHEEL_X = 1.385
WHEEL_Z = 0.334
WHEEL_Y = 0.860
TIRE_R = 0.334
TIRE_W = 0.205
ARCH_CUT_R = 0.400

TOTAL_LENGTH = 4.340
TOTAL_HEIGHT = 2.640

# Feature centres / sizes
# Window sizes are specified by the customer as the convex/visible part;
# a 20 mm black trim is added on every side, so the overall outer frame is
# (nominal + 40 mm).  w/h below are the OVERALL outer sizes incl. the trim.
SIDE_WIN_R = dict(cx=0.720, cz=1.740, w=0.740, h=0.440, r=0.085)   # nominal 700 x 400; lowered 10 cm
SIDE_WIN_L = dict(cx=0.760, cz=1.740, w=0.740, h=0.440, r=0.085)   # nominal 700 x 400; same height as right
FRONT_WIN_L = dict(cx=2.360, cz=1.990, w=0.340, h=0.540, r=0.065) # nominal 300 x 500 (shower, left)
# The front face is convex: pushing the frame depth along the surface normal
# adds ~10.5 mm to the projected height.  Construction size 0.3795 at
# cz=1.877 therefore gives the specified overall 640 x 390 mm in world space,
# centred at z=1.880.
# Moved 220 mm towards the right/door side (y=-1), then back from that edge:
# turn 44 put cy=-0.600 (80 mm gap), turn 50 moved it another 20 mm to
# cy=-0.580: outer frame y -0.900..-0.260, leaving 100 mm to the body side.
FRONT_WIN = dict(cy=-0.580, cz=1.777, w=0.640, h=0.3795, r=0.070)  # overall 640 x 390 (nominal 600 x 350); lowered 10 cm
REAR_WIN = dict(cy=0.000, cz=1.595, w=1.240, h=0.440, r=0.110)     # nominal 1200 x 400; raised 10 cm, under rear seam
DOOR = dict(cx=2.060, cz=1.430, w=0.600, h=1.770, r=0.082)
# Turn 45: raised utility hatch widened 50 mm to the nose only; the rear/left
# edge stays at x=2.410 and the hinge line moves with the new front edge.
HATCH_R = dict(cx=2.675, cz=0.860, w=0.530, h=0.550, r=0.095)
# Turn 48: left hatch keeps the right-hatch size (530 x 550, R95) and is centred
# under the vertical left window FRONT_WIN_L (cx=2.360); z centre stays 0.935.
HATCH_L = dict(cx=2.360, cz=0.935, w=0.530, h=0.550, r=0.095)


def clamp(x: float, a: float = 0.0, b: float = 1.0) -> float:
    return max(a, min(b, x))


def smoothstep(x: float) -> float:
    x = clamp(x)
    return x * x * (3.0 - 2.0 * x)


def lerp(a, b, t):
    return a + (b - a) * t


def srgb(hex_color: str, alpha: float = 1.0):
    """sRGB hex -> linear RGBA."""
    h = hex_color.strip("#")
    vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = []
    for c in vals:
        lin.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (lin[0], lin[1], lin[2], alpha)


# ---------------------------------------------------------------------------
# Body surface math — SMOOTH SIDE PROFILE (C2 cubic splines, no ripples)
# ---------------------------------------------------------------------------
# The body is the side silhouette extruded across the full 2000 mm width:
# flat vertical sides; 90-degree joints with roof / floor / front / rear.
# Only the roof and floor lines roll smoothly into the swept nose and tail.
#
# The silhouette follows the customer's new side drawing (user_side_profile_new.png).
# The first fit went through 60-70 pixel-traced PCHIP knots; that preserved the
# outline but left ripples in d2x/dz2 (visible waviness along the shallow nose
# and tail arcs and in the black perimeter trim).  The curve is now a C2 cubic
# smoothing spline (sigma = 6 mm; anchors protected) stored as exact cubic
# polynomial pieces in profile_smooth_data.py.  It is wave-free, C2-continuous
# and keeps the key anchors of the drawing:
#   * tall vertical tail wall    x = 0        for z 0.930 .. 1.985
#   * flat roof                  z = 2.470    for x 1.193 .. 2.325
#   * short flat floor           z = 0.330    for x 0.989 .. 2.724
#   * swept nose foremost point  x = 3.100    at z ~ 0.747
# Deviation from the raw pixel trace: rms 3.4 mm rear / 4.2 mm front,
# max 11.9 / 11.6 mm (intentional: removes the trace noise, not the shape).
# Regenerate tables with _work/tools/make_smooth_profile_tables.py.
# ---------------------------------------------------------------------------
from profile_smooth_data import (REAR_LOWER_BREAKS, REAR_LOWER_COEFFS,
                                 REAR_UPPER_BREAKS, REAR_UPPER_COEFFS,
                                 FRONT_BREAKS, FRONT_COEFFS)

_TAIL_LO, _TAIL_HI = 0.930, 1.985
_PROFILE_RL = (REAR_LOWER_BREAKS, REAR_LOWER_COEFFS)
_PROFILE_RU = (REAR_UPPER_BREAKS, REAR_UPPER_COEFFS)
_PROFILE_F = (FRONT_BREAKS, FRONT_COEFFS)


def _pp_eval(poly, z: float) -> float:
    """Evaluate a scipy PPoly-style cubic table: c[0]*t^3+c[1]*t^2+c[2]*t+c[3]."""
    import bisect
    br, c = poly
    if z <= br[0]:
        z = br[0]
    elif z >= br[-1]:
        z = br[-1]
    i = bisect.bisect_right(br, z) - 1
    if i >= len(br) - 1:
        i = len(br) - 2
    t = z - br[i]
    return float(((c[0, i] * t + c[1, i]) * t + c[2, i]) * t + c[3, i])


def x_rear_prof(z: float) -> float:
    if z <= _TAIL_LO:
        return max(0.0, _pp_eval(_PROFILE_RL, max(z, Z_BOTTOM)))
    if z >= _TAIL_HI:
        return max(0.0, _pp_eval(_PROFILE_RU, min(z, Z_TOP)))
    return 0.0


# Turn 51: the cubic table above approached the flat roof with x' != 0
# (about 39 deg vs the roof), which read as a step where the front wall meets
# the roof.  From the tangent join z0 upward the front contour is now a C2
# quintic z(t) in x, t = (x0 - x) / (x0 - xr), with matching value/slope/
# curvature at z0 and z(t) = Z_TOP, z'(1) = z''(1) = 0 at the roof.  This is
# tangent-continuous with both the old front curve and the flat roof.  The
# parameters are solved from the table at import so regenerating
# profile_smooth_data.py keeps the join consistent.
def _pp_eval_d1(poly, z: float) -> float:
    """First derivative dx/dz of a cubic PPoly-style table."""
    import bisect
    br, c = poly
    z = min(max(z, br[0]), br[-1])
    i = bisect.bisect_right(br, z) - 1
    if i >= len(br) - 1:
        i = len(br) - 2
    t = z - br[i]
    return float((3.0 * c[0, i] * t + 2.0 * c[1, i]) * t + c[2, i])


def _pp_eval_d2(poly, z: float) -> float:
    """Second derivative d2x/dz2 of a cubic PPoly-style table."""
    import bisect
    br, c = poly
    z = min(max(z, br[0]), br[-1])
    i = bisect.bisect_right(br, z) - 1
    if i >= len(br) - 1:
        i = len(br) - 2
    t = z - br[i]
    return float(6.0 * c[0, i] * t + 2.0 * c[1, i])


def _solve_front_roof_blend():
    """C2 front-wall -> roof blend (value, x0, xr, L, quintic coefficients)."""
    import math
    zt = Z_TOP
    xr = _pp_eval(_PROFILE_F, zt)

    def match(z):
        # Tangency condition for a circle touching the roof at (xr, 2.47):
        # q = h (sqrt(1 + k^2) - k), q = Z_TOP - z, h = x(z) - xr,
        # k = |dx/dz|.  Its root is where the old curve and the roof tangent
        # can be joined smoothly; we start the C2 blend there.
        dx = _pp_eval_d1(_PROFILE_F, z)
        q = zt - z
        h = _pp_eval(_PROFILE_F, z) - xr
        k = abs(dx)
        return q - h * (math.sqrt(1.0 + k * k) - k)

    lo, hi = 2.30, 2.46
    for _ in range(80):
        mid = 0.5 * (lo + hi)
        if match(lo) * match(mid) <= 0.0:
            hi = mid
        else:
            lo = mid
    z0 = 0.5 * (lo + hi)
    x0 = _pp_eval(_PROFILE_F, z0)
    length = x0 - xr
    dx0 = _pp_eval_d1(_PROFILE_F, z0)
    d2x0 = _pp_eval_d2(_PROFILE_F, z0)
    # z(t) = a0 + a1 t + ... + a5 t^5; t=0 at the join, t=1 at the roof.
    a0 = z0
    a1 = -length / dx0
    # Match the old curve's curvature in the z(x) parameterisation:
    # z_xx = -x_zz / x_z^3, and z_tt = z_xx * L^2.
    a2 = -0.5 * length * length * d2x0 / (dx0 ** 3)
    # Remaining coefficients from z(1)=Z_TOP, z'(1)=0, z''(1)=0.
    rhs0, rhs1, rhs2 = zt - a0 - a1 - a2, -a1 - 2.0 * a2, -2.0 * a2
    # Solve [1 1 1; 3 4 5; 6 12 20] * [a3 a4 a5]^T = [rhs0 rhs1 rhs2]^T.
    a5 = 6.0 * rhs0 - 3.0 * rhs1 + 0.5 * rhs2
    a4 = 7.0 * rhs1 - 15.0 * rhs0 - rhs2
    a3 = 10.0 * rhs0 - 4.0 * rhs1 + 0.5 * rhs2
    return z0, x0, xr, length, (a0, a1, a2, a3, a4, a5)


FRONT_ROOF_Z0, FRONT_ROOF_X0, FRONT_ROOF_XR, FRONT_ROOF_L, _FRONT_ROOF_A = _solve_front_roof_blend()


def front_roof_z(t: float) -> float:
    a0, a1, a2, a3, a4, a5 = _FRONT_ROOF_A
    return ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t + a0


def front_roof_blend(t: float) -> tuple[float, float]:
    """(x, z) on the turn-51 C2 front-roof shoulder; t=0 join, t=1 roof."""
    return FRONT_ROOF_X0 - FRONT_ROOF_L * t, front_roof_z(t)


def _front_roof_x(z: float) -> float:
    """Invert the monotonic quintic z(t) on the roof shoulder."""
    if z >= Z_TOP:
        return FRONT_ROOF_XR
    lo, hi = 0.0, 1.0
    for _ in range(56):
        mid = 0.5 * (lo + hi)
        if front_roof_z(mid) < z:
            lo = mid
        else:
            hi = mid
    return FRONT_ROOF_X0 - FRONT_ROOF_L * 0.5 * (lo + hi)


def x_front_prof(z: float) -> float:
    zz = min(max(z, Z_BOTTOM), Z_TOP)
    if zz > FRONT_ROOF_Z0:
        return _front_roof_x(zz)
    return _pp_eval(_PROFILE_F, zz)


def side_y(x: float, z: float) -> float:
    """Half-width of the body side at (x, z): a flat vertical plane at +/-1000 mm."""
    zz = clamp(z, Z_BOTTOM, Z_TOP)
    if x_rear_prof(zz) - 1e-4 <= x <= x_front_prof(zz) + 1e-4:
        return W_BODY / 2.0
    return 0.0


def front_surface_x(y: float, z: float) -> float:
    """World x of the swept front face at height z (straight across the width)."""
    return x_front_prof(clamp(z, Z_BOTTOM + 1e-4, Z_TOP - 1e-4))


def rear_surface_x(y: float, z: float) -> float:
    """World x of the rounded rear face at height z (straight across the width)."""
    return x_rear_prof(clamp(z, Z_BOTTOM + 1e-4, Z_TOP - 1e-4))


def front_normal(y: float, z: float) -> Vector:
    z = clamp(z, Z_BOTTOM + 0.003, Z_TOP - 0.003)
    h = 0.0018
    fz = (front_surface_x(y, z + h) - front_surface_x(y, z - h)) / (2 * h)
    n = Vector((1.0, 0.0, -fz))
    if n.x < 0:
        n = -n
    return n.normalized()


def rear_normal(y: float, z: float) -> Vector:
    z = clamp(z, Z_BOTTOM + 0.003, Z_TOP - 0.003)
    h = 0.0018
    fz = (rear_surface_x(y, z + h) - rear_surface_x(y, z - h)) / (2 * h)
    n = Vector((-1.0, 0.0, fz))
    if n.x > 0:
        n = -n
    return n.normalized()


# ---------------------------------------------------------------------------
# Blender collections / naming
# ---------------------------------------------------------------------------
def get_collection(name: str, parent=None):
    coll = bpy.data.collections.get(name)
    if coll is None:
        coll = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(coll)
    return coll


def link_obj(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


def deselect_all():
    for o in bpy.context.selected_objects:
        o.select_set(False)


def set_active(obj):
    deselect_all()
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    return obj


def apply_modifier(obj, mod):
    set_active(obj)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def shade_smooth(obj, auto_angle: float | None = None):
    for p in obj.data.polygons:
        p.use_smooth = True
    if auto_angle is not None:
        try:
            bpy.context.view_layer.objects.active = obj
            obj.select_set(True)
            bpy.ops.object.shade_smooth_by_angle(angle=auto_angle)
        except Exception:
            pass
    return obj


def add_bevel(obj, width=0.008, segments=2, angle_deg: float = 35.0, harden: bool = True):
    if width <= 0:
        return obj
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = radians(angle_deg)
    mod.use_clamp_overlap = True
    try:
        mod.harden_normals = harden
        mod.miter_outer = "MITER_ARC"
    except Exception:
        pass
    apply_modifier(obj, mod)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def add_weighted_normals(obj, weight: int = 50):
    try:
        mod = obj.modifiers.new("WeightedNormals", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
        mod.weight = weight
        mod.mode = "FACE_AREA"
        apply_modifier(obj, mod)
    except Exception:
        pass
    return obj


def recalc_normals(obj):
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    me.update()
    return obj


def new_mesh_obj(name, verts, faces, coll, mat=None, smooth=True, uvs=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    mesh.validate(verbose=False)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if mat is not None:
        mesh.materials.append(mat)
    if uvs is not None:
        layer = mesh.uv_layers.new(name="UVMap")
        # uvs is per-vertex list of (u,v)
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                layer.data[li].uv = uvs[vi]
    for p in mesh.polygons:
        p.use_smooth = smooth
    return obj


# ---------------------------------------------------------------------------
# 2D rounded rectangle helpers
# ---------------------------------------------------------------------------
def rounded_rect_contour(w: float, h: float, r: float, seg: int = 8, cu: float = 0.0, cv: float = 0.0):
    """CCW rounded rectangle contour, starting near the right-middle corner area."""
    w = abs(w)
    h = abs(h)
    r = max(0.0, min(r, w / 2 - 1e-6, h / 2 - 1e-6))
    if r < 1e-7:
        return [(cu + w / 2, cv - h / 2), (cu + w / 2, cv + h / 2),
                (cu - w / 2, cv + h / 2), (cu - w / 2, cv - h / 2)]
    corners = [
        (w / 2 - r, h / 2 - r, 0.0, 90.0),      # top-right
        (-w / 2 + r, h / 2 - r, 90.0, 180.0),   # top-left
        (-w / 2 + r, -h / 2 + r, 180.0, 270.0), # bottom-left
        (w / 2 - r, -h / 2 + r, 270.0, 360.0),  # bottom-right
    ]
    pts = []
    for cx, cy, a0, a1 in corners:
        for i in range(seg + 1):
            a = radians(a0 + (a1 - a0) * i / seg)
            pts.append((cu + cx + r * cos(a), cv + cy + r * sin(a)))
    return pts


def closed_profile(profile: Sequence[tuple[float, float]], segments: int = 8):
    """Resample a closed 2D polygon (list of points) into a contour for sweeping."""
    return list(profile)


# ---------------------------------------------------------------------------
# Primitive builders
# ---------------------------------------------------------------------------
def cube_obj(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, coll=None, bevel=0.0, segs=2,
             smooth=None, auto_angle=None):
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if mat is not None:
        me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = bool(smooth) if smooth is not None else (bevel > 0)
    if bevel > 0:
        add_bevel(obj, bevel, segs)
        add_weighted_normals(obj)
    return obj


def cylinder_obj(name, radius, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, coll=None,
                 vertices=48, bevel=0.0, segs=2, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=vertices,
                          radius1=radius, radius2=radius, depth=depth)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if mat is not None:
        me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = smooth
    if bevel > 0:
        add_bevel(obj, bevel, segs, angle_deg=45)
        add_weighted_normals(obj)
    return obj


def sphere_obj(name, radius, loc=(0, 0, 0), mat=None, coll=None, segments=32, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    link_obj(obj, coll or bpy.context.scene.collection)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def torus_obj(name, major_radius, minor_radius, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, coll=None,
              major_segments=64, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_segments=major_segments, minor_segments=minor_segments,
                                     major_radius=major_radius, minor_radius=minor_radius, location=loc,
                                     rotation=rot)
    obj = bpy.context.object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    link_obj(obj, coll or bpy.context.scene.collection)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def lathe_obj(name, profile, origin, axis, mat, coll, segments=48, smooth=True, start_angle=0.0, end_angle=2 * pi,
              closed_profile=True):
    """Revolve a (radius, axial) profile around an axis.

    profile: sequence of (r, h).  h is measured along `axis` (positive = outward).
    The profile should be a closed loop for a solid ring, or simply list the cross-section.
    """
    origin = Vector(origin)
    axis = Vector(axis).normalized()
    if abs(axis.z) < 0.9:
        ref = Vector((0, 0, 1))
    else:
        ref = Vector((1, 0, 0))
    e1 = axis.cross(ref).normalized()
    e2 = axis.cross(e1).normalized()
    # make frame right-handed: e1 x e2 = axis
    if e1.cross(e2).dot(axis) < 0:
        e2 = -e2
    n = len(profile)
    full = abs((end_angle - start_angle) - 2 * pi) < 1e-6
    nseg = segments
    nang = nseg if full else nseg + 1
    verts = []
    for i in range(nang):
        a = start_angle + (end_angle - start_angle) * i / nseg
        ca, sa = cos(a), sin(a)
        for r, h in profile:
            p = origin + (e1 * (ca * r) + e2 * (sa * r)) + axis * h
            verts.append(tuple(p))
    faces = []
    for i in range(nseg if not full else nseg):
        ni = (i + 1) % nang if full else i + 1
        if not full and ni >= nang:
            break
        for j in range(n):
            nj = (j + 1) % n
            a0 = i * n + j
            a1 = i * n + nj
            b0 = ni * n + j
            b1 = ni * n + nj
            faces.append((a0, a1, b1, b0))
    obj = new_mesh_obj(name, verts, faces, coll, mat=mat, smooth=smooth)
    if closed_profile:
        recalc_normals(obj)
    return obj


def sweep_profile(name, path, profile, mat, coll, closed=False, scale=None, smooth=True, cap=True):
    """Sweep a closed 2D profile along a 3D polyline using parallel transport frames.

    profile: list of (n, b) offsets relative to the path point, where n is along the
    transported normal and b along binormal.
    """
    pts = [Vector(p) for p in path]
    n = len(pts)
    if n < 2:
        raise ValueError("path too short")
    tangents = []
    for i in range(n):
        if closed:
            t = pts[(i + 1) % n] - pts[(i - 1) % n]
        elif i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tangents.append(t.normalized())
    # initial frame
    t0 = tangents[0]
    ref = Vector((0, 0, 1)) if abs(t0.z) < 0.9 else Vector((1, 0, 0))
    nrm = t0.cross(ref)
    if nrm.length < 1e-6:
        nrm = Vector((1, 0, 0))
    nrm.normalize()
    normals = [nrm]
    for i in range(1, n):
        t_prev, t_cur = tangents[i - 1], tangents[i]
        axis = t_prev.cross(t_cur)
        if axis.length < 1e-8:
            normals.append(normals[-1])
        else:
            axis.normalize()
            ang = t_prev.angle(t_cur)
            q = Matrix.Rotation(ang, 3, axis)
            v = (q @ normals[-1])
            v = (v - t_cur * v.dot(t_cur)).normalized()
            normals.append(v)
    # if closed, spread the closure twist a little
    if closed:
        t_prev, t_cur = tangents[-1], tangents[0]
        axis = t_prev.cross(t_cur)
        if axis.length >= 1e-8:
            ang = t_prev.angle(t_cur)
            q = Matrix.Rotation(ang, 3, axis)
            n_end = (q @ normals[-1])
            n_end = (n_end - t_cur * n_end.dot(t_cur)).normalized()
        else:
            n_end = normals[-1]
        # distribute residual angle around the loop
        resid = n_end.angle(normals[0]) if n_end.length > 0 else 0.0
        if resid > 1e-6 and axis.length > 1e-8:
            # signed angle between projected vectors
            v0 = (normals[0] - tangents[0] * normals[0].dot(tangents[0])).normalized()
            v1 = (n_end - tangents[0] * n_end.dot(tangents[0])).normalized()
            signed = v0.angle(v1)
            if v0.cross(v1).dot(tangents[0]) < 0:
                signed = -signed
            for i in range(1, n):
                q = Matrix.Rotation(signed * i / n, 3, tangents[i])
                normals[i] = (q @ normals[i]).normalized()
    m = len(profile)
    verts = []
    for i in range(n):
        t = tangents[i]
        nn = (normals[i] - t * normals[i].dot(t)).normalized()
        bb = t.cross(nn).normalized()
        s = 1.0 if scale is None else (scale[i] if isinstance(scale, (list, tuple)) else scale)
        for (pn, pb) in profile:
            verts.append(tuple(pts[i] + nn * (pn * s) + bb * (pb * s)))
    faces = []
    rings = n if closed else n - 1
    for i in range(rings):
        ni = (i + 1) % n
        for j in range(m):
            nj = (j + 1) % m
            faces.append((i * m + j, i * m + nj, ni * m + nj, ni * m + j))
    if not closed and cap:
        faces.append(tuple(reversed(range(m))))
        faces.append(tuple((n - 1) * m + j for j in range(m)))
    obj = new_mesh_obj(name, verts, faces, coll, mat=mat, smooth=smooth)
    if closed or cap:
        recalc_normals(obj)
    return obj


def circle_profile(radius: float, sides: int = 12):
    return [(radius * cos(2 * pi * i / sides), radius * sin(2 * pi * i / sides)) for i in range(sides)]


def sweep_tube(name, path, radius, mat, coll, sides=12, closed=False, caps=True, smooth=True):
    return sweep_profile(name, path, circle_profile(radius, sides), mat, coll, closed=closed, cap=caps, smooth=smooth)


def rounded_profile(width: float, height: float, r: float, seg: int = 4):
    return rounded_rect_contour(width, height, r, seg=seg)


# ---------------------------------------------------------------------------
# Surface-mapped builders (windows, hatches, panels, labels)
# ---------------------------------------------------------------------------
def make_ring_solid(name, outer_uv, inner_uv, mapper: Callable, d_back, d_front, mat, coll,
                    bevel=0.0, bevel_segs=2, auto_angle=None):
    """A closed ring obtained by sweeping matching outer/inner 2D contours in depth."""
    n = len(outer_uv)
    assert len(inner_uv) == n
    verts = []
    idx = {}
    for layer, d in enumerate((d_back, d_front)):
        for contour, kind in ((outer_uv, "o"), (inner_uv, "i")):
            for (u, v) in contour:
                idx[(layer, kind, len(verts))] = None
                verts.append(tuple(mapper(u, v, d)))
    # index blocks: back outer [0..n), back inner [n..2n), front outer [2n..3n), front inner [3n..4n)
    bo = 0
    bi = n
    fo = 2 * n
    fi = 3 * n
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((fo + i, fo + j, fi + j, fi + i))       # front annulus
        faces.append((bo + j, bo + i, bi + i, bi + j))       # back annulus
        faces.append((bo + i, bo + j, fo + j, fo + i))       # outer wall
        faces.append((bi + j, bi + i, fi + i, fi + j))       # inner wall
    obj = new_mesh_obj(name, verts, faces, coll, mat=mat, smooth=True)
    recalc_normals(obj)
    if bevel > 0:
        add_bevel(obj, bevel, bevel_segs, angle_deg=45)
        add_weighted_normals(obj)
    elif auto_angle is not None:
        shade_smooth(obj, auto_angle)
    return obj


def make_prism_solid(name, contour_uv, mapper: Callable, d_back, d_front, mat, coll,
                     rings=(0.0, 0.36, 0.68, 1.0), bevel=0.0, bevel_segs=2, center_uv=None):
    """A closed rounded prism with subdivided front/back surfaces (conforms to curved maps)."""
    n = len(contour_uv)
    cu, cv = center_uv if center_uv is not None else (0.0, 0.0)
    # normalize contour to be around center; rings are scales around centre.
    rel = [(u - cu, v - cv) for u, v in contour_uv]
    if rings is None:
        rings = (0.0, 0.5, 1.0)
    rings = list(rings)
    if rings[0] != 0.0:
        rings = [0.0] + rings
    if abs(rings[-1] - 1.0) > 1e-6:
        rings.append(1.0)
    # index of vertices: for each layer (front/back): rings except 0 (which is a single centre vertex)
    def add_layer(d, is_front):
        vs = []
        indices = []
        cidx = len(vs)
        vs.append(tuple(mapper(cu, cv, d)))
        for r in rings[1:]:
            ring_idx = []
            for u, v in rel:
                ring_idx.append(len(vs))
                vs.append(tuple(mapper(cu + u * r, cv + v * r, d)))
            indices.append(ring_idx)
        return vs, cidx, indices

    fv, fc, fi = add_layer(d_front, True)
    bv, bc, bi = add_layer(d_back, False)
    nv = len(fv)
    verts = fv + bv
    # faces
    faces = []
    # front fan / quads
    for k, ring in enumerate(fi):
        for i in range(n):
            j = (i + 1) % n
            if k == 0:
                faces.append((fc, ring[i], ring[j]))
            else:
                prev = fi[k - 1]
                faces.append((prev[i], ring[i], ring[j], prev[j]))
    # back fan / quads (reverse)
    for k, ring in enumerate(bi):
        for i in range(n):
            j = (i + 1) % n
            if k == 0:
                faces.append((bc + nv, ring[j] + nv, ring[i] + nv))
            else:
                prev = bi[k - 1]
                faces.append((prev[j] + nv, ring[j] + nv, ring[i] + nv, prev[i] + nv))
    # outer wall connecting last ring of front and back
    fo = fi[-1]
    bo = bi[-1]
    for i in range(n):
        j = (i + 1) % n
        faces.append((fo[i], bo[i] + nv, bo[j] + nv, fo[j]))
    obj = new_mesh_obj(name, verts, faces, coll, mat=mat, smooth=True)
    recalc_normals(obj)
    if bevel > 0:
        add_bevel(obj, bevel, bevel_segs, angle_deg=50)
        add_weighted_normals(obj)
    return obj


def make_surface_panel(name, center_uv, w, h, r, mapper, d_back, d_front, mat, coll,
                       seg=8, rings=(0.0, 0.40, 0.72, 1.0), bevel=0.0, bevel_segs=2):
    contour = rounded_rect_contour(w, h, r, seg=seg)
    return make_prism_solid(name, contour, mapper, d_back, d_front, mat, coll,
                            rings=rings, bevel=bevel, bevel_segs=bevel_segs, center_uv=(0, 0))


def make_surface_ring(name, center_uv, w, h, r, fw, mapper, d_back, d_front, mat, coll,
                      bevel=0.0, seg=8, bevel_segs=2, inner_w=None, inner_h=None, inner_r=None):
    outer = rounded_rect_contour(w, h, r, seg=seg)
    if inner_w is None:
        inner_w = w - 2 * fw
    if inner_h is None:
        inner_h = h - 2 * fw
    if inner_r is None:
        inner_r = max(r - fw, 0.004)
    inner = rounded_rect_contour(inner_w, inner_h, inner_r, seg=seg)
    return make_ring_solid(name, outer, inner, mapper, d_back, d_front, mat, coll, bevel=bevel,
                           bevel_segs=bevel_segs)


# ---------------------------------------------------------------------------
# Text helpers
# ---------------------------------------------------------------------------
def _make_text_curve(name, text, font_file, size, extrude, bevel, spacing, align_x="CENTER", align_y="CENTER",
                     resolution=6, offset=0.0):
    cu = bpy.data.curves.new(name + "_curve", "FONT")
    cu.body = text
    font_path = str(FONTS / font_file) if not Path(font_file).is_absolute() else font_file
    try:
        cu.font = bpy.data.fonts.load(font_path, check_existing=True)
    except Exception:
        pass
    cu.size = size
    cu.align_x = align_x
    cu.align_y = align_y
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 2 if bevel > 1e-5 else 0
    cu.space_character = spacing
    cu.offset = offset
    cu.resolution_u = resolution
    obj = bpy.data.objects.new(name + "_txt", cu)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def text_mesh_at_origin(name, text, font_file, size, extrude=0.003, bevel=0.0008, spacing=1.0, offset=0.0,
                        align_x="CENTER", align_y="CENTER"):
    obj = _make_text_curve(name, text, font_file, size, extrude, bevel, spacing, align_x, align_y, offset=offset)
    set_active(obj)
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.object
    obj.name = name
    # origin already at world origin; geometry is in XY plane, extruded along Z
    return obj


def text_on_surface(name, text, font_file, size, mapper, center_u, center_v, depth, mat, coll,
                    extrude=0.003, bevel=0.0008, spacing=1.0, offset=0.0, align_x="CENTER", align_y="CENTER",
                    flat_depth=None):
    """Create 3D text and remap its vertices onto a surface mapper.

    mapper(u, v, d) -> world coordinate; local text plane: x=u, y=v, z=d (outward).
    """
    obj = text_mesh_at_origin(name, text, font_file, size, extrude, bevel, spacing, offset, align_x, align_y)
    me = obj.data
    for v in me.vertices:
        old = v.co.copy()
        # text mesh is in XY plane with extrusion along Z
        v.co = mapper(center_u + old.x, center_v + old.y, depth + old.z)
    me.update()
    # normals follow mapped geometry; winding was generated for local plane and maps are right-handed.
    if mat is not None:
        me.materials.append(mat)
    link_obj(obj, coll)
    for p in me.polygons:
        p.use_smooth = True
    return obj


def convert_to_mesh_and_join(objs, name, coll, mat=None):
    """Convert texts / curves to mesh, join, link into coll."""
    deselect_all()
    meshes = []
    for o in objs:
        if o.type != "MESH":
            set_active(o)
            bpy.ops.object.convert(target="MESH")
            o = bpy.context.object
        meshes.append(o)
    deselect_all()
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    link_obj(obj, coll)
    if mat and not obj.data.materials:
        obj.data.materials.append(mat)
    return obj


# ---------------------------------------------------------------------------
# Materials
# ---------------------------------------------------------------------------
MATS = {}


def _mat_nodes(name, base_hex=None, metallic=0.0, roughness=0.4, coat=0.0, coat_roughness=0.03,
               emission_hex=None, emission_strength=0.0, alpha=1.0, transmission=0.0, ior=1.45,
               specular=0.5, sheen=0.0, texture=None, texture_roughness=None, tex_scale=None):
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (500, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (160, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    col = srgb(base_hex) if isinstance(base_hex, str) else (base_hex or (0.8, 0.8, 0.8, 1.0))
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["IOR"].default_value = ior
    bsdf.inputs["Alpha"].default_value = alpha
    try:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    except Exception:
        try:
            bsdf.inputs["Specular"].default_value = specular
        except Exception:
            pass
    try:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    except Exception:
        pass
    try:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    except Exception:
        pass
    try:
        bsdf.inputs["Sheen Weight"].default_value = sheen
        bsdf.inputs["Sheen Roughness"].default_value = 0.6
    except Exception:
        pass
    if emission_hex:
        em = srgb(emission_hex) if isinstance(emission_hex, str) else emission_hex
        try:
            bsdf.inputs["Emission Color"].default_value = em
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        except Exception:
            pass
    if texture is not None:
        path = Path(texture)
        if path.exists():
            img = bpy.data.images.load(str(path), check_existing=True)
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            tex.interpolation = "Linear"
            tex.location = (-200, 120)
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        else:
            print("WARNING missing texture", path)
    if mat.blend_method is not None:
        try:
            mat.blend_method = "CLIP" if alpha < 1 else "OPAQUE"
        except Exception:
            pass
    if alpha < 1:
        try:
            mat.surface_render_method = "DITHERED"
        except Exception:
            pass
    MATS[name] = mat
    mat.diffuse_color = col
    return mat


def build_materials():
    """Create all shared materials once."""
    M = MATS
    # painted / gelcoat body
    M["Body_Gelcoat"] = _mat_nodes("Body_Gelcoat", "#e6e2da", metallic=0.0, roughness=0.27, coat=0.35,
                                    coat_roughness=0.08, specular=0.5)
    M["Body_PanelWhite"] = _mat_nodes("Body_PanelWhite", "#eae7e1", metallic=0.0, roughness=0.30, coat=0.25,
                                       coat_roughness=0.10, specular=0.5)
    M["Body_DoorWhite"] = _mat_nodes("Body_DoorWhite", "#e8e5de", metallic=0.0, roughness=0.31, coat=0.28,
                                     coat_roughness=0.10, specular=0.5)
    # Fixed white trim: never repainted or decorated by a livery theme.
    M["EntryDoorFrame_White"] = _mat_nodes("EntryDoorFrame_White", "#eae7e1", metallic=0.0, roughness=0.30, coat=0.25,
                                           coat_roughness=0.10, specular=0.5)
    M["Body_Seam"] = _mat_nodes("Body_Seam", "#b9b4aa", metallic=0.0, roughness=0.55)
    M["Body_WolfEmboss"] = _mat_nodes("Body_WolfEmboss", "#fffdf8", metallic=0.0, roughness=0.16, coat=0.55,
                                      coat_roughness=0.06)
    M["Body_EmbossShadow"] = _mat_nodes("Body_EmbossShadow", "#5f584c", metallic=0.0, roughness=0.62)
    M["Body_Label"] = _mat_nodes("Body_Label", "#e2dfd6", metallic=0.0, roughness=0.45)
    # Turn-40 right-flank fittings: fixed white trim stays theme-neutral;
    # only the folding-table lid is a dedicated paint surface (tinted + art).
    M["RightTrim_White"] = _mat_nodes("RightTrim_White", "#eae7e1", metallic=0.0, roughness=0.30, coat=0.25,
                                      coat_roughness=0.10, specular=0.5)
    M["RightTrim_Leaf"] = _mat_nodes("RightTrim_Leaf", "#d7d6d2", metallic=0.0, roughness=0.38, coat=0.12,
                                     coat_roughness=0.15, specular=0.42)
    M["RightTrim_Seam"] = _mat_nodes("RightTrim_Seam", "#b9b4aa", metallic=0.0, roughness=0.55)
    M["TableLid_Theme"] = _mat_nodes("TableLid_Theme", "#e8e5de", metallic=0.0, roughness=0.38, coat=0.12,
                                     coat_roughness=0.15, specular=0.42)
    # glazing
    M["Glass_Tinted"] = _mat_nodes("Glass_Tinted", "#0c141c", metallic=0.35, roughness=0.045, coat=1.0,
                                   coat_roughness=0.025, specular=0.8, ior=1.52)
    M["Glass_RearPanorama"] = _mat_nodes("Glass_RearPanorama", "#0d161e", metallic=0.38, roughness=0.04, coat=1.0,
                                         coat_roughness=0.02, specular=0.85, ior=1.52)
    M["Glass_Roof"] = _mat_nodes("Glass_Roof", "#131c22", metallic=0.20, roughness=0.08, coat=0.8,
                                 coat_roughness=0.04)
    M["Rubber_Black"] = _mat_nodes("Rubber_Black", "#101112", metallic=0.0, roughness=0.56, specular=0.35)
    M["Plastic_BlackTrim"] = _mat_nodes("Plastic_BlackTrim", "#101213", metallic=0.0, roughness=0.33, coat=0.15,
                                        specular=0.45)
    M["Plastic_Charcoal"] = _mat_nodes("Plastic_Charcoal", "#1b1e20", metallic=0.0, roughness=0.42, specular=0.4)
    M["Rubber_Tire"] = _mat_nodes("Rubber_Tire", "#121314", metallic=0.0, roughness=0.78, specular=0.28)
    M["Rubber_Matte"] = _mat_nodes("Rubber_Matte", "#0c0d0e", metallic=0.0, roughness=0.88, specular=0.25)
    # metals
    M["Steel_Galvanized"] = _mat_nodes("Steel_Galvanized", "#aeb3b2", metallic=0.88, roughness=0.36)
    M["Steel_Galvanized_Dark"] = _mat_nodes("Steel_Galvanized_Dark", "#8c9292", metallic=0.86, roughness=0.42)
    M["Aluminum_Brushed"] = _mat_nodes("Aluminum_Brushed", "#b7babb", metallic=0.92, roughness=0.27)
    M["Aluminum_Satin"] = _mat_nodes("Aluminum_Satin", "#a9adae", metallic=0.88, roughness=0.34)
    M["Chrome"] = _mat_nodes("Chrome", "#e0e3e4", metallic=1.0, roughness=0.10)
    M["Chrome_Dull"] = _mat_nodes("Chrome_Dull", "#bfc3c4", metallic=0.95, roughness=0.20)
    M["Steel_Dark"] = _mat_nodes("Steel_Dark", "#3e4245", metallic=0.72, roughness=0.48)
    M["Steel_Black"] = _mat_nodes("Steel_Black", "#151719", metallic=0.65, roughness=0.42)
    M["Cast_Iron"] = _mat_nodes("Cast_Iron", "#2b2e30", metallic=0.55, roughness=0.55)
    M["Wheel_Silver"] = _mat_nodes("Wheel_Silver", "#a0a4a5", metallic=0.86, roughness=0.33, coat=0.25)
    M["Hubcap_Chrome"] = _mat_nodes("Hubcap_Chrome", "#c7cacb", metallic=0.92, roughness=0.19)
    # lights
    M["Lamp_Red"] = _mat_nodes("Lamp_Red", "#9d100b", metallic=0.0, roughness=0.12, coat=0.7, coat_roughness=0.05,
                               emission_hex="#d21810", emission_strength=0.35)
    M["Lamp_Amber"] = _mat_nodes("Lamp_Amber", "#e39112", metallic=0.0, roughness=0.13, coat=0.7,
                                 emission_hex="#ff9b12", emission_strength=0.32)
    # Turn 44: natural clear glass/plastic front marker lenses and reflex
    # reflectors.  Alpha-blended (glTF alphaMode BLEND), no self-emission; the
    # chrome bezel sits behind the lamp lens, and a fixed opaque reflective
    # backing sits behind the reflector lens/prism so artwork never shows
    # through and the reflectors read as clear plastic over a silver-white base.
    M["Lamp_ClearPlastic"] = _mat_nodes("Lamp_ClearPlastic", "#cbd8d4", metallic=0.0, roughness=0.11,
                                        coat=0.55, coat_roughness=0.04, alpha=0.46, specular=0.55)
    M["Reflector_ClearPlastic"] = _mat_nodes("Reflector_ClearPlastic", "#e1eae6", metallic=0.0, roughness=0.10,
                                             coat=0.45, coat_roughness=0.05, alpha=0.34, specular=0.55)
    M["Reflector_Backing"] = _mat_nodes("Reflector_Backing", "#e6ece9", metallic=0.35, roughness=0.24,
                                        coat=0.30, coat_roughness=0.08, specular=0.55)
    for _m in (M["Lamp_ClearPlastic"], M["Reflector_ClearPlastic"]):
        try:
            _m.blend_method = "BLEND"
        except Exception:
            pass
        try:
            _m.surface_render_method = "BLENDED"
        except Exception:
            pass
    M["Lamp_RedDeep"] = _mat_nodes("Lamp_RedDeep", "#5d0a08", metallic=0.0, roughness=0.16, coat=0.5,
                                   emission_hex="#b0120b", emission_strength=0.12)
    M["Reflector_Red"] = _mat_nodes("Reflector_Red", "#a50d0b", metallic=0.0, roughness=0.16, coat=0.6,
                                    emission_hex="#c71812", emission_strength=0.12)
    M["Reflector_Amber"] = _mat_nodes("Reflector_Amber", "#e59514", metallic=0.0, roughness=0.18, coat=0.5)
    M["LED_Warm"] = _mat_nodes("LED_Warm", "#f2e1b5", metallic=0.0, roughness=0.2,
                               emission_hex="#ffe4ae", emission_strength=3.0)
    M["LED_Red"] = _mat_nodes("LED_Red", "#c0100a", metallic=0.0, roughness=0.2,
                              emission_hex="#ff2016", emission_strength=1.2)
    # fabrics / soft goods
    M["Awning_Fabric"] = _mat_nodes("Awning_Fabric", "#505558", metallic=0.0, roughness=0.80, sheen=0.25, specular=0.28)
    M["Awning_Fabric_Dark"] = _mat_nodes("Awning_Fabric_Dark", "#292d30", metallic=0.0, roughness=0.82)
    M["Awning_Webbing"] = _mat_nodes("Awning_Webbing", "#282b2e", metallic=0.0, roughness=0.68)
    M["Strap_Grey"] = _mat_nodes("Strap_Grey", "#737679", metallic=0.0, roughness=0.60, sheen=0.2)
    M["UseRoof_Ink"] = _mat_nodes("UseRoof_Ink", "#202326", metallic=0.0, roughness=0.62)
    # misc colors
    M["Jack_Red"] = _mat_nodes("Jack_Red", "#8e3326", metallic=0.05, roughness=0.45)
    M["Cable_Black"] = _mat_nodes("Cable_Black", "#0e0f10", metallic=0.0, roughness=0.45)
    M["Warning_Orange"] = _mat_nodes("Warning_Orange", "#f2a20f", metallic=0.0, roughness=0.28, coat=0.4)
    M["PlatePlastic_White"] = _mat_nodes("PlatePlastic_White", "#e9e9e5", metallic=0.0, roughness=0.33, coat=0.4)
    M["Leather_Black"] = _mat_nodes("Leather_Black", "#151617", metallic=0.0, roughness=0.52, sheen=0.1)
    # GKA L500 "Лось" drawbar box (dark moulded plastics, badge, mount)
    M["Box_TubGrey"] = _mat_nodes("Box_TubGrey", "#4a4e4f", metallic=0.0, roughness=0.58, coat=0.05, specular=0.36)
    M["Box_LidBlack"] = _mat_nodes("Box_LidBlack", "#1d1f21", metallic=0.0, roughness=0.46, coat=0.10, specular=0.42)
    M["Box_PlasticDark"] = _mat_nodes("Box_PlasticDark", "#0f1112", metallic=0.0, roughness=0.50, specular=0.35)
    M["Box_MountBlack"] = _mat_nodes("Box_MountBlack", "#25292b", metallic=0.30, roughness=0.50, specular=0.38)
    M["Box_BadgeDark"] = _mat_nodes("Box_BadgeDark", "#17191b", metallic=0.35, roughness=0.36, coat=0.25)
    M["Box_BadgeGold"] = _mat_nodes("Box_BadgeGold", "#b79a66", metallic=0.72, roughness=0.30, coat=0.20)
    # image materials are created lazily by the builders so missing files are easy to spot
    return M


def material(name: str):
    if name in MATS:
        return MATS[name]
    return _mat_nodes(name, "#888888")


def hex_linear(hex_color: str):
    return srgb(hex_color)[:3]
