"""Writes glyphs.json: the outlines of "KodLab" for the scripts that draw the hero's name themselves.

- `archivo`: the letters as the hero sets them (Archivo, width 62, weight 900), as quadratic curves.
- `serif`: the same letters in Liberation Serif Bold (it has the metrics and nearly the shapes of Times New Roman Bold,
  the raw page's h1) and in Archivo, as matched point lists, so one can be drawn turning into the other.

Run: python extract-glyphs.py <archivo.woff2> <LiberationSerif-Bold.ttf> <out.json>
Needs: fonttools, brotli, numpy. Both fonts are under the SIL Open Font License.
"""
import json
import sys

import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

TEXT = "KodLab"
POINTS = 160  # matched points per contour


def contours(font, char):
    """A glyph's contours as lists of quadratic segments: [[start, control or None, end], ...]."""
    glyphs = font.getGlyphSet()
    name = font.getBestCmap()[ord(char)]
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    out, current, at = [], None, None
    for op, args in pen.value:
        if op == "moveTo":
            current, at = [], args[0]
            start = at
        elif op == "lineTo":
            if args[0] != at:
                current.append([at, None, args[0]])
            at = args[0]
        elif op == "qCurveTo":
            points = list(args)
            offs, end = points[:-1], points[-1]
            if end is None:  # a contour with no on-curve point
                raise ValueError("contour without on-curve points")
            for index, off in enumerate(offs):
                nxt = end if index == len(offs) - 1 else tuple((np.array(off) + np.array(offs[index + 1])) / 2)
                current.append([at, off, nxt])
                at = nxt
        elif op == "closePath":
            if at != start:
                current.append([at, None, start])
            out.append(current)
    return out, glyphs[name].width


def flatten(segments, tolerance=0.6):
    """A contour as a polyline (without repeating the first point)."""
    points = []
    for a, control, b in segments:
        a, b = np.array(a, float), np.array(b, float)
        if control is None:
            points.append(a)
            continue
        c = np.array(control, float)
        deviation = np.linalg.norm(a - 2 * c + b) / 4
        steps = max(2, int(np.ceil(np.sqrt(deviation / tolerance))))
        for i in range(steps):
            t = i / steps
            points.append((1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b)
    return np.array(points)


def area(points):
    x, y = points[:, 0], points[:, 1]
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def resample(points, count):
    closed = np.vstack([points, points[:1]])
    lengths = np.linalg.norm(np.diff(closed, axis=0), axis=1)
    at = np.concatenate([[0], np.cumsum(lengths)])
    where = np.linspace(0, at[-1], count, endpoint=False)
    return np.stack([np.interp(where, at, closed[:, i]) for i in (0, 1)], axis=1)


def normals(points):
    tangent = np.roll(points, -2, axis=0) - np.roll(points, 2, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True) + 1e-9
    return tangent


def match(a, b, count, box_a, box_b, fine=360):
    """Pairs of points of two closed contours: a cyclic dynamic time warp over position (in each glyph's own box) and
    direction, so stems meet stems and serifs shrink into their corners."""
    a, b = resample(a, fine), resample(b, fine)
    ua = (a - box_a[0]) / (box_a[1] - box_a[0])
    ub = (b - box_b[0]) / (box_b[1] - box_b[0])
    ta, tb = normals(a), normals(b)
    cost = np.linalg.norm(ua[:, None] - ub[None], axis=2) + 0.35 * (1 - ta @ tb.T)
    best = None
    # Start pairs: a's point nearest the box's bottom left, against every fourth point of b.
    first = int(np.argmin(ua.sum(axis=1)))
    rolled = np.roll(cost, -first, axis=0)
    for shift in range(0, fine, 4):
        if cost[first, shift] > 0.25:
            continue
        c = np.roll(rolled, -shift, axis=1)
        total = np.full((fine, fine), np.inf)
        step = np.zeros((fine, fine), int)
        total[0] = np.cumsum(c[0])
        step[0, 1:] = 1
        for i in range(1, fine):
            diagonal = np.concatenate([[np.inf], total[i - 1, :-1]])
            up = total[i - 1]
            base = np.minimum(diagonal, up) + c[i]
            row = base.copy()
            came = np.where(diagonal <= up, 0, 2)
            for j in range(1, fine):
                if row[j - 1] + c[i, j] < row[j]:
                    row[j] = row[j - 1] + c[i, j]
                    came[j] = 1
            total[i], step[i] = row, came
        if best is None or total[-1, -1] < best[0]:
            best = (total[-1, -1], shift, step)
    _, shift, step = best
    path, i, j = [], fine - 1, fine - 1
    while True:
        path.append((i, j))
        if i == 0 and j == 0:
            break
        kind = step[i, j] if i else 1
        if kind == 0:
            i, j = i - 1, j - 1
        elif kind == 1:
            j -= 1
        else:
            i -= 1
    path.reverse()
    pa = np.array([a[(p + first) % fine] for p, _ in path])
    pb = np.array([b[(q + shift) % fine] for _, q in path])
    # Spread the pairs evenly over the travel of both contours.
    travel = np.linalg.norm(np.diff(pa, axis=0), axis=1) + np.linalg.norm(np.diff(pb, axis=0), axis=1)
    at = np.concatenate([[0], np.cumsum(travel)])
    where = np.linspace(0, at[-1], count, endpoint=False)
    pick = lambda pts: np.stack([np.interp(where, at, pts[:, k]) for k in (0, 1)], axis=1)
    return pick(pa), pick(pb)


def rounded(points):
    return [int(round(v)) for p in points for v in p]


def main(archivo_path, serif_path, out_path):
    archivo = instancer.instantiateVariableFont(TTFont(archivo_path), {"wdth": 62, "wght": 900})
    serif = TTFont(serif_path)
    os2 = archivo["OS/2"]
    data = {
        "archivo": {"upm": archivo["head"].unitsPerEm, "cap": os2.sCapHeight, "letters": {}},
        "serif": {"upm": serif["head"].unitsPerEm, "letters": {}},
    }
    for char in TEXT:
        shapes, width = contours(archivo, char)
        flat = [flatten(s) for s in shapes]
        # The outer contours first: TrueType fills them clockwise (negative area), holes the other way.
        order = sorted(range(len(flat)), key=lambda i: -abs(area(flat[i])))
        flat = [flat[i] for i in order]
        shapes = [shapes[i] for i in order]
        data["archivo"]["letters"][char] = {
            "width": width,
            "curves": [[[*map(int, map(round, a)), *(map(int, map(round, c)) if c else []), *map(int, map(round, b))]
                        for a, c, b in s] for s in shapes],
        }
        serif_shapes, serif_width = contours(serif, char)
        serif_flat = sorted((flatten(s, 1.2) for s in serif_shapes), key=lambda f: -abs(area(f)))
        if len(serif_flat) != len(flat):
            raise ValueError(f"{char}: {len(serif_flat)} serif contours against {len(flat)}")
        box_a = np.array([serif_flat[0].min(axis=0), serif_flat[0].max(axis=0)])
        box_b = np.array([flat[0].min(axis=0), flat[0].max(axis=0)])
        pairs = []
        for sa, sb in zip(serif_flat, flat):
            if np.sign(area(sa)) != np.sign(area(sb)):
                sa = sa[::-1]
            pairs.append(match(sa, sb, POINTS, box_a, box_b))
        data["serif"]["letters"][char] = {"width": serif_width, "from": [rounded(p) for p, _ in pairs], "to": [rounded(q) for _, q in pairs]}
    with open(out_path, "w") as file:
        json.dump(data, file, separators=(",", ":"))


main(*sys.argv[1:])
