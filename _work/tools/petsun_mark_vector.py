"""PETSUN monogram -- hand-built vector analog (cubic Beziers through measured anchors).
Coordinates are in the 512x512 design space of the brand mark; y down.
"""
import numpy as np
from PIL import Image, ImageDraw

def bezier(p0, p1, p2, p3, n=32):
    t = np.linspace(0.0, 1.0, n, endpoint=False)[:, None]
    p0, p1, p2, p3 = map(lambda p: np.array(p, dtype=float), (p0, p1, p2, p3))
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * (t ** 2) * p2 + (t ** 3) * p3

def chain(anchors, corners, closed=False, samples=28):
    """Return dense polyline through anchors. corners: indices of sharp anchors (tangent breaks)."""
    A = [np.array(p, dtype=float) for p in anchors]
    n = len(A)
    corners = sorted(set(corners) | ({0, n - 1} if not closed else set()))
    polys = []
    for k in range(len(corners) - 1):
        i0, i1 = corners[k], corners[k + 1]
        P = A[i0:i1 + 1]
        m = len(P)
        if m < 2:
            continue
        T = []
        for j in range(m):
            if j == 0:
                T.append(P[1] - P[0])
            elif j == m - 1:
                T.append(P[-1] - P[-2])
            else:
                T.append(0.5 * (P[j + 1] - P[j - 1]))
        pts = []
        for j in range(m - 1):
            c1 = P[j] + T[j] / 3.0
            c2 = P[j + 1] - T[j + 1] / 3.0
            pts.append(bezier(P[j], c1, c2, P[j + 1], samples))
        pts.append(P[-1][None, :])
        polys.append(np.vstack(pts))
    return np.vstack(polys)

# ----------------------------------------------------------------------------- shapes
# 1) S-swoosh (top-left arc -> belly -> diagonal spine -> large lower bowl)
S_outer_to_notch = [
    (150.5, 3.5), (140, 9), (131, 15), (122, 23), (113, 32), (104, 43), (96, 55), (89, 68),
    (83.5, 82), (79.5, 97), (77.3, 112), (77.2, 126), (79.5, 141), (83.5, 155), (87.5, 168),
    (92, 180), (96, 189), (100, 198), (103.5, 205), (110, 212), (121, 221), (136, 231),
    (152, 242), (170, 252), (199, 266), (228, 280),
]
S_notch_to_bottom = [
    (228, 280), (256, 294), (283, 308), (305, 322), (322, 336), (336, 350), (346, 364),
    (353, 378), (358, 392), (361, 406), (361.5, 420), (359, 434), (355, 448), (348, 462),
    (337, 476), (322, 490), (302, 503), (295.5, 510.5),
]
S_bottom_to_top = [
    (295.5, 510.5), (305, 505), (318, 501), (332, 496), (346, 490), (360, 483), (372, 479),
    (383, 474), (397, 462), (410, 448), (420, 434), (426, 420), (430, 406), (432, 392),
    (431, 378), (429, 364), (425, 350), (418, 336), (409, 322), (396, 308), (380, 294),
    (363, 280), (344, 266), (323, 252), (298, 238), (269, 224), (241, 210), (213, 196),
    (190, 182), (170, 168), (155, 154), (143, 140), (135, 126), (128, 112), (125, 98),
    (123, 84), (122, 70), (124, 56), (127, 42), (133, 28), (142, 14), (150, 4),
]
S = chain(S_outer_to_notch[:-1] + S_notch_to_bottom, [0, len(S_outer_to_notch) - 1 + len(S_notch_to_bottom) - 1])
S = np.vstack([S, chain(S_bottom_to_top, [0, len(S_bottom_to_top) - 1])])

# 2) upper stem (flared top-left, diagonal cut at bottom)
U_top_right_to_bottom = [
    (254, 2.5), (271, 1.5), (270, 8), (268, 16), (266, 24), (263, 36), (260.5, 46),
    (258.8, 58), (258, 80), (258, 110), (258, 140), (258, 175), (258, 203.0),
]
U_bottom_to_left = [
    (258, 203.0), (246, 197), (233, 190.5), (220, 184), (208, 177.5), (198.5, 172.0),
]
U_left_to_top = [
    (198.5, 172.0), (196.5, 160), (196, 140), (196, 110), (196, 84), (196, 68),
    (199, 60), (206, 54.5), (215, 50), (225, 44), (234, 37), (241, 30), (247, 22),
    (251, 14), (253, 8), (254, 2.5),
]
USTEM = np.vstack([
    chain(U_top_right_to_bottom, [0, len(U_top_right_to_bottom) - 1]),
    chain(U_bottom_to_left, [0, len(U_bottom_to_left) - 1]),
    chain(U_left_to_top, [0, len(U_left_to_top) - 1]),
])

# 3) lower stem (diagonal top cut, flared foot)
L_top_to_right = [(196, 279.5), (200, 281), (210, 287), (224, 293.5), (238, 299.5), (250, 305.5), (257, 311.5)]
L_right_to_bottom = [(257, 311.5), (258.3, 322), (258.5, 360), (258.5, 400), (258.8, 440), (259.5, 462), (261.5, 476), (264, 489), (268.5, 500), (273.5, 510.5)]
L_bottom = [(273.5, 510.5), (225, 510.5), (177, 510.5)]
L_left_to_top = [(177, 510.5), (178.5, 504), (182, 497), (187, 490), (191, 482), (194, 474), (195.5, 462), (196.2, 440), (196, 400), (196, 360), (196, 320), (196, 286), (196, 279.0)]
LSTEM = np.vstack([
    chain(L_top_to_right, [0, len(L_top_to_right) - 1]),
    chain(L_right_to_bottom, [0, len(L_right_to_bottom) - 1]),
    chain(L_bottom, [0, 2]),
    chain(L_left_to_top, [0, len(L_left_to_top) - 1]),
])

# 4) crescent (upper-right bowl)
C_outer = [(301, 2), (313, 6.5), (328, 11), (344, 17), (358, 23), (372, 31), (386, 42), (400, 56), (411, 70), (420, 85), (427, 100), (431, 114), (433.5, 128), (431.5, 142), (427, 156), (420, 170), (409, 184), (394, 198), (375, 211), (352, 222), (318, 235)]
C_inner = [(318, 235), (324, 228), (330, 220), (338, 211), (348, 197), (354, 183), (360, 169), (363, 155), (365, 141), (365.5, 126), (365, 112), (363.5, 98), (360, 84), (356, 70), (351, 56), (344, 42), (335, 28), (322, 14), (310, 7), (301, 2)]
CRESCENT = np.vstack([chain(C_outer, [0, len(C_outer) - 1]), chain(C_inner, [0, len(C_inner) - 1])])

# 5) small arrowhead / sail at bottom-left
T_left = [(77, 510.5), (77.2, 460), (77.2, 410), (77.5, 402)]
T_top_corner = [(77.5, 402), (80, 400), (83.5, 400.5)]
T_hyp = [(83.5, 400.5), (91, 406.5), (99, 414), (107, 423), (115, 432.5), (123, 442), (131, 452), (139, 462), (147, 471), (155, 476.5), (159.5, 478)]
T_bottom = [(159.5, 478), (154, 477.3), (147, 477), (139, 476.6), (130, 477), (120, 478.6), (111, 481.3), (102, 485.2), (94, 490.5), (87, 496.5), (81.5, 503), (77, 510.5)]
TRI = np.vstack([
    chain(T_left, [0, len(T_left) - 1]),
    chain(T_top_corner, [0, len(T_top_corner) - 1]),
    chain(T_hyp, [0, len(T_hyp) - 1]),
    chain(T_bottom, [0, len(T_bottom) - 1]),
])

MARK_SHAPES = [S, USTEM, LSTEM, CRESCENT, TRI]
MARK_BBOX = (77.0, 1.0, 433.5, 510.5)   # x0, y0, x1, y1 in design space


def render_mark_mask(height_px, supersample=4, pad=0):
    """Render the full monogram as an antialiased L mask of the given height (design aspect)."""
    x0, y0, x1, y1 = MARK_BBOX
    w, h = x1 - x0, y1 - y0
    scale = height_px / h
    out_w = int(round(w * scale)) + 2 * pad
    out_h = int(round(height_px)) + 2 * pad
    S_ = supersample
    big = Image.new("L", (out_w * S_, out_h * S_), 0)
    d = ImageDraw.Draw(big)
    for poly in MARK_SHAPES:
        pts = [((p[0] - x0) * scale + pad, (p[1] - y0) * scale + pad) for p in poly]
        pts = [(x * S_, y * S_) for x, y in pts]
        d.polygon(pts, fill=255)
    return big.resize((out_w, out_h), Image.LANCZOS)


if __name__ == "__main__":
    # Self-check: render the monogram alone on a dark swatch.
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    m = render_mark_mask(940, supersample=2, pad=40)
    canvas = Image.new("RGB", m.size, (24, 25, 27))
    canvas.paste(Image.new("RGB", m.size, (238, 232, 219)), (0, 0), m)
    dbg = os.path.join(here, "petsun_mark_preview.png")
    canvas.save(dbg)
    print("rendered", m.size, "->", dbg)
