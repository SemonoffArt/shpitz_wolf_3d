"""Minimal poster themes 09..14 for the web livery catalogue.

Six original camper liveries inspired by the supplied poster references:
sunset ridge, still sailboat, Fuji with sakura, layered geometric peaks,
constructivist print and overlapping balloons.  Every theme is painted on all
four sides as flat, matte decal meshes on top of the delivered body, so the
ordinary Blender / GLB export pipeline can bake each concept into its own
GLB (see export_livery_glbs.py and render_liveries.py).

This module only defines metadata and drawing code.  It deliberately does
not import bpy or render_liveries; apply_poster() receives the host module's
helpers and constants, so it works both in Blender and in plain Python for
metadata checks.
"""
from __future__ import annotations

import math


POSTER_SCHEMES = [
    dict(
        key="09_sunset", name="«Закат»", sub="Sunset Ridge · плакатный минимализм",
        desc="Кремовый кузов и закатное солнце над терракотовым хребтом: три яруса гор "
             "охватывают борта, нос и корму, на главной вершине — кремовая снежная шапка, "
             "внизу — тёмно-синие ели. Маркиза — глубокий хвойный тиль.",
        swatches=[("крем", "#F3E8D2", "небо/кузов"), ("охра-солнце", "#E5883D", "солнце"),
                  ("терракота", "#D06449", "горы"), ("хвойный тиль", "#4C7076", "дальний хребет"),
                  ("ночной тиль", "#223540", "ели/маркиза")],
        base="#EFE2C8", lower=None, split=0.0, seam="#CDBEA2",
        panel="#EFE2C8", door="#EFE2C8", hatch=None,
        emboss="#FFF7E4", shadow="#735A43",
        awn_fabric="#243C44", awn_dark="#14272E", awn_web="#14272E", ink="#F5EAD3",
    ),
    dict(
        key="10_sail", name="«Парус»", sub="Sail & Still · морской минимализм",
        desc="Бледно-пудровое небо, песчаная линия горизонта и глубокая тиль-зелёная вода "
             "по нижней части кузова. На борту — белый парусник с красным корпусом и "
             "дрожащим отражением, у горизонта — тёмные острова; те же мотивы упрощены "
             "на носу и корме.",
        swatches=[("пудра", "#EFDCD7", "небо/кузов"), ("песок", "#D9B48C", "горизонт"),
                  ("тиль-зелёный", "#4F696A", "море"), ("белый", "#FAF7EF", "паруса"),
                  ("сигнальный", "#D8412C", "корпус")],
        # The sea is cut at 1.448 m on shell and entry door; the painted lap
        # reaches 1.452, i.e. 16 mm over the sand strip (bottom 1.436).
        base="#EAD5CE", lower="#3E5759", split=1.448, door_lower=True, seam="#BFA79C",
        panel="#EAD5CE", door="#EAD5CE", hatch="#3E5759",
        emboss="#FFF6EE", shadow="#6B4E46",
        awn_fabric="#2C4345", awn_dark="#18292B", awn_web="#18292B", ink="#F6ECE2",
    ),
    dict(
        key="11_fuji", name="«Фудзи»", sub="Fuji & Bloom · японский плакат",
        desc="Светло-мятное небо, коралловая Фудзи с кремовой снежной шапкой и тонкая "
             "тёмная линия у подножия. Над окнами бортов тянется ветка сакуры с "
             "розовыми цветами; на носу и корме — та же гора и опавшие лепестки.",
        swatches=[("мятный", "#C6DAD6", "небо/кузов"), ("коралл", "#CF6659", "Фудзи"),
                  ("крем", "#F4EDDC", "снег/лепестки"), ("пудровая роза", "#F1BEC7", "сакура"),
                  ("графит-тиль", "#273A3A", "ветка/линия")],
        base="#BFD7D3", lower=None, split=0.0, seam="#8EB0AB",
        panel="#BFD7D3", door="#BFD7D3", hatch=None,
        emboss="#F5FBF7", shadow="#4E7574",
        awn_fabric="#2E4B4C", awn_dark="#1B3132", awn_web="#1B3132", ink="#F7EEE0",
    ),
    dict(
        key="12_peaks", name="«Хребет»", sub="Layered Peaks · геометрический пейзаж",
        desc="Кремовое небо и большое солнце из четырёх оранжево-красных сегментов, "
             "перед ним — наложенные друг на друга бирюзово-хвойные пики с кремовой "
             "гранью и тёмной полосой ельника у основания. Мотив повторяется на носу "
             "и корме; маркиза — глубокий тиль.",
        swatches=[("крем", "#F0E4CC", "небо/кузов"), ("красно-оранжевый", "#E98A2C", "солнце"),
                  ("бирюзовый", "#6E9E9D", "дальние пики"), ("хвойный тиль", "#42777C", "средние пики"),
                  ("ночной тиль", "#1D3B41", "ели/маркиза")],
        base="#EADCC0", lower=None, split=0.0, seam="#C0AD8C",
        panel="#EADCC0", door="#EADCC0", hatch=None,
        emboss="#FFF6E0", shadow="#6B5A3F",
        awn_fabric="#1F3B40", awn_dark="#102629", awn_web="#102629", ink="#F6EDD9",
    ),
    dict(
        key="13_avant", name="«Авангард»", sub="Constructivist Print · графический плакат",
        desc="Тёплый бумажный кузов и конструктивистская графика: большая красная луна, "
             "наклонные чернильные балки, серый полублок и тонкие красные и чёрные линии. "
             "Композиция собрана на бортах, носу и корме; над окнами — лишь несколько "
             "штрихов. Маркиза — чернильная.",
        swatches=[("бумага", "#F1ECE4", "кузов"), ("сигнальный красный", "#D12836", "луна/штрихи"),
                  ("чернила", "#1D2430", "балки/маркиза"), ("холодный серый", "#A9B3BF", "полублок"),
                  ("белая бумага", "#F7F3EC", "свет")],
        base="#EDE8DE", lower=None, split=0.0, seam="#B9B4AA",
        panel="#EDE8DE", door="#EDE8DE", hatch=None,
        emboss="#FFFFFF", shadow="#6B655F",
        awn_fabric="#1B212A", awn_dark="#0E1218", awn_web="#0E1218", ink="#F5EFE4",
    ),
    dict(
        key="14_balloons", name="«Полёт»", sub="Balloon Study · оливковый минимализм",
        desc="Приглушённый оливково-шалфейный кузов и связка пересекающихся воздушных "
             "шаров: горчичный, красный, кирпичный, оливковый и глубокий тиль. Тонкие "
             "чернильные нити сходятся к одному узлу; над окнами бортов парит ещё один "
             "крошечный шар. Маркиза — тёмный мох.",
        swatches=[("шалфей", "#CBC8A5", "кузов"), ("горчица", "#D29C38", "шар"),
                  ("глубокий красный", "#C13D32", "шар"), ("олива", "#87994F", "шар"),
                  ("тёмный мох", "#63733F", "нити/маркиза")],
        base="#C3C09A", lower=None, split=0.0, seam="#A6A37F",
        panel="#C3C09A", door="#C3C09A", hatch=None,
        emboss="#F7F4DD", shadow="#666343",
        awn_fabric="#3F4A32", awn_dark="#262F1E", awn_web="#262F1E", ink="#F4EDD8",
    ),
]


# ---------------------------------------------------------------------------
# pure geometry helpers
# ---------------------------------------------------------------------------
def _ridge(peaks, base=0.80, power=1.0):
    """Piecewise mountain silhouette; peaks = [(cx, halfwidth, height), ...]."""
    def f(x):
        z = base
        for cx, hw, h in peaks:
            d = abs(x - cx)
            if d < hw:
                z = max(z, base + h * (1.0 - (d / hw) ** power))
        return z
    return f


def _fuji(cx, hw, peak, base, power=0.86):
    def f(x):
        d = abs(x - cx)
        if d >= hw:
            return base
        return base + (peak - base) * (1.0 - (d / hw) ** power)
    return f


def _pines(x0, x1, count, base, height, phase=0.0):
    spacing = (x1 - x0) / count
    def f(x):
        t = ((x - x0 + phase * spacing) % spacing) / spacing
        return base + height * (1.0 - abs(2.0 * t - 1.0)) ** 1.12
    return f


def _vmax(*fns):
    return lambda x: max(fn(x) for fn in fns)


def apply_poster(key, s, rl, COL):
    """Draw one poster theme using the host render_liveries helpers."""
    side_band = rl["side_band"]
    side_sun = rl["side_sun"]
    side_stripe = rl["side_stripe"]
    RX, FY, SEGS = rl["RX"], rl["FY"], rl["STRIPE_SEGS_R"]
    xf, xr = rl["x_front_prof"], rl["x_rear_prof"]
    BASE_Y, STEP = 1.0045, 0.0015
    BOT = 0.78

    def paint(role, hexcol):
        return rl["paint_mat"](f"Livery_{key}_{role}", hexcol)

    def yside(side, layer=0):
        return side * (BASE_Y + STEP * layer)

    def band_range(name, side, x0, x1, top_fn, bot_fn, mat, layer=0, n=64):
        """Flank band; on the right it wraps onto the real entry-door relief
        (frame ring + leaf, clipped to their rounded contours) via side_art."""
        return rl["side_art"](name, side, x0, x1, top_fn, bot_fn, mat, layer=layer, n=n)

    def band(name, side, top_fn, bot_fn, mat, layer=0, n=84):
        return band_range(name, side, RX[0], RX[1], top_fn, bot_fn, mat, layer=layer, n=n)

    def disc(name, side, cx, cz, r, mat, layer=0, n=44):
        return side_sun(name, yside(side, layer), cx, cz, r, mat, side=side, n=n)

    def line(name, side, x0, z0, x1, z1, thick, mat, layer=0, n=10):
        if abs(x1 - x0) < 1e-5:
            lo, hi = min(z0, z1), max(z0, z1)
            top = lambda x, hi=hi: hi
            bot = lambda x, lo=lo: lo
            return band_range(name, side, x0, x0 + thick, top, bot, mat, layer=layer, n=n)
        slope = (z1 - z0) / (x1 - x0)
        half = thick * 0.5
        top = lambda x: z0 + slope * (x - x0) + half
        bot = lambda x: z0 + slope * (x - x0) - half
        return band_range(name, side, min(x0, x1), max(x0, x1), top, bot, mat, layer=layer, n=n)

    def cap(name, side, cx, cz, r, zt, mat, layer, n=30):
        """Circular cap above the chord z=zt (inside the disc) for striped suns."""
        if zt <= cz - r:
            half = r
        elif zt >= cz + r:
            return
        else:
            half = math.sqrt(r * r - (zt - cz) ** 2)
        half *= 0.998
        if half <= 1e-4:
            return
        top = lambda x: cz + math.sqrt(max(0.0, r * r - (x - cx) ** 2))
        bot = lambda x: max(cz - math.sqrt(max(0.0, r * r - (x - cx) ** 2)), zt)
        band_range(name, side, cx - half, cx + half, top, bot, mat, layer=layer, n=n)

    def sun_stripes(name, side, cx, cz, r, mats, cuts, layer=0):
        disc(name + "_0", side, cx, cz, r, mats[0], layer=layer, n=56)
        for i, zt in enumerate(cuts):
            cap(f"{name}_c{i + 1}", side, cx, cz, r, zt, mats[i + 1], layer + i + 1)

    # ---- front / rear walls (profile conforming) ---------------------------
    def sband(name, surf, out, y0, y1, top, bot, mat, layer=0, ny=42, nz=9):
        return rl["surf_band"](name, surf, out, y0, y1, top, bot, mat,
                               off=0.006 + STEP * layer, ny=ny, nz=nz)

    def sgrid(name, surf, out, y0, y1, z0, z1, mat, layer=0, ny=40, nz=3):
        return rl["surf_grid"](name, surf, out, y0, y1, z0, z1, mat,
                               off=0.006 + STEP * layer, ny=ny, nz=nz)

    def sdisc(name, surf, out, cy, cz, r, mat, layer=0, n=44):
        return rl["surf_sun"](name, surf, out, cy, cz, r, mat,
                              off=0.006 + STEP * layer, n=n)

    def scap(name, surf, out, cy, cz, r, zt, mat, layer, n=30):
        if zt <= cz - r:
            half = r
        elif zt >= cz + r:
            return
        else:
            half = math.sqrt(r * r - (zt - cz) ** 2)
        half *= 0.998
        if half <= 1e-4:
            return
        top = lambda y: cz + math.sqrt(max(0.0, r * r - (y - cy) ** 2))
        bot = lambda y: max(cz - math.sqrt(max(0.0, r * r - (y - cy) ** 2)), zt)
        sband(name, surf, out, cy - half, cy + half, top, bot, mat, layer=layer, ny=28, nz=8)

    def sline(name, surf, out, y0, z0, y1, z1, thick, mat, layer=0, ny=20, nz=3):
        if abs(y1 - y0) < 1e-5:
            return sband(name, surf, out, y0, y0 + thick,
                         lambda y: max(z0, z1), lambda y: min(z0, z1),
                         mat, layer=layer, ny=4, nz=8)
        slope = (z1 - z0) / (y1 - y0)
        half = thick * 0.5
        top = lambda y: z0 + slope * (y - y0) + half
        bot = lambda y: z0 + slope * (y - y0) - half
        return sband(name, surf, out, y0, y1, top, bot, mat, layer=layer, ny=ny, nz=nz)

    def ssun_stripes(name, surf, out, cy, cz, r, mats, cuts, layer=0):
        sdisc(name + "_0", surf, out, cy, cz, r, mats[0], layer=layer, n=56)
        for i, zt in enumerate(cuts):
            scap(f"{name}_c{i + 1}", surf, out, cy, cz, r, zt, mats[i + 1], layer + i + 1)

    # =====================================================================
    # 09 · ЗАКАТ / SUNSET RIDGE
    # =====================================================================
    if key == "09_sunset":
        m_orange = paint("SunOrange", "#C46A1F")
        m_red = paint("RidgeRed", "#B24C36")
        m_teal = paint("RidgeTeal", "#426B72")
        m_ink = paint("PineInk", "#1B2C36")
        m_snow = paint("SnowCream", "#F4E8D0")

        for side in (-1, 1):
            t = "R" if side < 0 else "L"
            disc(f"Sunset_Sun_{t}", side, 1.40, 1.45, 0.235, m_orange, layer=0)
            far = _ridge([(0.25, 0.52, 0.23), (0.95, 0.72, 0.34),
                          (1.75, 0.62, 0.27), (2.48, 0.50, 0.24)], base=0.89)
            band(f"Sunset_Far_{t}", side, far, lambda x: 0.82, m_teal, layer=1, n=104)
            main = _ridge([(0.62, 0.50, 0.46), (1.22, 0.72, 0.62),
                           (1.95, 0.48, 0.42), (2.62, 0.38, 0.36)], base=0.84)
            band(f"Sunset_Main_{t}", side, main, lambda x: BOT, m_red, layer=2, n=112)
            snow_top = main

            def snow_bot(x, main=main):
                b = 1.205 + 0.024 * math.sin((x - 1.22) * 48.0)
                return min(b, main(x) - 0.012)

            band_range(f"Sunset_Snow_{t}", side, 1.22 - 0.25, 1.22 + 0.25,
                       snow_top, snow_bot, m_snow, layer=3, n=30)
            fg = _ridge([(0.30, 0.55, 0.13), (1.05, 0.62, 0.14),
                         (1.82, 0.70, 0.12), (2.55, 0.45, 0.15)], base=0.865)
            fg = _vmax(fg, _pines(0.0, 2.895, 27, 0.875, 0.060, phase=0.35))
            band(f"Sunset_Fore_{t}", side, fg, lambda x: BOT, m_ink, layer=4, n=130)

        # front wall: low sun right of centre, layered ridges below the window
        sdisc("Sunset_SunFront", xf, +1, 0.52, 1.31, 0.205, m_orange, layer=0)
        ffar = _ridge([(-0.72, 0.45, 0.17), (-0.10, 0.58, 0.27),
                       (0.52, 0.46, 0.21), (0.88, 0.25, 0.17)], base=0.90)
        sband("Sunset_FarFront", xf, +1, FY[0], FY[1], ffar, lambda y: 0.82, m_teal, layer=1)
        fmain = _ridge([(-0.62, 0.55, 0.37), (-0.14, 0.52, 0.50),
                        (0.42, 0.68, 0.58), (0.86, 0.40, 0.36)], base=0.82)
        sband("Sunset_MainFront", xf, +1, FY[0], FY[1], fmain, lambda y: BOT, m_red, layer=2)

        def f_snow_bot(y):
            b = 1.18 + 0.024 * math.sin((y - 0.42) * 44.0 + 0.4)
            return min(b, fmain(y) - 0.012)

        sband("Sunset_SnowFront", xf, +1, 0.42 - 0.24, 0.42 + 0.24,
              fmain, f_snow_bot, m_snow, layer=3, ny=30, nz=7)
        ffg = _ridge([(-0.78, 0.42, 0.07), (-0.22, 0.50, 0.10),
                      (0.38, 0.52, 0.09), (0.86, 0.36, 0.10)], base=0.86)
        ffg = _vmax(ffg, _pines(FY[0], FY[1], 17, 0.88, 0.055, phase=0.2))
        sband("Sunset_ForeFront", xf, +1, FY[0], FY[1], ffg, lambda y: BOT, m_ink,
              layer=4, ny=64, nz=6)

        # rear wall: sun above the panoramic window behind the rack + ridge below
        sdisc("Sunset_SunRear", xr, -1, 0.00, 2.035, 0.150, m_orange, layer=0)
        rfar = _ridge([(-0.76, 0.40, 0.17), (-0.28, 0.48, 0.22),
                       (0.28, 0.48, 0.20), (0.78, 0.34, 0.17)], base=0.78)
        sband("Sunset_FarRear", xr, -1, FY[0], FY[1], rfar, lambda y: 0.58, m_teal,
              layer=1, ny=42)
        rmain = _ridge([(-0.72, 0.44, 0.35), (-0.20, 0.68, 0.58),
                        (0.46, 0.50, 0.40), (0.84, 0.28, 0.30)], base=0.71)
        sband("Sunset_MainRear", xr, -1, FY[0], FY[1], rmain, lambda y: 0.55, m_red,
              layer=2, ny=52)

        def r_snow_bot(y):
            b = 1.075 + 0.020 * math.sin((y + 0.20) * 48.0)
            return min(b, rmain(y) - 0.010)

        sband("Sunset_SnowRear", xr, -1, -0.20 - 0.21, -0.20 + 0.21,
              rmain, r_snow_bot, m_snow, layer=3, ny=26, nz=7)
        rfg = _ridge([(-0.78, 0.42, 0.074), (-0.26, 0.48, 0.085),
                      (0.34, 0.50, 0.085), (0.82, 0.32, 0.08)], base=0.75)
        rfg = _vmax(rfg, _pines(FY[0], FY[1], 17, 0.765, 0.045, phase=0.4))
        sband("Sunset_ForeRear", xr, -1, FY[0], FY[1], rfg, lambda y: 0.535, m_ink,
              layer=4, ny=58, nz=6)

    # =====================================================================
    # 10 · ПАРУС / SAIL & STILL
    # =====================================================================
    elif key == "10_sail":
        m_sand = paint("Sand", "#C29663")
        m_white = paint("Sail", "#F3EBDB")
        m_red = paint("HullRed", "#C23A24")
        m_ink = paint("IslandInk", "#1E3038")
        m_deepsea = paint("DeepSea", "#2F4648")
        m_lightsea = paint("LightSea", "#4A6667")
        m_sea = paint("SeaWrap", s["lower"])   # same teal as the lower shell
        SEA_TOP = s["split"] + 0.003           # 1.452: laps 16 mm over the sand

        def sailboat_side(t, side):
            # hull, sails, mast, reflection and the thin horizon/ripples
            hx0, hx1 = 1.17, 1.67
            band_range(f"Sail_Hull_{t}", side, hx0, hx1,
                       lambda x: 1.052 + 0.010 * ((x - 1.42) / 0.25) ** 2,
                       lambda x: 0.968 + 0.070 * ((x - 1.42) / 0.25) ** 2,
                       m_red, layer=3, n=28)
            band_range(f"Sail_Refl_{t}", side, 1.25, 1.60,
                       lambda x: 0.955 - 0.012 * abs(x - 1.42),
                       lambda x: 0.835 + 0.034 * math.sin((x - 1.22) * 46.0),
                       m_deepsea, layer=1, n=24)
            line(f"Sail_Mast_{t}", side, 1.408, 1.04, 1.408, 1.462, 0.014, m_ink, layer=4)
            top_main = lambda x: 1.075 + (x - 1.266) * (1.452 - 1.075) / (1.405 - 1.266)
            band_range(f"Sail_Main_{t}", side, 1.266, 1.405, top_main,
                       lambda x: 1.075, m_white, layer=3, n=22)
            top_jib = lambda x: 1.438 - (x - 1.425) * (1.438 - 1.078) / (1.604 - 1.425)
            band_range(f"Sail_Jib_{t}", side, 1.425, 1.604, top_jib,
                       lambda x: 1.078, m_white, layer=3, n=22)
            # small red pennant at the masthead
            band_range(f"Sail_Pennant_{t}", side, 1.412, 1.474,
                       lambda x: 1.462 - (x - 1.412) * 0.40,
                       lambda x: 1.438 - (x - 1.412) * 0.40, m_red, layer=5, n=10)
            # glints on the water
            line(f"Sail_GlintA_{t}", side, 1.24, 0.916, 1.42, 0.905, 0.010, m_lightsea, layer=2)
            line(f"Sail_GlintB_{t}", side, 1.45, 0.876, 1.60, 0.892, 0.008, m_lightsea, layer=2)

        for side in (-1, 1):
            t = "R" if side < 0 else "L"
            # sand horizon + fine ivory glint just under the windows; both
            # separator lines run all the way to the rear/front flank edges
            rl["side_line_to_edges"](f"Sail_Sand_{t}", side, 1.436, 1.486, m_sand, layer=1, n=120)
            rl["side_line_to_edges"](f"Sail_Horizon_{t}", side, 1.494, 1.502, m_white, layer=2, n=120)
            # sea lapping over the sand: 1.40..SEA_TOP, painted above the sand
            # (layer 1.5) and wrapped onto the entry door's frame + leaf
            rl["side_line_to_edges"](f"Sail_SeaWrap_{t}", side, 1.40, SEA_TOP, m_sea, layer=1.5, n=120)
            # dark islands sitting on the horizon near the rear
            isl = _ridge([(0.20, 0.13, 0.035), (0.34, 0.17, 0.052),
                          (0.50, 0.14, 0.035), (0.64, 0.10, 0.020)], base=1.435)
            band_range(f"Sail_Islands_{t}", side, 0.08, 0.72, isl, lambda x: 1.425,
                       m_ink, layer=2, n=34)
            # far tiny island by the nose
            isl2 = _ridge([(2.58, 0.14, 0.030), (2.74, 0.11, 0.040), (2.86, 0.08, 0.020)], base=1.435)
            band_range(f"Sail_IslandsF_{t}", side, 2.43, 2.89, isl2, lambda x: 1.425,
                       m_ink, layer=2, n=22)
            # long quiet swell lines across the sea
            band_range(f"Sail_SwellA_{t}", side, 0.15, 1.05,
                       lambda x: 1.105 + 0.012 * math.sin(x * 8.0),
                       lambda x: 1.083 + 0.012 * math.sin(x * 8.0), m_lightsea, layer=1, n=38)
            band_range(f"Sail_SwellB_{t}", side, 1.20, 2.05,
                       lambda x: 0.885 + 0.010 * math.sin(x * 7.0 + 1.0),
                       lambda x: 0.866 + 0.010 * math.sin(x * 7.0 + 1.0), m_lightsea, layer=1, n=38)
            band_range(f"Sail_SwellC_{t}", side, 0.35, 0.95,
                       lambda x: 1.255 + 0.010 * math.sin(x * 8.0 + 2.0),
                       lambda x: 1.238 + 0.010 * math.sin(x * 8.0 + 2.0), m_deepsea, layer=1, n=28)
            sailboat_side(t, side)

        # front: sand horizon, islands on the left, sailboat right of centre
        sband("Sail_SandFront", xf, +1, FY[0], FY[1], lambda y: 1.486, lambda y: 1.436, m_sand, layer=1, ny=46)
        sband("Sail_HorizonFront", xf, +1, FY[0], FY[1], lambda y: 1.502, lambda y: 1.494, m_white, layer=2, ny=46)
        sband("Sail_SeaWrapFront", xf, +1, FY[0], FY[1], lambda y: SEA_TOP, lambda y: 1.40, m_sea, layer=1.5, ny=40, nz=3)
        fisl = _ridge([(-0.74, 0.12, 0.032), (-0.60, 0.16, 0.050),
                       (-0.44, 0.12, 0.036), (-0.32, 0.08, 0.022)], base=1.435)
        sband("Sail_IslandsFront", xf, +1, -0.90, -0.20, fisl, lambda y: 1.425, m_ink, layer=2, ny=30)

        cy = 0.36
        sband("Sail_HullFront", xf, +1, cy - 0.24, cy + 0.24,
              lambda y: 1.050 + 0.010 * ((y - cy) / 0.24) ** 2,
              lambda y: 0.972 + 0.062 * ((y - cy) / 0.24) ** 2, m_red, layer=3, ny=26, nz=6)
        sband("Sail_ReflFront", xf, +1, cy - 0.16, cy + 0.16,
              lambda y: 0.952 - 0.010 * abs(y - cy),
              lambda y: 0.838 + 0.030 * math.sin((y - cy) * 44.0), m_deepsea, layer=1, ny=22, nz=8)
        sline("Sail_MastFront", xf, +1, cy - 0.012, 1.04, cy - 0.012, 1.455, 0.014, m_ink, layer=4, ny=8)
        sband("Sail_MainFront", xf, +1, cy - 0.145, cy - 0.004,
              lambda y: 1.075 + (y - (cy - 0.145)) * (1.448 - 1.075) / 0.142,
              lambda y: 1.075, m_white, layer=3, ny=16, nz=6)
        sband("Sail_JibFront", xf, +1, cy + 0.016, cy + 0.19,
              lambda y: 1.434 - (y - (cy + 0.016)) * (1.434 - 1.078) / 0.174,
              lambda y: 1.078, m_white, layer=3, ny=16, nz=6)
        sband("Sail_PennantFront", xf, +1, cy - 0.006, cy + 0.060,
              lambda y: 1.458 - (y - (cy - 0.006)) * 0.42,
              lambda y: 1.434 - (y - (cy - 0.006)) * 0.42, m_red, layer=5, ny=6, nz=2)
        sline("Sail_GlintFrontA", xf, +1, cy - 0.19, 0.916, cy - 0.01, 0.906, 0.010, m_lightsea, layer=2, ny=12)
        sline("Sail_GlintFrontB", xf, +1, cy + 0.05, 0.878, cy + 0.19, 0.892, 0.008, m_lightsea, layer=2, ny=10)
        for i, yy in enumerate((-0.82, -0.52, 0.72, 0.88)):
            sline(f"Sail_SeaLineFront{i}", xf, +1, yy - 0.10, 0.92 + 0.07 * (i % 2),
                  yy + 0.10, 0.92 + 0.07 * (i % 2), 0.010, m_lightsea, layer=1, ny=8)

        # rear: sand + horizon sit at the SAME heights as both flanks
        # (1.436-1.486 and 1.494-1.502); the painted sea reaches 1.452
        sband("Sail_SandRear", xr, -1, FY[0], FY[1], lambda y: 1.486, lambda y: 1.436, m_sand, layer=1, ny=44)
        sband("Sail_HorizonRear", xr, -1, FY[0], FY[1], lambda y: 1.502, lambda y: 1.494, m_white, layer=2, ny=44)
        sband("Sail_SeaWrapRear", xr, -1, FY[0], FY[1], lambda y: SEA_TOP, lambda y: 1.40, m_sea, layer=1.5, ny=44, nz=3)
        risl = _ridge([(-0.82, 0.12, 0.030), (-0.66, 0.17, 0.048),
                       (-0.48, 0.15, 0.036), (-0.34, 0.10, 0.022)], base=1.435)
        sband("Sail_IslandsRear", xr, -1, -0.94, -0.24, risl, lambda y: 1.425, m_ink, layer=2, ny=28)
        ry = 0.30
        sband("Sail_HullRear", xr, -1, ry - 0.19, ry + 0.19,
              lambda y: 0.948 + 0.010 * ((y - ry) / 0.19) ** 2,
              lambda y: 0.886 + 0.048 * ((y - ry) / 0.19) ** 2, m_red, layer=3, ny=22, nz=6)
        sband("Sail_ReflRear", xr, -1, ry - 0.13, ry + 0.13,
              lambda y: 0.875 - 0.008 * abs(y - ry),
              lambda y: 0.672 + 0.028 * math.sin((y - ry) * 52.0), m_deepsea, layer=1, ny=20, nz=10)
        sline("Sail_MastRear", xr, -1, ry - 0.010, 0.94, ry - 0.010, 1.302, 0.012, m_ink, layer=4, ny=8)
        sband("Sail_MainRear", xr, -1, ry - 0.125, ry - 0.004,
              lambda y: 0.985 + (y - (ry - 0.125)) * (1.294 - 0.985) / 0.122,
              lambda y: 0.985, m_white, layer=3, ny=14, nz=6)
        sband("Sail_JibRear", xr, -1, ry + 0.015, ry + 0.16,
              lambda y: 1.290 - (y - (ry + 0.015)) * (1.290 - 0.982) / 0.146,
              lambda y: 0.982, m_white, layer=3, ny=14, nz=6)
        sline("Sail_GlintRearA", xr, -1, ry - 0.15, 0.838, ry - 0.01, 0.830, 0.009, m_lightsea, layer=2, ny=10)
        sline("Sail_GlintRearB", xr, -1, ry + 0.04, 0.806, ry + 0.15, 0.818, 0.008, m_lightsea, layer=2, ny=10)

    # =====================================================================
    # 11 · ФУДЗИ / FUJI & BLOOM
    # =====================================================================
    elif key == "11_fuji":
        m_fuji = paint("FujiCoral", "#B75044")
        m_far = paint("FarHills", "#6B9A99")
        m_snow = paint("Snow", "#F4EDDC")
        m_branch = paint("Branch", "#3A302B")
        m_pink = paint("Petal", "#F1BEC7")
        m_rose = paint("PetalHeart", "#DE96A8")
        m_cyan = paint("Baseline", "#28494B")

        def blossom(side, tag, bx, bz, br):
            for k in range(5):
                a = 2.0 * math.pi * k / 5.0 + 0.35
                disc(f"Fuji_Blossom_{tag}_p{k}", side, bx + 0.56 * br * math.cos(a),
                     bz + 0.56 * br * math.sin(a), 0.46 * br, m_pink, layer=5, n=14)
            disc(f"Fuji_Blossom_{tag}_heart", side, bx, bz, 0.24 * br, m_rose, layer=6, n=12)
            disc(f"Fuji_Blossom_{tag}_dot", side, bx, bz, 0.09 * br, m_snow, layer=7, n=10)

        for side in (-1, 1):
            t = "R" if side < 0 else "L"
            # teal ground line, distant hills, Fuji, snow cap
            band(f"Fuji_Base_{t}", side, lambda x: 0.866, lambda x: BOT, m_cyan, layer=0, n=90)
            far = _ridge([(0.28, 0.42, 0.18), (0.86, 0.55, 0.26),
                          (1.65, 0.50, 0.22), (2.36, 0.50, 0.20), (2.78, 0.30, 0.17)], base=0.875)
            band(f"Fuji_Far_{t}", side, far, lambda x: 0.84, m_far, layer=1, n=104)
            f = _fuji(1.10, 0.94, 1.455, 0.82)
            band_range(f"Fuji_Main_{t}", side, 0.16, 2.04, f, lambda x: 0.815, m_fuji, layer=2, n=86)

            def snow_bot(x, f=f):
                b = 1.205 + 0.026 * math.sin((x - 1.10) * 64.0)
                return min(b, f(x) - 0.010)

            band_range(f"Fuji_Snow_{t}", side, 1.10 - 0.265, 1.10 + 0.265,
                       f, snow_bot, m_snow, layer=3, n=32)
            # sakura branch above the windows (clear of glass on both flanks)
            segs = [((0.10, 2.28), (0.34, 2.22), 0.030),
                    ((0.34, 2.22), (0.62, 2.13), 0.025),
                    ((0.62, 2.13), (0.90, 2.16), 0.020),
                    ((0.90, 2.16), (1.22, 2.08), 0.015),
                    ((0.34, 2.22), (0.48, 2.33), 0.017),
                    ((0.62, 2.13), (0.72, 2.045), 0.014),
                    ((0.90, 2.16), (1.01, 2.27), 0.012),
                    ((0.48, 2.33), (0.64, 2.31), 0.010)]
            for i, ((x0, z0), (x1, z1), th) in enumerate(segs):
                line(f"Fuji_Branch_{t}{i}", side, x0, z0, x1, z1, th, m_branch, layer=4, n=10)
            blossoms = [(0.16, 2.27, 0.062), (0.36, 2.30, 0.070), (0.50, 2.335, 0.058),
                        (0.64, 2.31, 0.066), (0.73, 2.045, 0.050), (0.87, 2.20, 0.066),
                        (1.00, 2.265, 0.056), (1.16, 2.12, 0.060), (1.32, 2.095, 0.050)]
            for i, (bx, bz, br) in enumerate(blossoms):
                blossom(side, f"{t}{i}", bx, bz, br)
            for i, (bx, bz, br) in enumerate([(0.28, 2.16, 0.034), (0.59, 2.19, 0.034),
                                               (0.73, 2.30, 0.032), (1.06, 2.135, 0.032)]):
                disc(f"Fuji_Bud_{t}{i}", side, bx, bz, br, m_pink, layer=5, n=12)
            # the main flowering bough lives in the clear bay between the
            # window and the door, so it reads in every season and orbit
            bay_segs = [((1.68, 1.54), (1.60, 1.72), 0.026),
                        ((1.60, 1.72), (1.50, 1.91), 0.024),
                        ((1.50, 1.91), (1.44, 2.08), 0.020),
                        ((1.44, 2.08), (1.34, 2.23), 0.016),
                        ((1.60, 1.72), (1.44, 1.68), 0.014),
                        ((1.50, 1.91), (1.30, 1.88), 0.014),
                        ((1.50, 1.91), (1.66, 2.02), 0.013),
                        ((1.44, 2.08), (1.24, 2.14), 0.012),
                        ((1.44, 2.08), (1.61, 2.23), 0.012)]
            for i, ((x0, z0), (x1, z1), th) in enumerate(bay_segs):
                line(f"Fuji_BayBranch_{t}{i}", side, x0, z0, x1, z1, th, m_branch, layer=4, n=10)
            bay_blooms = [(1.635, 1.61, 0.058), (1.47, 1.69, 0.050), (1.565, 1.835, 0.060),
                          (1.315, 1.885, 0.056), (1.48, 2.005, 0.066), (1.635, 2.035, 0.052),
                          (1.325, 2.105, 0.056), (1.43, 2.195, 0.060), (1.265, 2.155, 0.042),
                          (1.595, 2.235, 0.044)]
            for i, (bx, bz, br) in enumerate(bay_blooms):
                blossom(side, f"{t}bay{i}", bx, bz, br)
            # drifting petals in the clear strip by the door
            for i, (bx, bz, br) in enumerate([(1.50, 2.19, 0.026), (1.60, 2.10, 0.022),
                                               (1.45, 2.31, 0.020), (1.30, 1.58, 0.020)]):
                disc(f"Fuji_Drift_{t}{i}", side, bx, bz, br, m_pink, layer=5, n=12)

        # front: Fuji under the window, petals drifting over the slopes
        sband("Fuji_BaseFront", xf, +1, FY[0], FY[1], lambda y: 0.866, lambda y: BOT, m_cyan, layer=0, ny=46)
        ffar = _ridge([(-0.78, 0.42, 0.16), (-0.28, 0.50, 0.24),
                       (0.56, 0.50, 0.22), (0.90, 0.26, 0.17)], base=0.875)
        sband("Fuji_FarFront", xf, +1, FY[0], FY[1], ffar, lambda y: 0.84, m_far, layer=1, ny=42)
        ff = _fuji(0.26, 0.92, 1.435, 0.815)
        sband("Fuji_MainFront", xf, +1, FY[0], FY[1], ff, lambda y: 0.81, m_fuji, layer=2, ny=54, nz=10)

        def ff_snow_bot(y):
            b = 1.19 + 0.024 * math.sin((y - 0.26) * 60.0)
            return min(b, ff(y) - 0.010)

        sband("Fuji_SnowFront", xf, +1, 0.26 - 0.26, 0.26 + 0.26,
              ff, ff_snow_bot, m_snow, layer=3, ny=32, nz=8)
        for i, (yy, zz, rr) in enumerate([(0.66, 1.12, 0.028), (0.72, 1.34, 0.024),
                                           (-0.86, 1.36, 0.024), (-0.48, 1.38, 0.018),
                                           (0.82, 0.98, 0.020)]):
            sdisc(f"Fuji_PetalFront{i}", xf, +1, yy, zz, rr, m_pink, layer=4, n=12)
        sline("Fuji_BlossomFront", xf, +1, -0.86, 1.02, -0.66, 1.11, 0.014, m_branch, layer=4, ny=8)
        # a small flowering sprig on the clear right-hand side of the nose
        front_segs = [((0.93, 1.135), (0.80, 1.275), 0.016),
                      ((0.80, 1.275), (0.86, 1.415), 0.014),
                      ((0.86, 1.415), (0.71, 1.365), 0.012),
                      ((0.73, 1.255), (0.61, 1.215), 0.011)]
        for i, ((y0, z0), (y1, z1), th) in enumerate(front_segs):
            sline(f"Fuji_SprigFront{i}", xf, +1, y0, z0, y1, z1, th, m_branch, layer=4, ny=8)
        for i, (yy, zz, rr) in enumerate([(0.885, 1.185, 0.052), (0.75, 1.295, 0.060),
                                           (0.845, 1.415, 0.054), (0.665, 1.375, 0.046),
                                           (0.615, 1.225, 0.044), (0.955, 1.365, 0.040)]):
            sdisc(f"Fuji_FrontBloom{i}a", xf, +1, yy, zz, rr * 0.58, m_pink, layer=5, n=22)
            sdisc(f"Fuji_FrontBloom{i}b", xf, +1, yy, zz, rr * 0.27, m_rose, layer=6, n=18)
            sdisc(f"Fuji_FrontBloom{i}c", xf, +1, yy, zz, rr * 0.10, m_snow, layer=7, n=12)

        # rear: compact Fuji below the window, petals above it
        sband("Fuji_BaseRear", xr, -1, FY[0], FY[1], lambda y: 0.625, lambda y: 0.545, m_cyan, layer=0, ny=46)
        rfar = _ridge([(-0.82, 0.36, 0.13), (-0.35, 0.44, 0.18),
                       (0.40, 0.46, 0.19), (0.84, 0.28, 0.14)], base=0.67)
        sband("Fuji_FarRear", xr, -1, FY[0], FY[1], rfar, lambda y: 0.62, m_far, layer=1, ny=42)
        rf = _fuji(-0.08, 0.92, 1.325, 0.575)
        sband("Fuji_MainRear", xr, -1, FY[0], FY[1], rf, lambda y: 0.57, m_fuji, layer=2, ny=54, nz=10)

        def rf_snow_bot(y):
            b = 1.085 + 0.022 * math.sin((y + 0.08) * 60.0)
            return min(b, rf(y) - 0.010)

        sband("Fuji_SnowRear", xr, -1, -0.08 - 0.255, -0.08 + 0.255,
              rf, rf_snow_bot, m_snow, layer=3, ny=30, nz=8)
        for i, (yy, zz, rr) in enumerate([(0.58, 2.10, 0.030), (0.74, 2.01, 0.022),
                                           (-0.78, 2.04, 0.024)]):
            sdisc(f"Fuji_PetalRear{i}", xr, -1, yy, zz, rr, m_pink, layer=4, n=12)
        for i, (yy, zz, rr) in enumerate([(0.74, 0.98, 0.034), (-0.84, 1.12, 0.030),
                                           (0.18, 0.66, 0.026), (-0.10, 1.19, 0.022)]):
            sdisc(f"Fuji_PetalRearLow{i}", xr, -1, yy, zz, rr, m_pink, layer=4, n=12)
        sline("Fuji_BranchRear", xr, -1, 0.48, 2.15, 0.82, 2.08, 0.012, m_branch, layer=3, ny=8)
        sdisc("Fuji_BloomRearA", xr, -1, 0.66, 2.13, 0.045, m_pink, layer=4, n=16)
        sdisc("Fuji_BloomRearB", xr, -1, 0.80, 2.075, 0.038, m_pink, layer=4, n=16)

    # =====================================================================
    # 12 · ХРЕБЕТ / LAYERED PEAKS
    # =====================================================================
    elif key == "12_peaks":
        m_gold = paint("SunGold", "#D9911F")
        m_amber = paint("SunAmber", "#C7741B")
        m_orange = paint("SunOrange", "#B95520")
        m_redorange = paint("SunRed", "#A63C22")
        m_light = paint("PeakLight", "#4D7D7E")
        m_mid = paint("PeakMid", "#2F5E63")
        m_dark = paint("PeakDark", "#1D454C")
        m_deep = paint("PinesDeep", "#142F35")
        m_cream = paint("FacetCream", "#EAD9B9")
        sun_mats = [m_gold, m_amber, m_orange, m_redorange]
        cuts = [1.075, 1.205, 1.315]

        for side in (-1, 1):
            t = "R" if side < 0 else "L"
            sun_stripes(f"Peaks_Sun_{t}", side, 1.20, 1.18, 0.285, sun_mats, cuts, layer=0)
            back = _ridge([(0.30, 0.44, 0.28), (0.90, 0.52, 0.40),
                           (1.62, 0.56, 0.36), (2.42, 0.50, 0.30)], base=0.84)
            band(f"Peaks_Back_{t}", side, back, lambda x: BOT, m_light, layer=4, n=96)
            mid = _ridge([(0.20, 0.48, 0.24), (0.72, 0.42, 0.36),
                          (1.62, 0.62, 0.38), (2.58, 0.46, 0.27)], base=0.82, power=1.0)
            band(f"Peaks_Mid_{t}", side, mid, lambda x: BOT, m_mid, layer=5, n=104)
            dark = _ridge([(0.42, 0.48, 0.30), (1.38, 0.54, 0.42),
                           (2.22, 0.48, 0.34), (2.78, 0.26, 0.22)], base=0.80)
            band(f"Peaks_Front_{t}", side, dark, lambda x: BOT, m_dark, layer=6, n=104)
            facet = _ridge([(1.56, 0.22, 0.31), (0.70, 0.11, 0.12), (2.40, 0.13, 0.13)], base=0.94)
            band(f"Peaks_Facet_{t}", side, facet, lambda x: 0.94, m_cream, layer=7, n=52)
            fg = _ridge([(0.24, 0.38, 0.08), (1.05, 0.42, 0.085),
                         (1.82, 0.44, 0.080), (2.58, 0.36, 0.085)], base=0.855)
            fg = _vmax(fg, _pines(0.0, 2.895, 34, 0.865, 0.062, phase=0.25))
            band(f"Peaks_Fore_{t}", side, fg, lambda x: BOT, m_deep, layer=8, n=140)

        # front wall
        ssun_stripes("Peaks_SunFront", xf, +1, 0.26, 1.165, 0.255, sun_mats, [1.075, 1.19, 1.29], layer=0)
        fback = _ridge([(-0.72, 0.40, 0.21), (-0.18, 0.48, 0.33),
                        (0.62, 0.46, 0.29), (0.92, 0.24, 0.22)], base=0.82)
        sband("Peaks_BackFront", xf, +1, FY[0], FY[1], fback, lambda y: BOT, m_light, layer=4, ny=42)
        fmid = _ridge([(-0.80, 0.38, 0.20), (-0.36, 0.42, 0.28),
                       (0.36, 0.54, 0.35), (0.88, 0.30, 0.24)], base=0.80)
        sband("Peaks_MidFront", xf, +1, FY[0], FY[1], fmid, lambda y: BOT, m_mid, layer=5, ny=46)
        fdark = _ridge([(-0.54, 0.44, 0.29), (0.10, 0.50, 0.36),
                        (0.72, 0.42, 0.27), (0.94, 0.18, 0.20)], base=0.80)
        sband("Peaks_FrontFront", xf, +1, FY[0], FY[1], fdark, lambda y: BOT, m_dark, layer=6, ny=46)
        ffacet = _ridge([(0.26, 0.20, 0.24), (-0.46, 0.10, 0.09), (0.78, 0.10, 0.09)], base=0.93)
        sband("Peaks_FacetFront", xf, +1, FY[0], FY[1], ffacet, lambda y: 0.93, m_cream, layer=7, ny=32)
        ffg = _ridge([(-0.80, 0.36, 0.07), (-0.22, 0.40, 0.08),
                      (0.40, 0.42, 0.075), (0.86, 0.30, 0.08)], base=0.855)
        ffg = _vmax(ffg, _pines(FY[0], FY[1], 22, 0.865, 0.054, phase=0.2))
        sband("Peaks_ForeFront", xf, +1, FY[0], FY[1], ffg, lambda y: BOT, m_deep, layer=8, ny=64, nz=6)

        # rear wall: small striped sun above the window, ridges below
        ssun_stripes("Peaks_SunRear", xr, -1, 0.00, 2.045, 0.155, sun_mats, [2.005, 2.060, 2.105], layer=0)
        rback = _ridge([(-0.78, 0.40, 0.24), (-0.26, 0.48, 0.34),
                        (0.42, 0.50, 0.31), (0.84, 0.32, 0.25)], base=0.70)
        sband("Peaks_BackRear", xr, -1, FY[0], FY[1], rback, lambda y: 0.55, m_light, layer=4, ny=42)
        rmid = _ridge([(-0.80, 0.36, 0.19), (-0.28, 0.46, 0.31),
                       (0.38, 0.50, 0.32), (0.86, 0.32, 0.24)], base=0.68)
        sband("Peaks_MidRear", xr, -1, FY[0], FY[1], rmid, lambda y: 0.55, m_mid, layer=5, ny=46)
        rdark = _ridge([(-0.52, 0.42, 0.26), (0.00, 0.48, 0.34),
                        (0.62, 0.48, 0.28), (0.94, 0.18, 0.20)], base=0.68)
        sband("Peaks_FrontRear", xr, -1, FY[0], FY[1], rdark, lambda y: 0.55, m_dark, layer=6, ny=48)
        rfacet = _ridge([(0.14, 0.19, 0.21), (-0.54, 0.09, 0.08), (0.66, 0.09, 0.08)], base=0.80)
        sband("Peaks_FacetRear", xr, -1, FY[0], FY[1], rfacet, lambda y: 0.80, m_cream, layer=7, ny=32)
        rfg = _ridge([(-0.82, 0.34, 0.06), (-0.24, 0.40, 0.066),
                      (0.36, 0.40, 0.064), (0.84, 0.32, 0.066)], base=0.715)
        rfg = _vmax(rfg, _pines(FY[0], FY[1], 22, 0.725, 0.046, phase=0.35))
        sband("Peaks_ForeRear", xr, -1, FY[0], FY[1], rfg, lambda y: 0.535, m_deep, layer=8, ny=62, nz=6)

    # =====================================================================
    # 13 · АВАНГАРД / CONSTRUCTIVIST PRINT
    # =====================================================================
    elif key == "13_avant":
        m_red = paint("SignalRed", "#B51F28")
        m_ink = paint("Ink", "#151B24")
        m_gray = paint("CoolGray", "#8893A3")

        for side in (-1, 1):
            t = "R" if side < 0 else "L"
            disc(f"Avant_Disc_{t}", side, 1.13, 1.15, 0.295, m_red, layer=0, n=56)
            line(f"Avant_Gray_{t}", side, 0.26, 0.905, 1.18, 1.135, 0.070, m_gray, layer=1, n=20)
            line(f"Avant_InkA_{t}", side, 0.10, 0.975, 0.95, 1.225, 0.255, m_ink, layer=2, n=24)
            line(f"Avant_InkB_{t}", side, 0.76, 1.320, 1.70, 1.005, 0.170, m_ink, layer=2, n=24)
            band_range(f"Avant_InkSq_{t}", side, 0.23, 0.375, lambda x: 1.365, lambda x: 1.265, m_ink, layer=2, n=8)
            band_range(f"Avant_RedSq_{t}", side, 1.575, 1.675, lambda x: 1.435, lambda x: 1.36, m_red, layer=3, n=8)
            band_range(f"Avant_GraySq_{t}", side, 1.54, 1.685, lambda x: 0.915, lambda x: 0.865, m_gray, layer=2, n=8)
            for i, (a, b, c, d, th) in enumerate([
                (0.57, 0.845, 1.065, 1.075, 0.021),
                (0.66, 0.845, 1.155, 1.075, 0.021),
                (0.75, 0.845, 1.245, 1.075, 0.021),
                (1.26, 1.235, 1.50, 1.335, 0.016),
            ]):
                line(f"Avant_RedLine_{t}{i}", side, a, b, c, d, th, m_red, layer=4, n=14)
            for i, (a, b, c, d, th) in enumerate([
                (0.17, 1.405, 0.62, 1.445, 0.013),
                (1.47, 1.29, 1.725, 1.17, 0.012),
                (0.28, 1.11, 0.74, 0.97, 0.011),
            ]):
                line(f"Avant_InkLine_{t}{i}", side, a, b, c, d, th, m_ink, layer=4, n=14)
            # airy accents above the windows
            line(f"Avant_TopRed_{t}", side, 0.34, 2.305, 0.72, 2.105, 0.017, m_red, layer=1, n=12)
            line(f"Avant_TopInk_{t}", side, 0.83, 2.075, 1.26, 2.235, 0.012, m_ink, layer=1, n=12)
            band_range(f"Avant_TopSq_{t}", side, 1.36, 1.445, lambda x: 2.155, lambda x: 2.07, m_ink, layer=1, n=8)
            disc(f"Avant_TopDot_{t}", side, 0.22, 2.12, 0.035, m_red, layer=1, n=16)
            # narrow front section beyond the door
            line(f"Avant_FrontInk_{t}", side, 2.43, 0.95, 2.82, 1.22, 0.060, m_ink, layer=2, n=14)
            line(f"Avant_FrontRed_{t}", side, 2.40, 0.90, 2.85, 1.20, 0.024, m_red, layer=3, n=14)
            line(f"Avant_FrontHair_{t}", side, 2.46, 1.34, 2.80, 1.12, 0.012, m_ink, layer=2, n=10)

        # front wall
        sdisc("Avant_DiscFront", xf, +1, 0.34, 1.14, 0.225, m_red, layer=0, n=52)
        sline("Avant_GrayFront", xf, +1, 0.00, 0.93, 0.88, 1.11, 0.060, m_gray, layer=1, ny=16)
        sline("Avant_InkFrontA", xf, +1, -0.62, 0.965, 0.28, 1.24, 0.180, m_ink, layer=2, ny=22, nz=5)
        sline("Avant_InkFrontB", xf, +1, 0.22, 1.32, 0.95, 1.04, 0.120, m_ink, layer=2, ny=20, nz=5)
        sband("Avant_InkSqFront", xf, +1, -0.72, -0.58, lambda y: 1.36, lambda y: 1.27, m_ink, layer=2, ny=8, nz=5)
        sband("Avant_RedSqFront", xf, +1, 0.76, 0.86, lambda y: 1.43, lambda y: 1.35, m_red, layer=3, ny=8, nz=5)
        for i, (a, b, c, d, th) in enumerate([
            (-0.38, 0.84, 0.02, 1.06, 0.019), (-0.28, 0.84, 0.12, 1.06, 0.019),
            (0.55, 1.20, 0.78, 1.335, 0.015),
        ]):
            sline(f"Avant_RedLineFront{i}", xf, +1, a, b, c, d, th, m_red, layer=4, ny=12, nz=2)
        for i, (a, b, c, d, th) in enumerate([(-0.80, 1.40, -0.30, 1.45, 0.012),
                                               (0.44, 1.17, 0.86, 1.05, 0.011)]):
            sline(f"Avant_InkLineFront{i}", xf, +1, a, b, c, d, th, m_ink, layer=4, ny=10, nz=2)

        # rear wall
        sdisc("Avant_DiscRear", xr, -1, -0.14, 1.105, 0.195, m_red, layer=0, n=52)
        sline("Avant_GrayRear", xr, -1, -0.86, 0.74, 0.14, 0.96, 0.060, m_gray, layer=1, ny=16)
        sline("Avant_InkRearA", xr, -1, -0.88, 0.67, -0.06, 0.93, 0.150, m_ink, layer=2, ny=22, nz=5)
        sline("Avant_InkRearB", xr, -1, -0.20, 1.265, 0.84, 0.955, 0.140, m_ink, layer=2, ny=24, nz=5)
        sband("Avant_RedSqRear", xr, -1, 0.70, 0.84, lambda y: 1.19, lambda y: 1.10, m_red, layer=3, ny=8, nz=5)
        sband("Avant_InkSqRear", xr, -1, -0.90, -0.76, lambda y: 0.97, lambda y: 0.87, m_ink, layer=2, ny=8, nz=5)
        for i, (a, b, c, d, th) in enumerate([(-0.62, 0.61, -0.16, 0.80, 0.019),
                                               (-0.52, 0.61, -0.06, 0.80, 0.019),
                                               (0.30, 1.06, 0.60, 1.22, 0.015)]):
            sline(f"Avant_RedLineRear{i}", xr, -1, a, b, c, d, th, m_red, layer=4, ny=12, nz=2)
        for i, (a, b, c, d, th) in enumerate([(-0.88, 1.20, -0.38, 1.30, 0.011),
                                               (0.22, 1.28, 0.88, 1.12, 0.011)]):
            sline(f"Avant_InkLineRear{i}", xr, -1, a, b, c, d, th, m_ink, layer=4, ny=10, nz=2)
        sdisc("Avant_TopDotRear", xr, -1, 0.52, 2.09, 0.036, m_red, layer=1, n=16)
        sline("Avant_TopHairRear", xr, -1, 0.24, 2.03, 0.70, 2.16, 0.012, m_ink, layer=1, ny=10)

    # =====================================================================
    # 14 · ПОЛЁТ / BALLOON STUDY
    # =====================================================================
    elif key == "14_balloons":
        m_mustard = paint("Mustard", "#C08A22")
        m_red = paint("DeepRed", "#A82F28")
        m_brick = paint("Brick", "#AD4A2F")
        m_orange = paint("Orange", "#B55A25")
        m_green = paint("Olive", "#6E7F3F")
        m_teal = paint("Teal", "#25564A")
        m_moss = paint("Moss", "#4E5C34")
        m_string = paint("StringInk", "#2D3026")

        def balloon(side, tag, cx, cz, r, mat, layer):
            disc(f"Balloon_{tag}", side, cx, cz, r, mat, layer=layer, n=48)

        for side in (-1, 1):
            t = "R" if side < 0 else "L"
            # cluster in the clear bay between the window and the door
            target = (1.43, 0.835)
            cluster = [
                ("Mustard", 1.405, 1.490, 0.190, m_mustard, 0),
                ("Orange", 1.562, 1.372, 0.128, m_orange, 1),
                ("Olive", 1.468, 1.212, 0.125, m_green, 1),
                ("Red", 1.360, 1.298, 0.162, m_red, 2),
                ("Teal", 1.248, 1.270, 0.108, m_teal, 3),
                ("Brick", 1.588, 1.278, 0.098, m_brick, 3),
                ("Moss", 1.375, 1.135, 0.098, m_moss, 4),
            ]
            for tag, cx, cz, r, mat, layer in cluster:
                balloon(side, f"{t}_{tag}", cx, cz, r, mat, layer)
            # thin strings fanning to a single knot, then one long line down
            for i, (tag, cx, cz, r, mat, layer) in enumerate(cluster):
                line(f"Balloon_String_{t}{i}", side, cx, cz - r * 0.72,
                     target[0], target[1], 0.010, m_string, layer=5, n=12)
            line(f"Balloon_Knot_{t}", side, target[0], target[1], target[0] + 0.012, 0.795,
                 0.012, m_string, layer=5, n=4)
            # a tiny stray balloon above the window
            balloon(side, f"{t}_Stray", 1.56, 2.155, 0.060, m_mustard, 1)
            line(f"Balloon_StrayString_{t}", side, 1.56, 2.10, 1.545, 1.995, 0.009, m_string, layer=2, n=8)
            disc(f"Balloon_StrayKnot_{t}", side, 1.56, 2.09, 0.014, m_brick, layer=2, n=12)

        # front: cluster right of centre, strings gathered below it
        ftarget = (0.545, 0.842)
        fcluster = [
            ("Mustard", 0.505, 1.402, 0.138, m_mustard, 0),
            ("Orange", 0.642, 1.312, 0.095, m_orange, 1),
            ("Olive", 0.572, 1.182, 0.095, m_green, 1),
            ("Red", 0.410, 1.262, 0.130, m_red, 2),
            ("Teal", 0.272, 1.248, 0.086, m_teal, 3),
            ("Brick", 0.662, 1.232, 0.076, m_brick, 3),
            ("Moss", 0.462, 1.108, 0.078, m_moss, 4),
        ]
        for tag, cy, cz, r, mat, layer in fcluster:
            sdisc(f"Balloon_Front_{tag}", xf, +1, cy, cz, r, mat, layer=layer, n=44)
        for i, (tag, cy, cz, r, mat, layer) in enumerate(fcluster):
            sline(f"Balloon_FrontString{i}", xf, +1, cy, cz - r * 0.72,
                  ftarget[0], ftarget[1], 0.010, m_string, layer=5, ny=10, nz=2)
        sline("Balloon_FrontKnot", xf, +1, ftarget[0], ftarget[1], ftarget[0] + 0.010, 0.80,
              0.011, m_string, layer=5, ny=4, nz=2)
        sdisc("Balloon_FrontStray", xf, +1, -0.62, 2.12, 0.050, m_mustard, layer=1, n=36)
        sline("Balloon_FrontStrayString", xf, +1, -0.62, 2.07, -0.60, 1.99, 0.008, m_string, layer=2, ny=8)

        # rear: compact cluster below the panoramic window
        rtarget = (0.355, 0.725)
        rcluster = [
            ("Mustard", 0.335, 1.212, 0.120, m_mustard, 0),
            ("Orange", 0.470, 1.152, 0.086, m_orange, 1),
            ("Olive", 0.432, 1.032, 0.092, m_green, 1),
            ("Red", 0.212, 1.086, 0.132, m_red, 2),
            ("Teal", 0.086, 1.080, 0.082, m_teal, 3),
            ("Brick", 0.500, 1.072, 0.068, m_brick, 3),
            ("Moss", 0.272, 0.972, 0.088, m_moss, 4),
        ]
        for tag, cy, cz, r, mat, layer in rcluster:
            sdisc(f"Balloon_Rear_{tag}", xr, -1, cy, cz, r, mat, layer=layer, n=44)
        for i, (tag, cy, cz, r, mat, layer) in enumerate(rcluster):
            sline(f"Balloon_RearString{i}", xr, -1, cy, cz - r * 0.72,
                  rtarget[0], rtarget[1], 0.009, m_string, layer=5, ny=10, nz=2)
        sline("Balloon_RearKnot", xr, -1, rtarget[0], rtarget[1], rtarget[0] + 0.01, 0.60,
              0.010, m_string, layer=5, ny=4, nz=2)
        sdisc("Balloon_RearStray", xr, -1, 0.62, 2.03, 0.044, m_mustard, layer=1, n=32)
        sline("Balloon_RearStrayString", xr, -1, 0.62, 1.986, 0.61, 1.90, 0.008, m_string, layer=2, ny=8)
