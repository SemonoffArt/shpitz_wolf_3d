"""Render the minimalist paint/livery concepts for Shpitz WOLF / PETSUN.

Four sides are painted per concept: right flank, left flank, rear wall and
front nose (Side_Right, Side_Left, Rear_Elevation, Front_Elevation cameras).
SCHEMES below holds the four original concepts (01..04, sunset-dune palette),
the four extended palettes (05..08) and, via poster_livery_art.POSTER_SCHEMES,
six poster-derived concepts (09..14).  export_livery_glbs.py reuses the same
definitions to bake each concept into its web GLB.
The main deliverable model stays white; this script only renders concepts and
never saves the .blend.

Usage:
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/render_liveries.py -- [keys] [--views right,left,rear,front] [--quick]
"""
from __future__ import annotations

import math
import sys
import time
from pathlib import Path

import bpy
import bmesh

ROOT = Path(r"D:\7Art\shptz")
OUT = ROOT / "deliverables" / "liveries"
OUT.mkdir(parents=True, exist_ok=True)


def srgb(hex_color):
    h = hex_color.strip("#")
    vals = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in vals]
    return (lin[0], lin[1], lin[2], 1.0)


# Paint albedos are deliberately deep: the bright studio light + AgX lifts
# mid-tones strongly, and these values land on the lighter reference palette.
COL = dict(
    sky="#F5F0E4",
    ivory="#F5F0E4",
    ochre="#946408",
    peach="#BC7A52",
    taupe="#5C4E3D",
    sand="#AC955F",
    dark="#241F1A",
    # deeper studio albedos for the extended palette (same AgX calibration
    # idea: web/ACES lifts them back to the reference-like display colours)
    sage="#66785F",
    sage_dark="#33402F",
    terracotta="#A45036",
    terracotta_dark="#6E3323",
    mist="#B7C3C3",
    slate="#32424F",
    slate_dark="#202C36",
    bordeaux="#5A2433",
    bordeaux_dark="#351520",
)

MATS = ["Body_Gelcoat", "Body_PanelWhite", "Body_DoorWhite", "Body_Seam", "Body_WolfEmboss",
        "Body_EmbossShadow", "Awning_Fabric", "Awning_Fabric_Dark", "Awning_Webbing", "UseRoof_Ink",
        "TableLid_Theme"]

scene = bpy.context.scene
SHELL = bpy.data.objects["Body_Shell"]
ORIG_COLORS = {}
for name in MATS:
    m = bpy.data.materials.get(name)
    if not m:
        print("WARN missing material", name)
        continue
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            ORIG_COLORS[name] = tuple(n.inputs["Base Color"].default_value)

ORIG_SHELL_SLOTS = list(SHELL.data.materials)
ORIG_SHELL_IDX = [p.material_index for p in SHELL.data.polygons]
HATCH_OBJS = [o for o in bpy.data.objects if o.name.startswith(("Hatch_LeftUtility_", "Hatch_RightUtility_"))]
ORIG_HATCH_SLOTS = {o.name: [s.material for s in o.material_slots] for o in HATCH_OBJS}
ORIG_SHELL_MESH = SHELL.data
# Door parts whose relief is repainted in the Sail theme (lower sea reaches
# the same waterline on the entry door as on the shell).
DOOR_PAINT_OBJS = ("EntryDoor_Leaf", "EntryDoor_OuterFrame", "EntryDoor_PressedLine")
ORIG_DOOR_MESHES = {n: bpy.data.objects[n].data for n in DOOR_PAINT_OBJS if n in bpy.data.objects}
_work_meshes = []

# body profile helpers (metres; same functions as build_body)
import sys as _sys
_sys.path.insert(0, str(ROOT / "_work" / "build"))
import wolf_common as WC  # noqa: E402

try:
    from build_body import x_front_prof, x_rear_prof
except Exception:  # pragma: no cover
    from wolf_common import Z_FRONT, X_FRONT, Z_REAR, X_REAR

    def _interp(zs, xs, z):
        if z <= zs[0]:
            return xs[0]
        if z >= zs[-1]:
            return xs[-1]
        for a in range(len(zs) - 1):
            if zs[a] <= z <= zs[a + 1]:
                f = (z - zs[a]) / (zs[a + 1] - zs[a])
                return xs[a] + (xs[a + 1] - xs[a]) * f
        return xs[-1]

    def x_front_prof(z):
        return _interp(WC.ZF, WC.XF, z)

    def x_rear_prof(z):
        return _interp(WC.ZR, WC.XR, z)

overlay_objs = []
created_mats = []


def bsdf(name):
    m = bpy.data.materials.get(name)
    if not m:
        return None
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            return n
    return None


def set_color(name, hexcol):
    b = bsdf(name)
    if b:
        b.inputs["Base Color"].default_value = srgb(hexcol)


def paint_mat(name, hexcol):
    m = bpy.data.materials["Body_Gelcoat"].copy()
    m.name = name
    created_mats.append(m)
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            n.inputs["Base Color"].default_value = srgb(hexcol)
            # flat, semi-matte decal paint: keeps the illustration-like
            # reference look and avoids blown-out clearcoat reflections
            for key, val in (("Roughness", 0.58), ("Coat Weight", 0.04),
                             ("Coat Roughness", 0.12), ("Specular IOR Level", 0.32)):
                try:
                    n.inputs[key].default_value = val
                except Exception:
                    pass
    return m


def add_mesh(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    for p in me.polygons:
        p.use_smooth = False
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    overlay_objs.append(ob)
    return ob


# ---------------------------------------------------------------------------
# decal geometry: side panels (flat), rear/front walls (profile-conforming)
# ---------------------------------------------------------------------------
def side_band(name, y, x0, x1, top_fn, bot_fn, mat, n=48, side=-1):
    """Flat band on a flank at y (right side y<0, left side y>0)."""
    verts = []
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        verts.append((x, y, top_fn(x)))
        verts.append((x, y, bot_fn(x)))
    faces = []
    for i in range(n):
        a = i * 2
        if side < 0:
            faces.append((a, a + 1, a + 3, a + 2))       # normal -Y
        else:
            faces.append((a, a + 2, a + 3, a + 1))       # normal +Y
    return add_mesh(name, verts, faces, mat)


def side_stripe(name, y, x0, x1, z0, z1, mat, side=-1, n=24):
    return side_band(name, y, x0, x1, lambda x: z1, lambda x: z0, mat, n=n, side=side)


def side_sun(name, y, cx, cz, r, mat, side=-1, n=72):
    verts = [(cx, y, cz)]
    for i in range(n):
        a = 2 * math.pi * i / n
        verts.append((cx + r * math.cos(a), y, cz + r * math.sin(a)))
    if side < 0:
        faces = [(0, i + 1, ((i + 1) % n) + 1) for i in range(n)]
    else:
        faces = [(0, ((i + 1) % n) + 1, i + 1) for i in range(n)]
    return add_mesh(name, verts, faces, mat)


def surf_grid(name, surf, outward, y0, y1, z0, z1, mat, off=0.006, ny=20, nz=6):
    """Horizontal paint stripe conforming to the front/rear profile."""
    verts = []
    for iy in range(ny + 1):
        y = y0 + (y1 - y0) * iy / ny
        for iz in range(nz + 1):
            z = z0 + (z1 - z0) * iz / nz
            verts.append((surf(z) + outward * off, y, z))
    faces = []
    w = nz + 1
    for iy in range(ny):
        for iz in range(nz):
            a = iy * w + iz
            b = (iy + 1) * w + iz
            c = (iy + 1) * w + iz + 1
            d = iy * w + iz + 1
            faces.append((a, b, c, d) if outward > 0 else (a, d, c, b))
    return add_mesh(name, verts, faces, mat)


def surf_band(name, surf, outward, y0, y1, top_fn, bot_fn, mat, off=0.006, ny=56, nz=12):
    """Curved band on the front/rear wall, z bounds as functions of y.

    Subdivided in z too, so the decal follows the convex nose profile instead
    of spanning it with a chord that could sink under the shell.
    """
    verts = []
    w = nz + 1
    for iy in range(ny + 1):
        y = y0 + (y1 - y0) * iy / ny
        zt, zb = top_fn(y), bot_fn(y)
        for iz in range(nz + 1):
            z = zb + (zt - zb) * iz / nz
            verts.append((surf(z) + outward * off, y, z))
    faces = []
    for iy in range(ny):
        for iz in range(nz):
            a = iy * w + iz
            b = (iy + 1) * w + iz
            c = (iy + 1) * w + iz + 1
            d = iy * w + iz + 1
            faces.append((a, b, c, d) if outward > 0 else (a, d, c, b))
    return add_mesh(name, verts, faces, mat)


def surf_sun(name, surf, outward, cy, cz, r, mat, off=0.006, n=72):
    """Round sun decal conforming to the front/rear profile.

    The old single fan spanned the curved rear top with long chords: the
    shell poked through the disc and left oval holes in it.  Concentric rings
    keep every triangle small enough to follow the profile (sag << 6 mm).
    """
    rings = 7
    verts = [(surf(cz) + outward * off, cy, cz)]
    for k in range(1, rings + 1):
        rr = r * k / rings
        for i in range(n):
            a = 2 * math.pi * i / n
            yy = cy + rr * math.cos(a)
            zz = cz + rr * math.sin(a)
            verts.append((surf(zz) + outward * off, yy, zz))

    def idx(k, i):
        return 1 + (k - 1) * n + (i % n)

    faces = []
    for i in range(n):
        faces.append((0, idx(1, i), idx(1, i + 1)))
    for k in range(1, rings):
        for i in range(n):
            faces.append((idx(k, i), idx(k + 1, i), idx(k + 1, i + 1), idx(k, i + 1)))
    if outward < 0:
        faces = [tuple(reversed(f)) for f in faces]
    ob = add_mesh(name, verts, faces, mat)
    # smooth normals hide the concentric topology of the conforming fan
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


# ---------------------------------------------------------------------------
# door-relief aware artwork + exact lower colour split
# ---------------------------------------------------------------------------
BODY_Y = 1.0045
LAYER_STEP = 0.0015
ART_X_MAX = 2.895   # WOLF flank extent; GROSS overrides this to 2.775
DOOR_CX, DOOR_CZ = 2.060, 1.430
_DOOR_CELLS = None


def _rrect_pts(cx, cz, w, h, r, seg=8):
    """CCW rounded-rectangle contour as (x, z) points."""
    pts = []
    for ox, oz, a0, a1 in ((w / 2 - r, h / 2 - r, 0.0, 90.0),
                           (-w / 2 + r, h / 2 - r, 90.0, 180.0),
                           (-w / 2 + r, -h / 2 + r, 180.0, 270.0),
                           (w / 2 - r, -h / 2 + r, 270.0, 360.0)):
        for i in range(seg + 1):
            a = math.radians(a0 + (a1 - a0) * i / seg)
            pts.append((cx + ox + r * math.cos(a), cz + oz + r * math.sin(a)))
    return pts


def _poly_area2(poly):
    return 0.5 * sum(poly[i][0] * poly[(i + 1) % len(poly)][1]
                     - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))


def _ccw(poly):
    return list(poly) if _poly_area2(poly) >= 0 else list(reversed(poly))


def _is_convex(poly):
    signs = []
    for i in range(len(poly)):
        a, b, c = poly[i], poly[(i + 1) % len(poly)], poly[(i + 2) % len(poly)]
        signs.append((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
    return all(v >= -1e-9 for v in signs) or all(v <= 1e-9 for v in signs)


def _bbox(poly):
    xs = [p[0] for p in poly]
    zs = [p[1] for p in poly]
    return (min(xs), min(zs), max(xs), max(zs))


def _ring_cells(outer, inner):
    """Convex quads tiling the ring between two matching rounded contours."""
    cells = []
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        quad = _ccw([outer[i], outer[j], inner[j], inner[i]])
        if _is_convex(quad):
            cells.append((quad, _bbox(quad)))
        else:  # never observed for the door contours, kept as a safe fallback
            for tri in ((quad[0], quad[1], quad[2]), (quad[0], quad[2], quad[3])):
                cells.append((tri, _bbox(tri)))
    return cells


def _door_cells():
    """Artwork clip regions for the entry door, measured off the real mesh.

    frame: flat top of the pale outer ring  (y = -1.031, 34 mm wide)
    leaf:  flat face of the door leaf        (y = -1.023), with the raised
           pressed-bead footprint left clear so the relief stays visible.
    """
    global _DOOR_CELLS
    if _DOOR_CELLS is None:
        frame_outer = _rrect_pts(DOOR_CX, DOOR_CZ, 0.592, 1.762, 0.078)
        frame_inner = _rrect_pts(DOOR_CX, DOOR_CZ, 0.540, 1.710, 0.052)
        leaf_outer = _rrect_pts(DOOR_CX, DOOR_CZ, 0.508, 1.678, 0.036)
        bead_outer = _rrect_pts(DOOR_CX, DOOR_CZ, 0.416, 1.546, 0.033)
        bead_inner = _rrect_pts(DOOR_CX, DOOR_CZ, 0.406, 1.536, 0.029)
        frame = _ring_cells(frame_outer, frame_inner)
        leaf = _ring_cells(leaf_outer, bead_outer)
        bead = _ccw(bead_inner)
        leaf.append((bead, _bbox(bead)))
        _DOOR_CELLS = {"frame": frame, "leaf": leaf}
    return _DOOR_CELLS


def _clip_convex(subject, clip):
    """Sutherland-Hodgman clip of a polygon by a convex CCW clip polygon."""
    out = list(subject)
    m = len(clip)
    for i in range(m):
        if not out:
            break
        ax, az = clip[i]
        bx, bz = clip[(i + 1) % m]
        dx, dz = bx - ax, bz - az
        inp = out
        out = []
        sx, sz = inp[-1]
        s_in = dx * (sz - az) - dz * (sx - ax) >= -1e-9
        for ex, ez in inp:
            e_in = dx * (ez - az) - dz * (ex - ax) >= -1e-9
            if e_in != s_in:
                denom = (ex - sx) * dz - (ez - sz) * dx
                if abs(denom) > 1e-15:
                    t = ((ax - sx) * dz - (az - sz) * dx) / denom
                    out.append((sx + t * (ex - sx), sz + t * (ez - sz)))
            if e_in:
                out.append((ex, ez))
            sx, sz, s_in = ex, ez, e_in
    # drop duplicate consecutive vertices
    clean = []
    for p in out:
        if not clean or (abs(p[0] - clean[-1][0]) + abs(p[1] - clean[-1][1])) > 1e-8:
            clean.append(p)
    if len(clean) > 1 and (abs(clean[0][0] - clean[-1][0]) + abs(clean[0][1] - clean[-1][1])) <= 1e-8:
        clean.pop()
    return clean if len(clean) >= 3 else []


def _band_quads(x0, x1, top_fn, bot_fn, n):
    """Convex vertical trapezoids following a top/bottom curve in (x, z)."""
    quads = []
    for i in range(n):
        xa = x0 + (x1 - x0) * i / n
        xb = x0 + (x1 - x0) * (i + 1) / n
        ta, tb, ba, bb = top_fn(xa), top_fn(xb), bot_fn(xa), bot_fn(xb)
        if max(ta, tb) <= min(ba, bb) + 1e-6:
            continue
        quads.append(((xa, ba), (xb, bb), (xb, tb), (xa, ta)))
    return quads


def _polys_mesh(name, polys, y, mat, flip=False):
    if not polys:
        return None
    verts, faces = [], []
    for poly in polys:
        poly = _ccw(poly)
        if abs(_poly_area2(poly)) < 1e-10:
            continue
        if flip:
            poly = list(reversed(poly))
        base = len(verts)
        verts.extend((x, y, z) for x, z in poly)
        faces.append(tuple(range(base, base + len(poly))))
    return add_mesh(name, verts, faces, mat) if faces else None


def _door_art(name, top_fn, bot_fn, mat, layer, n, x0, x1):
    """Paint a flank band onto the entry door's real relief levels.

    The band continues behind the door on the shell as before; these two
    extra meshes step out onto (1) the flat outer frame ring and (2) the flat
    door leaf, clipped to the rounded contours and leaving the rubber gap,
    bevels and raised pressed bead visible.  Offsets are 2-5 mm instead of a
    single sheet floating 11-46 mm off the door.
    """
    quads = _band_quads(x0, x1, top_fn, bot_fn, n)
    return _door_art_quads(name, quads, mat, layer)


def _door_art_quads(name, quads, mat, layer):
    """Door frame-ring + leaf layers clipped from ready convex (x,z) quads."""
    if not quads:
        return []
    all_bb = _bbox([p for q in quads for p in q])
    if all_bb[2] <= 1.756 or all_bb[0] >= 2.364:
        return []
    if all_bb[3] <= 0.52:
        return []
    if all_bb[1] >= 2.335:
        return []
    cells = _door_cells()
    frame_polys, leaf_polys = [], []
    # 0.7 mm between paint layers (>= 6 depth codes at the default orbit);
    # leaf layers stay behind the handle base / frame top (-1.031).
    y_frame = -(1.0 + 0.031 + 0.0032 + 0.0007 * layer)    # 3.2-8.0 mm off frame
    y_leaf = -(1.0 + 0.023 + 0.0022 + 0.0007 * min(layer, 7.5))  # 2.2-7.5 mm off leaf
    for quad in quads:
        bx0, bz0, bx1, bz1 = _bbox(quad)
        if bx1 <= 1.762 or bx0 >= 2.358 or bz1 <= 0.547 or bz0 >= 2.313:
            continue
        for region, cells_r, out in (("frame", cells["frame"], frame_polys),
                                     ("leaf", cells["leaf"], leaf_polys)):
            for cell, cb in cells_r:
                if bx1 < cb[0] or bx0 > cb[2] or bz1 < cb[1] or bz0 > cb[3]:
                    continue
                clipped = _clip_convex(quad, cell)
                if clipped:
                    out.append(clipped)
    res = []
    ob = _polys_mesh(f"{name}_Rdoor_frame", frame_polys, y_frame, mat)
    if ob:
        res.append(ob)
    ob = _polys_mesh(f"{name}_Rdoor_leaf", leaf_polys, y_leaf, mat)
    if ob:
        res.append(ob)
    return res


def _edge_strip_quads(x_left_fn, x_right_fn, z_bot, z_top, n):
    """Quads of a horizontal flank stripe reaching the real rear/front edges.

    The left/right ends follow the body profile at z_bot and z_top (vertical
    rear corner x=0 and the swept front edge on WOLF, vertical x=2.800 wall on
    GROSS); the quad grid bilinearly spans the trapezoid between them.
    """
    xlb, xrb = x_left_fn(z_bot), x_right_fn(z_bot)
    xlt, xrt = x_left_fn(z_top), x_right_fn(z_top)
    quads = []
    for i in range(n):
        u0, u1 = i / n, (i + 1) / n
        quads.append((
            (xlb + (xrb - xlb) * u0, z_bot),
            (xlb + (xrb - xlb) * u1, z_bot),
            (xlt + (xrt - xlt) * u1, z_top),
            (xlt + (xrt - xlt) * u0, z_top),
        ))
    return quads


def side_line_to_edges(name, side, z_bot, z_top, mat, layer=0, n=96,
                       x_left_fn=None, x_right_fn=None):
    """Narrow side separator/line extended to BOTH edges of the flank.

    Uses the real profile at the stripe's bottom/top: rear edge x_rear_prof(z)
    (0 m at pinstripe heights) and front edge x_front_prof(z) (~2.94-2.99 m
    WOLF, 2.800 m GROSS) instead of the old short 0.055..2.72-2.895 m span.
    Right-side lines still wrap onto the entry-door frame/leaf relief.
    """
    x_left_fn = x_left_fn or x_rear_prof
    x_right_fn = x_right_fn or x_front_prof
    quads = _edge_strip_quads(x_left_fn, x_right_fn, z_bot, z_top, n)
    y = (BODY_Y + LAYER_STEP * layer)
    if side > 0:
        ob = _polys_mesh(f"{name}_L", quads, y, mat, flip=True)
        return [ob] if ob else []
    out = [_polys_mesh(f"{name}_R", quads, -y, mat)]
    out += _door_art_quads(name, quads, mat, layer)
    return [o for o in out if o]


def side_art(name, side, x0, x1, top_fn, bot_fn, mat, layer=0, n=64):
    """Flank band with the right side fitted onto the entry-door relief.

    The right-flank base layer runs continuously behind the door on the
    shell; additional patches wrap onto the raised frame ring and leaf.
    """
    x0 = max(0.0, min(x0, ART_X_MAX))
    x1 = max(0.0, min(x1, ART_X_MAX))
    if x1 - x0 < 0.004:
        return []
    if side > 0:
        ob = side_band(f"{name}_L", BODY_Y + LAYER_STEP * layer, x0, x1,
                       top_fn, bot_fn, mat, n=n, side=1)
        return [ob] if ob else []
    out = [side_band(f"{name}_R", -(BODY_Y + LAYER_STEP * layer), x0, x1,
                     top_fn, bot_fn, mat, n=n, side=-1)]
    out += _door_art(name, top_fn, bot_fn, mat, layer, n, x0, x1)
    return [o for o in out if o]


def _lower_mesh_copy(orig, top_z, lower_mat):
    """Working copy of a mesh cut exactly at z=top_z for the lower paint."""
    work = orig.copy()
    work.name = orig.name + "_livery_work"
    bm = bmesh.new()
    bm.from_mesh(work)
    geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
    bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=(0.0, 0.0, top_z),
                           plane_no=(0.0, 0.0, 1.0), clear_inner=False, clear_outer=False)
    bm.to_mesh(work)
    bm.free()
    work.update()
    work.materials.append(lower_mat)
    li = len(work.materials) - 1
    for p in work.polygons:
        if p.center.z < top_z - 1e-6:
            p.material_index = li
    _work_meshes.append(work)
    return work


# ---------------------------------------------------------------------------
# schemes
# ---------------------------------------------------------------------------
SCHEMES = [
    dict(
        key="01_dune", name="«Дюна»", sub="Dune · живописный минимализм",
        desc="Тёплый ivory-кузов; на обоих бортах у кормы — охра-солнце и три волны дюн (песок, тауп, персик), "
             "как в референсе. Волны огибают низ носа; на корме — только те же три полосы дюн на одной высоте "
             "с бортами, без солнца. Маркиза — тауп. Дверь, лючки и окна чистые.",
        swatches=[("ivory", "#F6F1E6", "sky"), ("охра", "#DBA13E", "sun"), ("персик", "#F0C9A4", "dune"),
                  ("тауп", "#9A8D79", "ridge"), ("песок", "#D7C49D", "sand")],
        base="#F5F0E4", lower=None, split=0.0, seam="#B9AE9A",
        panel="#F5F0E4", door="#F5F0E4", hatch=None,
        emboss="#FFFDF7", shadow="#7C6E5C",
        awn_fabric="#4F4539", awn_dark="#3A3229", awn_web="#3A3229", ink="#F4EAD8",
    ),
    dict(
        key="02_ochre", name="«Охра»", sub="Ochre Line · графический минимализм",
        desc="Ivory-кузов и одна широкая полоса охры по нижней трети борта (проходит по двери и огибает корму с носом), "
             "над ней тонкая линия таупа. Маркиза — тёмный тауп.",
        swatches=[("ivory", "#F6F1E6", "sky"), ("охра", "#DBA13E", "band"), ("тауп", "#9A8D79", "pinstripe"),
                  ("тёмный тауп", "#655C50", "awning"), ("ivory", "#F6F1E6", "logo")],
        base="#F5F0E4", lower=None, split=0.0, seam="#B9AE9A",
        panel="#F5F0E4", door="#F5F0E4", hatch=None,
        emboss="#FFFDF7", shadow="#7C6E5C",
        awn_fabric="#1C1916", awn_dark="#100F0D", awn_web="#100F0D", ink="#F4EAD8",
    ),
    dict(
        key="03_clay", name="«Глина»", sub="Clay Two-Tone · цветовой блок",
        desc="Двухцветный кузов: тёплый ivory сверху и персиково-глиняный ниже 1.38 м по всем сторонам; "
             "по стыку — тауп-линия и охра-волосок, огибающие корму и нос. "
             "Маркиза — песок.",
        swatches=[("ivory", "#F6F1E6", "upper"), ("глина", "#E8BC96", "lower"), ("тауп", "#9A8D79", "line"),
                  ("охра", "#DBA13E", "hairline"), ("песок", "#D2C2A4", "awning")],
        base="#F5F0E4", lower="#BE7A55", split=1.38, seam="#B9AE9A",
        panel="#F5F0E4", door="#F5F0E4", hatch="#E8BC96",
        emboss="#FFFDF7", shadow="#7C6E5C",
        awn_fabric="#7D6F57", awn_dark="#4F4539", awn_web="#4F4539", ink="#2B251F",
    ),
    dict(
        key="04_quiet", name="«Тихий тауп»", sub="Quiet Taupe · земляной премиум",
        desc="Приглушённый двухцвет: песочный верх и тауповый низ до 1.24 м по всем сторонам; тонкая ivory-линия и "
             "охра-волосок по стыку. Маркиза — тёмный тауп.",
        swatches=[("песок", "#D9C7A3", "upper"), ("тауп", "#958875", "lower"), ("ivory", "#F3EDE0", "pinstripe"),
                  ("охра", "#D79E3C", "hairline"), ("тёмный тауп", "#5D554B", "awning")],
        base="#B7A27A", lower="#5F5242", split=1.24, seam="#8E816D",
        panel="#B7A27A", door="#B7A27A", hatch="#958875",
        emboss="#FBF5E8", shadow="#6B5D4C",
        awn_fabric="#1C1916", awn_dark="#100F0D", awn_web="#100F0D", ink="#F5EBD9",
    ),
    # ---- extended palette for the web catalogue (concepts 05..08) ----------
    dict(
        key="05_sage", name="«Шалфей»", sub="Sage & Oat · ботанический минимализм",
        desc="Овсяно-ivory верх и приглушённый шалфейный низ до 1.28 м по всем сторонам; по стыку — охра-линия и тауп-волосок. "
             "Маркиза — тёмный лесной зелёный.",
        swatches=[("овёс/ivory", "#F2ECDD", "upper"), ("шалфей", "#7E9075", "lower"),
                  ("тёмный шалфей", "#55664F", "awning"), ("охра", "#D9A441", "band"), ("ivory", "#F5F0E4", "line")],
        base="#F5F0E4", lower="#687F75", split=1.28, seam="#B9AE9A",
        panel="#F5F0E4", door="#F5F0E4", hatch="#7E9075",
        emboss="#FFFDF7", shadow="#6B6A58",
        awn_fabric="#33402F", awn_dark="#1F281D", awn_web="#1F281D", ink="#F4EAD8",
    ),
    dict(
        key="06_terracotta", name="«Терракота»", sub="Terracotta · тёплый монохром",
        desc="Полностью терракотовый кузов; по нижней трети — ivory-линия и золотой волосок. "
             "Дверь в цвет кузова, лючки и плафон — ivory; маркиза — тёмный эспрессо.",
        swatches=[("терракота", "#B65F43", "body"), ("тёмная терракота", "#8A3F2A", "seam"),
                  ("ivory", "#F6F1E6", "line/hatches"), ("золото/охра", "#DBA13E", "hairline"), ("эспрессо", "#3B2A22", "awning")],
        base="#A65F4A", lower=None, split=0.0, seam="#7A4634",
        panel="#F5F0E4", door="#A45036", hatch="#F5F0E4",
        emboss="#FFF4E2", shadow="#5A2B1E",
        awn_fabric="#302722", awn_dark="#1C1613", awn_web="#1C1613", ink="#F6EAD6",
    ),
    dict(
        key="07_slate", name="«Сланец»", sub="Mist & Slate · северный минимализм",
        desc="Холодный двухцвет: светло-туманный серо-голубой верх и глубокий сланец ниже 1.30 м; по стыку — ivory-линия и "
             "латунно-охристый волосок. Маркиза — тёмный сланец.",
        swatches=[("туман", "#C9D3D2", "upper"), ("сланец", "#3E4E5A", "lower"), ("тёмный сланец", "#2A3742", "awning"),
                  ("латунь/охра", "#D2A24A", "hairline"), ("ivory", "#F3EFE5", "line")],
        base="#B9D0DA", lower="#384B5B", split=1.30, seam="#9BB0B8",
        panel="#B7C3C3", door="#B7C3C3", hatch="#3E4E5A",
        emboss="#FFFDF7", shadow="#58676C",
        awn_fabric="#27333C", awn_dark="#161F26", awn_web="#161F26", ink="#F1EEE4",
    ),
    dict(
        key="08_bordeaux", name="«Бордо»", sub="Bordeaux & Brass · винный премиум",
        desc="Глубокий винно-бордовый кузов с ivory-дверью, лючками и плафоном; по нижней трети — латунно-охристая полоса и "
             "ivory-волосок. Маркиза — тёмный графит.",
        swatches=[("бордо", "#5C2735", "body"), ("тёмное бордо", "#3E1822", "seam"), ("ivory", "#F3EAD8", "door/hatches"),
                  ("золото/охра", "#DBA13E", "hairline"), ("графит", "#2C2A2A", "awning")],
        base="#5F3346", lower=None, split=0.0, seam="#3E2733",
        panel="#F3EAD8", door="#F3EAD8", hatch="#F3EAD8",
        emboss="#FFF6E6", shadow="#3A1822",
        awn_fabric="#262526", awn_dark="#151516", awn_web="#151516", ink="#F7EBDD",
    ),
]

# Six poster-inspired web concepts live in their own module so the original
# four plus four extended schemes above stay untouched.
try:
    from poster_livery_art import POSTER_SCHEMES
    SCHEMES.extend(POSTER_SCHEMES)
except Exception as _poster_exc:  # pragma: no cover - only during local probing
    print("WARN poster themes unavailable:", _poster_exc)

# right-flank stripe pieces; the middle piece rides on top of the door face
STRIPE_SEGS_R = [(0.055, 1.730, -1.006), (1.740, 2.365, -1.034), (2.372, 2.895, -1.006)]
STRIPE_SEGS_R_SHORT = [(0.055, 1.730, -1.006), (1.740, 2.365, -1.034), (2.372, 2.875, -1.006)]
RX = (0.055, 2.895)     # right side full extent
LX = (0.055, 2.895)     # left side full extent
FY = (-0.992, 0.992)    # front/rear lateral extent


def reset():
    global overlay_objs
    for ob in overlay_objs:
        me = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        try:
            bpy.data.meshes.remove(me)
        except Exception:
            pass
    overlay_objs = []
    # restore the original shell/door meshes before dropping the working copies
    SHELL.data = ORIG_SHELL_MESH
    for nm, me in ORIG_DOOR_MESHES.items():
        bpy.data.objects[nm].data = me
    for me in _work_meshes:
        try:
            bpy.data.meshes.remove(me)
        except Exception:
            pass
    _work_meshes.clear()
    for m in list(created_mats):
        try:
            bpy.data.materials.remove(m)
        except Exception:
            pass
    created_mats.clear()
    for name, col in ORIG_COLORS.items():
        b = bsdf(name)
        if b:
            b.inputs["Base Color"].default_value = col
    SHELL.data.materials.clear()
    for m in ORIG_SHELL_SLOTS:
        SHELL.data.materials.append(m)
    for p, idx in zip(SHELL.data.polygons, ORIG_SHELL_IDX):
        p.material_index = idx
    for ob in HATCH_OBJS:
        for i, m in enumerate(ORIG_HATCH_SLOTS[ob.name]):
            ob.data.materials[i] = m


# ---------------------------------------------------------------------------
# Folding-table lid: theme colour + clipped artwork on the centre leaf only
# ---------------------------------------------------------------------------
TABLE_LID = dict(cx=0.625, cz=1.085, w=0.730, h=0.350, r=0.014)  # 2 mm-inset art region of the 734x354 leaf
TABLE_LID_BOTTOM = TABLE_LID["cz"] - TABLE_LID["h"] / 2
TABLE_LID_TOP = TABLE_LID["cz"] + TABLE_LID["h"] / 2


def _table_lid_clip_poly():
    return WC.rounded_rect_contour(TABLE_LID["w"], TABLE_LID["h"], TABLE_LID["r"], seg=12,
                                   cu=TABLE_LID["cx"], cv=TABLE_LID["cz"])


def _table_lid_fill(name, mat, z0, z1):
    """Clipped flat colour patch on the leaf (for the upper/lower split)."""
    clip = _table_lid_clip_poly()
    x0 = TABLE_LID["cx"] - TABLE_LID["w"] / 2
    x1 = TABLE_LID["cx"] + TABLE_LID["w"] / 2
    nx, nz = 48, 4
    polys = []
    for i in range(nx):
        xa = x0 + (x1 - x0) * i / nx
        xb = x0 + (x1 - x0) * (i + 1) / nx
        for j in range(nz):
            za = z0 + (z1 - z0) * j / nz
            zb = z0 + (z1 - z0) * (j + 1) / nz
            cp = _clip_convex([(xa, za), (xb, za), (xb, zb), (xa, zb)], clip)
            if cp and abs(_poly_area2(cp)) > 1e-10:
                polys.append(cp)
    if polys:
        return _polys_mesh(name, polys, -(1.0 + 0.0190 + 0.00006), mat)
    return None


def add_table_lid_livery(s, theme_overlays):
    """Apply the theme ONLY to the folding-table leaf, never to its white frame.

    * leaf base colour = theme base (or lower colour when the theme's split is
      at/above the lid; for Quiet the lid is mostly lower taupe with a thin
      upper sand strip above z=1.24 -> clipped fill patch);
    * every right-flank theme artwork polygon is clipped to the rounded leaf
      (730x350 mm safe inset) and copied just in front of leaf, preserving the
      original layer order; the thick frame stays RightTrim_White;
    * water fill neck, shower hatch and heater intake use neutral RightTrim_*
      materials only.
    """
    key = s["key"]
    split = s.get("split") or 0.0
    lid_color = s["base"]
    if s.get("lower"):
        if split >= TABLE_LID_TOP:
            lid_color = s["lower"]            # Sage / Slate / Sail / Clay: whole leaf in the lower block
        elif split > TABLE_LID_BOTTOM:
            lid_color = s["lower"]            # Quiet: lower taupe base, upper sand strip below
        else:
            lid_color = s["base"]
    set_color("TableLid_Theme", lid_color)
    if s.get("lower") and TABLE_LID_BOTTOM < split < TABLE_LID_TOP:
        m_up = paint_mat("Livery_" + key + "_TableLidUpper", s["base"])
        _table_lid_fill("TableLidUpper_" + key, m_up, split, TABLE_LID_TOP)

    clip = _table_lid_clip_poly()
    lx0 = TABLE_LID["cx"] - TABLE_LID["w"] / 2 - 0.002
    lx1 = TABLE_LID["cx"] + TABLE_LID["w"] / 2 + 0.002
    lz0 = TABLE_LID["cz"] - TABLE_LID["h"] / 2 - 0.002
    lz1 = TABLE_LID["cz"] + TABLE_LID["h"] / 2 + 0.002
    srcs = []
    for ob in (theme_overlays or []):
        me = ob.data
        if not me.vertices:
            continue
        mw = ob.matrix_world
        ys = [(mw @ v.co).y for v in me.vertices]
        my = sum(ys) / len(ys)
        if my > -0.95:                       # only right-flank overlays (door layers skipped by bbox)
            continue
        xs = [(mw @ v.co).x for v in me.vertices]
        zs = [(mw @ v.co).z for v in me.vertices]
        if max(xs) < lx0 or min(xs) > lx1 or max(zs) < lz0 or min(zs) > lz1:
            continue
        srcs.append((round(my, 5), ob))
    if not srcs:
        return
    levels = sorted({my for my, _ in srcs})
    rank = {y: len(levels) - 1 - i for i, y in enumerate(levels)}   # frontmost source -> highest rank
    step = min(0.00015, 0.0023 / max(1, len(levels) - 1)) if len(levels) > 1 else 0.00015
    groups = {}
    for my, ob in srcs:
        r = rank[my]
        me = ob.data
        me.calc_loop_triangles()
        mw = ob.matrix_world
        mats = list(me.materials)
        for tri in me.loop_triangles:
            pts = [mw @ me.vertices[vi].co for vi in tri.vertices]
            xs = [p.x for p in pts]; zs = [p.z for p in pts]
            if max(xs) < lx0 or min(xs) > lx1 or max(zs) < lz0 or min(zs) > lz1:
                continue
            cp = _clip_convex([(p.x, p.z) for p in pts], clip)
            if len(cp) >= 3 and abs(_poly_area2(cp)) > 1e-10:
                mat = mats[tri.material_index] if tri.material_index < len(mats) else None
                if mat is None:
                    continue
                g = groups.setdefault((r, mat.name), [mat, []])
                g[1].append(cp)
    for (r, matname), (mat, polys) in sorted(groups.items()):
        y = -(1.0 + 0.0190 + 0.00022 + step * r)
        _polys_mesh(f"TableLidArt_{key}_{r}_{matname}", polys, y, mat)


def apply_scheme(s):
    reset()
    set_color("Body_Gelcoat", s["base"])
    set_color("Body_PanelWhite", s["panel"])
    set_color("Body_DoorWhite", s["door"])
    set_color("Body_Seam", s["seam"])
    set_color("Body_WolfEmboss", s["emboss"])
    set_color("Body_EmbossShadow", s["shadow"])
    set_color("Awning_Fabric", s["awn_fabric"])
    set_color("Awning_Fabric_Dark", s["awn_dark"])
    set_color("Awning_Webbing", s["awn_web"])
    set_color("UseRoof_Ink", s["ink"])

    if s["lower"]:
        lower_mat = paint_mat("Livery_" + s["key"] + "_Lower", s["lower"])
        # Cut the working shell copy exactly on the split plane.  The old
        # per-polygon-centre assignment coloured whole 1-metre flank triangles,
        # so the side boundary sat at z~1.40 while the rear sat at s["split"].
        SHELL.data = _lower_mesh_copy(ORIG_SHELL_MESH, s["split"], lower_mat)
        if s.get("door_lower"):
            # Sail: the sea reaches the same waterline on the entry door.
            for nm in DOOR_PAINT_OBJS:
                ob = bpy.data.objects.get(nm)
                if ob is not None:
                    ob.data = _lower_mesh_copy(ORIG_DOOR_MESHES[nm], s["split"], lower_mat)
        for ob in HATCH_OBJS:
            for i, sl in enumerate(ob.material_slots):
                if sl.material and sl.material.name in ("Body_PanelWhite", "Body_DoorWhite"):
                    ob.data.materials[i] = lower_mat

    key = s["key"]
    m_ochre = paint_mat("Livery_" + key + "_Ochre", COL["ochre"])
    m_taupe = paint_mat("Livery_" + key + "_Taupe", COL["taupe"])
    m_peach = paint_mat("Livery_" + key + "_Peach", COL["peach"])
    m_sand = paint_mat("Livery_" + key + "_Sand", COL["sand"])
    m_ivory = paint_mat("Livery_" + key + "_Ivory", COL["sky"])

    if key == "01_dune":
        # ---- flanks: sun low on each rear quarter + three dune waves ----
        x0, x1 = 0.130, 1.700
        for side, tag in ((-1, "R"), (1, "L")):
            side_sun(f"Livery_Dune_Sun_{tag}", side * BODY_Y, 0.720, 1.200, 0.245, m_ochre, side=side)

            def t0(x):
                t = (x - x0) / (x1 - x0)
                return 0.872 + 0.026 * math.sin(2 * math.pi * t * 0.95 + 0.45)

            def t1(x):
                t = (x - x0) / (x1 - x0)
                return 0.968 + 0.034 * math.sin(2 * math.pi * t * 1.05 + 1.85)

            def t2(x):
                t = (x - x0) / (x1 - x0)
                return 1.078 + 0.050 * math.sin(2 * math.pi * t * 1.00 + 0.15)

            # Each next band rides 1.5 mm over the previous one: the 11 mm
            # overlaps no longer z-fight at one depth (which stippled the
            # dune contours), and every strip keeps the same vertical
            # extents as before.
            for k, (nm, top, bot, mat) in enumerate((
                    ("Sand", t0, lambda x: 0.800, m_sand),
                    ("Taupe", t1, lambda x: t0(x) - 0.011, m_taupe),
                    ("Peach", t2, lambda x: t1(x) - 0.011, m_peach))):
                side_band(f"Livery_Dune_{nm}_{tag}", side * (BODY_Y + LAYER_STEP * k),
                          x0, x1, top, bot, mat, n=72, side=side)

        # ---- front nose: rising sun below the windshield + low dune waves ----
        surf_sun("Livery_Dune_Sun_Front", x_front_prof, +1, 0.420, 1.250, 0.200, m_ochre)
        fy0, fy1 = FY

        def ft0(y):
            t = (y - fy0) / (fy1 - fy0)
            return 0.735 + 0.024 * math.sin(2 * math.pi * t * 0.95 + 0.50)

        def ft1(y):
            t = (y - fy0) / (fy1 - fy0)
            return 0.820 + 0.032 * math.sin(2 * math.pi * t * 1.05 + 1.80)

        def ft2(y):
            t = (y - fy0) / (fy1 - fy0)
            return 0.950 + 0.048 * math.sin(2 * math.pi * t * 1.00 + 0.20)

        surf_band("Livery_Dune_Sand_Front", x_front_prof, +1, fy0, fy1, ft0, lambda y: 0.620, m_sand, off=0.0050)
        surf_band("Livery_Dune_Taupe_Front", x_front_prof, +1, fy0, fy1, ft1, lambda y: ft0(y) - 0.010, m_taupe, off=0.0075)
        surf_band("Livery_Dune_Peach_Front", x_front_prof, +1, fy0, fy1, ft2, lambda y: ft1(y) - 0.010, m_peach, off=0.0100)

        # ---- rear wall: dune waves only (no sun, per latest customer request) ----
        ry0, ry1 = FY

        # Same absolute HEIGHTS as the flanks: sand starts at z=0.800 and the
        # three wave tops use the flank formulas over the same 0..1 cycle.
        # Rear ranges equal the flank ranges (0.800-0.898 / 0.835-1.002 /
        # 0.923-1.128 m); the rear wall simply has no sun disc.
        def rt0(y):
            u = (y - ry0) / (ry1 - ry0)
            return 0.872 + 0.026 * math.sin(2 * math.pi * u * 0.95 + 0.45)

        def rt1(y):
            u = (y - ry0) / (ry1 - ry0)
            return 0.968 + 0.034 * math.sin(2 * math.pi * u * 1.05 + 1.85)

        def rt2(y):
            u = (y - ry0) / (ry1 - ry0)
            return 1.078 + 0.050 * math.sin(2 * math.pi * u * 1.00 + 0.15)

        surf_band("Livery_Dune_Sand_Rear", x_rear_prof, -1, ry0, ry1, rt0, lambda y: 0.800, m_sand, off=0.0050)
        surf_band("Livery_Dune_Taupe_Rear", x_rear_prof, -1, ry0, ry1, rt1, lambda y: rt0(y) - 0.011, m_taupe, off=0.0075)
        surf_band("Livery_Dune_Peach_Rear", x_rear_prof, -1, ry0, ry1, rt2, lambda y: rt1(y) - 0.011, m_peach, off=0.0100)

    elif key == "02_ochre":
        zb, zt = 1.230, 1.420
        za, zaz = 1.435, 1.465
        # both flanks: full length to the real rear/front edges; right side
        # still wraps onto the entry-door relief
        for side in (-1, 1):
            side_line_to_edges("Livery_Ochre_Band", side, zb, zt, m_ochre, n=120)
            side_line_to_edges("Livery_Ochre_Pin", side, za, zaz, m_taupe, n=120)
        # front / rear wrap
        surf_grid("Livery_Ochre_Band_Front", x_front_prof, +1, FY[0], FY[1], zb, zt, m_ochre)
        surf_grid("Livery_Ochre_Pin_Front", x_front_prof, +1, FY[0], FY[1], za, zaz, m_taupe)
        surf_grid("Livery_Ochre_Band_Rear", x_rear_prof, -1, FY[0], FY[1], zb, zt, m_ochre)
        surf_grid("Livery_Ochre_Pin_Rear", x_rear_prof, -1, FY[0], FY[1], za, zaz, m_taupe)

    elif key == "03_clay":
        zpin = (1.385, 1.420)
        zhair = (1.435, 1.447)
        for side in (-1, 1):
            side_line_to_edges("Livery_Clay_Pin", side, zpin[0], zpin[1], m_taupe, n=120)
            side_line_to_edges("Livery_Clay_Hair", side, zhair[0], zhair[1], m_ochre, n=120)
        for nm, surf, out in (("Front", x_front_prof, +1), ("Rear", x_rear_prof, -1)):
            surf_grid(f"Livery_Clay_Pin_{nm}", surf, out, FY[0], FY[1], zpin[0], zpin[1], m_taupe)
            surf_grid(f"Livery_Clay_Hair_{nm}", surf, out, FY[0], FY[1], zhair[0], zhair[1], m_ochre)

    elif key == "04_quiet":
        zpin = (1.245, 1.275)
        zhair = (1.290, 1.302)
        for side in (-1, 1):
            side_line_to_edges("Livery_Quiet_Pin", side, zpin[0], zpin[1], m_ivory, n=120)
            side_line_to_edges("Livery_Quiet_Hair", side, zhair[0], zhair[1], m_ochre, n=120)
        for nm, surf, out in (("Front", x_front_prof, +1), ("Rear", x_rear_prof, -1)):
            surf_grid(f"Livery_Quiet_Pin_{nm}", surf, out, FY[0], FY[1], zpin[0], zpin[1], m_ivory)
            surf_grid(f"Livery_Quiet_Hair_{nm}", surf, out, FY[0], FY[1], zhair[0], zhair[1], m_ochre)

    elif key == "05_sage":
        # Sage & Oat: green lower block, ochre main line + taupe hair (no sun discs)
        zpin, zhair = (1.286, 1.320), (1.328, 1.340)
        for side in (-1, 1):
            side_line_to_edges("Livery_Sage_Band", side, zpin[0], zpin[1], m_ochre, n=120)
            side_line_to_edges("Livery_Sage_Hair", side, zhair[0], zhair[1], m_taupe, n=120)
        for nm, surf, out in (("Front", x_front_prof, +1), ("Rear", x_rear_prof, -1)):
            surf_grid(f"Livery_Sage_Band_{nm}", surf, out, FY[0], FY[1], zpin[0], zpin[1], m_ochre)
            surf_grid(f"Livery_Sage_Hair_{nm}", surf, out, FY[0], FY[1], zhair[0], zhair[1], m_taupe)

    elif key == "06_terracotta":
        # Terracotta: full terracotta shell, ivory line + gold hair (no sun discs)
        zpin, zhair = (1.286, 1.312), (1.320, 1.330)
        for side in (-1, 1):
            side_line_to_edges("Livery_Terracotta_Band", side, zpin[0], zpin[1], m_ivory, n=120)
            side_line_to_edges("Livery_Terracotta_Hair", side, zhair[0], zhair[1], m_ochre, n=120)
        for nm, surf, out in (("Front", x_front_prof, +1), ("Rear", x_rear_prof, -1)):
            surf_grid(f"Livery_Terracotta_Band_{nm}", surf, out, FY[0], FY[1], zpin[0], zpin[1], m_ivory)
            surf_grid(f"Livery_Terracotta_Hair_{nm}", surf, out, FY[0], FY[1], zhair[0], zhair[1], m_ochre)

    elif key == "07_slate":
        # Mist & Slate: cool two-tone, ivory line + brass/ochre hair (no sun discs)
        zpin, zhair = (1.306, 1.330), (1.338, 1.350)
        for side in (-1, 1):
            side_line_to_edges("Livery_Slate_Band", side, zpin[0], zpin[1], m_ivory, n=120)
            side_line_to_edges("Livery_Slate_Hair", side, zhair[0], zhair[1], m_ochre, n=120)
        for nm, surf, out in (("Front", x_front_prof, +1), ("Rear", x_rear_prof, -1)):
            surf_grid(f"Livery_Slate_Band_{nm}", surf, out, FY[0], FY[1], zpin[0], zpin[1], m_ivory)
            surf_grid(f"Livery_Slate_Hair_{nm}", surf, out, FY[0], FY[1], zhair[0], zhair[1], m_ochre)

    elif key == "08_bordeaux":
        # Bordeaux & Brass: full wine shell, ivory door/hatches, gold band + ivory hair
        zpin, zhair = (1.286, 1.312), (1.320, 1.332)
        for side in (-1, 1):
            side_line_to_edges("Livery_Bordeaux_Band", side, zpin[0], zpin[1], m_ochre, n=120)
            side_line_to_edges("Livery_Bordeaux_Hair", side, zhair[0], zhair[1], m_ivory, n=120)
        for nm, surf, out in (("Front", x_front_prof, +1), ("Rear", x_rear_prof, -1)):
            surf_grid(f"Livery_Bordeaux_Band_{nm}", surf, out, FY[0], FY[1], zpin[0], zpin[1], m_ochre)
            surf_grid(f"Livery_Bordeaux_Hair_{nm}", surf, out, FY[0], FY[1], zhair[0], zhair[1], m_ivory)

    elif key in {s["key"] for s in POSTER_SCHEMES}:
        # Six poster minimalism themes (09..14): flat matte decal illustrations
        from poster_livery_art import apply_poster
        apply_poster(key, s, globals(), COL)

    # theme picture on the folding-table leaf only (frame stays white; other fittings neutral)
    add_table_lid_livery(s, list(overlay_objs))


# ---------------------------------------------------------------------------
# rendering
# ---------------------------------------------------------------------------
VIEWS = {
    "right": dict(cam="CAM_Side_Right", res=(1600, 1067), suffix=""),
    "left": dict(cam="CAM_Side_Left", res=(1600, 1067), suffix="_left"),
    "rear": dict(cam="CAM_Rear_Elevation", res=(1300, 1300), suffix="_rear"),
    "front": dict(cam="CAM_Front_Elevation", res=(1300, 1300), suffix="_front"),
}

QUICK = False
BASE_OUT = OUT
VIEW_ORDER = ["right", "left", "rear", "front"]


def setup_render(view):
    cfg = VIEWS[view]
    for m in list(scene.timeline_markers):
        scene.timeline_markers.remove(m)
    scene.camera = bpy.data.objects[cfg["cam"]]
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 28
    scene.cycles.use_denoising = True
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 8
    rx, ry = cfg["res"]
    if QUICK:
        rx, ry = (800, 533) if rx > ry else (700, 700)
    scene.render.resolution_x = rx
    scene.render.resolution_y = ry
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    if QUICK:
        scene.cycles.samples = 6
        scene.render.threads = 4
    try:
        scene.view_settings.exposure = 0.2
    except Exception:
        pass


def main():
    global QUICK, BASE_OUT, VIEW_ORDER
    only = None
    views_arg = None
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        for i, a in enumerate(args):
            if i == 0 and not a.startswith("--"):
                only = a
            if a == "--views" and i + 1 < len(args):
                views_arg = args[i + 1]
            if a == "--quick":
                QUICK = True
                BASE_OUT = ROOT / "_work" / "test_shape"
    if views_arg:
        VIEW_ORDER = [v.strip() for v in views_arg.split(",") if v.strip() in VIEWS]
    for s in SCHEMES:
        if only and s["key"] not in only:
            continue
        apply_scheme(s)
        for view in VIEW_ORDER:
            t0 = time.time()
            setup_render(view)
            suffix = VIEWS[view]["suffix"]
            if QUICK:
                out = BASE_OUT / f"cal_{s['key']}_{view}.png"
            else:
                out = BASE_OUT / f"livery_{s['key']}{suffix}.png"
            scene.render.filepath = str(out)
            bpy.ops.render.render(write_still=True)
            print(f"LIVERY_RENDERED {out.name} in {time.time()-t0:.1f}s", flush=True)
    reset()


if __name__ == "__main__":
    main()
