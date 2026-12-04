"""ASTERION wordmark generator: Bodoni Moda outlines + custom star/orbit ornaments, all as paths."""
import math, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

BASE = sys.argv[1]
OUT = sys.argv[2]
WORDFONT = sys.argv[3] if len(sys.argv) > 3 else "cormorant-light.ttf"
TRACKF = float(sys.argv[4]) if len(sys.argv) > 4 else 0.10
XS = float(sys.argv[6]) if len(sys.argv) > 6 else 1.6   # horizontal stretch of the letters
SUFFIX = sys.argv[5] if len(sys.argv) > 5 else ""

def font(fn):
    t = TTFont(f"{BASE}/fonts/{fn}")
    return t, t.getGlyphSet(), t.getBestCmap(), t['head'].unitsPerEm

def run(fontname, text, x, baseline, size, track=0.0, anchor="start", xs=1.0):
    """Return (svg path d, width) for text set as outlines."""
    t, gs, cmap, upm = font(fontname)
    s = size / upm
    adv = []
    for ch in text:
        if ch == " ":
            adv.append(("space", t['hmtx'][cmap[32]][0] if 32 in cmap else upm * 0.25))
        else:
            g = cmap[ord(ch)]
            adv.append((g, t['hmtx'][g][0]))
    width = sum(a for _, a in adv) * s * xs + track * size * (len(text) - 1)
    if anchor == "middle":
        x -= width / 2
    d = []
    cx = x
    for g, a in adv:
        if g != "space":
            pen = SVGPathPen(gs)
            gs[g].draw(TransformPen(pen, (s * xs, 0, 0, -s, cx, baseline)))
            d.append(pen.getCommands())
        cx += a * s * xs + track * size
    return " ".join(d), width

def optical_run(fontname, text, cx, baseline, size, track, xs=1.0, clip=0.30):
    """Set text with optically even spacing: every adjacent pair gets the same
    average white space (row gaps clipped at clip*cap), measured on the rendered glyphs."""
    from PIL import Image, ImageDraw, ImageFont
    import numpy as np
    t, gs, cmap, upm = font(fontname)
    capu = t["OS/2"].sCapHeight
    F = 600
    pil = ImageFont.truetype(f"{BASE}/fonts/{fontname}", F)
    k = upm / F                      # pixels -> font units
    rows = int(capu / k)
    prof = []
    for ch in text:
        im = Image.new("L", (F * 2, F * 2), 0)
        ImageDraw.Draw(im).text((F // 2, int(F * 1.5)), ch, font=pil, fill=255, anchor="ls")
        a = np.array(im)[int(F * 1.5) - rows:int(F * 1.5)] > 100
        L = np.full(rows, np.nan); R = np.full(rows, np.nan)
        for y in range(rows):
            xs_ = np.nonzero(a[y])[0]
            if len(xs_):
                L[y] = (xs_[0] - F // 2) * k
                R[y] = (xs_[-1] + 1 - F // 2) * k
        prof.append((L, R))
    D = clip * capu

    def mean_gap(i, dx):
        """mean clipped gap between glyph i and i+1 when origin of i+1 sits dx after origin of i (font units, unstretched)."""
        Rl = prof[i][1]; Lr = prof[i + 1][0]
        g = (dx + Lr) - Rl
        g = np.where(np.isnan(g), D, np.clip(g, None, D))
        return float(np.mean(g))

    advs = [t['hmtx'][cmap[ord(c)]][0] for c in text]
    cur = [mean_gap(i, advs[i] + track * upm / xs) for i in range(len(text) - 1)]
    target = sum(cur) / len(cur)
    steps = []
    for i in range(len(text) - 1):
        lo, hi = 0.0, advs[i] * 3
        for _ in range(60):
            mid = (lo + hi) / 2
            if mean_gap(i, mid) < target: lo = mid
            else: hi = mid
        steps.append(lo)
    sc = size / upm
    # ink extent for centring
    left_ink = np.nanmin(prof[0][0]); right_ink = np.nanmax(prof[-1][1])
    origins = [0.0]
    for st in steps: origins.append(origins[-1] + st)
    width = (origins[-1] + right_ink - left_ink) * sc * xs
    x0 = cx - width / 2 - left_ink * sc * xs
    d = []
    for ch, o in zip(text, origins):
        pen = SVGPathPen(gs)
        gs[cmap[ord(ch)]].draw(TransformPen(pen, (sc * xs, 0, 0, -sc, x0 + o * sc * xs, baseline)))
        d.append(pen.getCommands())
    return " ".join(d), width

def star(cx, cy, r_long, r_short, r_in, rot=0):
    """Eight-point star: four long rays, four short rays."""
    pts = []
    for i in range(16):
        ang = math.radians(rot + i * 22.5 - 90)
        if i % 4 == 0:
            r = r_long
        elif i % 4 == 2:
            r = r_short
        else:
            r = r_in
        pts.append(f"{cx + r * math.cos(ang):.2f},{cy + r * math.sin(ang):.2f}")
    return "M" + " L".join(pts) + "Z"

def spark(cx, cy, r, w=0.18):
    """Four-point sparkle."""
    k = r * w
    return (f"M{cx},{cy - r} Q{cx + k},{cy - k} {cx + r},{cy} Q{cx + k},{cy + k} {cx},{cy + r} "
            f"Q{cx - k},{cy + k} {cx - r},{cy} Q{cx - k},{cy - k} {cx},{cy - r}Z")

# ---------------- layout ----------------
W, H = 1600, 900
CX, CY = W / 2, H / 2
SIZE = 180
BASE_Y = CY + 55
t, gs, cmap, upm = font(WORDFONT)
s = SIZE / upm
cap = t["OS/2"].sCapHeight * s
TRACK = TRACKF * SIZE

word = "ASTERION"
advs = [t['hmtx'][cmap[ord(c)]][0] * s * XS for c in word]
# the O is replaced by a custom ring; give it a fixed advance
o_idx = word.index("O")
ring_r = cap * 0.52
advs[o_idx] = ring_r * 2 + 0.06 * SIZE
total = sum(advs) + TRACK * (len(word) - 1)
x = CX - total / 2

glyph_d = []
pos = {}
for i, ch in enumerate(word):
    pos[ch + str(i)] = x
    if ch != "O":
        pen = SVGPathPen(gs)
        gs[cmap[ord(ch)]].draw(TransformPen(pen, (s * XS, 0, 0, -s, x, BASE_Y)))
        glyph_d.append(pen.getCommands())
    x += advs[i] + TRACK

# custom O: double ring + eight-point star (the academy's star)
ox = pos["O" + str(o_idx)] + advs[o_idx] / 2
oy = BASE_Y - cap / 2
ornaments_ink = []
THICK = float(sys.argv[7]) if len(sys.argv) > 7 else 0.13
THIN = 0.010
ri_x, ri_y = ring_r - THICK * SIZE, ring_r - THIN * SIZE
o_path = (f'M{ox - ring_r:.2f},{oy:.2f} a{ring_r:.2f},{ring_r:.2f} 0 1,0 {2*ring_r:.2f},0 a{ring_r:.2f},{ring_r:.2f} 0 1,0 {-2*ring_r:.2f},0Z '
          f'M{ox - ri_x:.2f},{oy:.2f} a{ri_x:.2f},{ri_y:.2f} 0 1,1 {2*ri_x:.2f},0 a{ri_x:.2f},{ri_y:.2f} 0 1,1 {-2*ri_x:.2f},0Z')
glyph_d.append(o_path)

star_d = star(ox, oy, ri_y * 0.78, ri_x * 0.40, ri_x * 0.10)

# hairline extensions: A's left foot runs out, N's right top runs out
a_x = pos["A0"]
n_x = pos["N" + str(len(word) - 1)]
n_w = advs[-1]
hair = []
hair.append(f'M{a_x - 0.6*SIZE:.1f},{BASE_Y:.1f} L{a_x + 0.05*SIZE:.1f},{BASE_Y:.1f}')
hair.append(f'M{n_x + n_w - 0.08*SIZE:.1f},{BASE_Y - cap:.1f} L{n_x + n_w + 0.6*SIZE:.1f},{BASE_Y - cap:.1f}')
# terminal sparks on the hairlines
sparks = [spark(a_x - 0.6*SIZE - 14, BASE_Y, 9), spark(n_x + n_w + 0.6*SIZE + 14, BASE_Y - cap, 9)]

# orbit: a tilted ellipse behind the word, broken where it crosses the letters
orbit = f'<ellipse cx="{CX}" cy="{oy:.1f}" rx="{total*0.56:.1f}" ry="{cap*0.95:.1f}" transform="rotate(-8 {CX} {oy:.1f})" fill="none" stroke-width="1"/>'
orbit2 = f'<circle cx="{CX}" cy="{oy:.1f}" r="{cap*1.55:.1f}" fill="none" stroke-width="0.8" stroke-dasharray="1 7"/>'

# small lines
top_d, _ = run("cormorant.ttf", "NATIONAL  ACADEMY  OF  THE  AWAKENED", CX, BASE_Y - cap - 0.62*SIZE, 24, track=0.42, anchor="middle")
AC_SIZE = SIZE * 0.52
acad_d, acad_w = optical_run(WORDFONT, "ACADEMY", CX, BASE_Y + 0.28*SIZE + AC_SIZE * cap / SIZE, AC_SIZE, TRACKF, xs=XS)


# corner marks
corners = []
m = 60
for (x0, y0, dx, dy) in [(m, m, 1, 1), (W - m, m, -1, 1), (m, H - m, 1, -1), (W - m, H - m, -1, -1)]:
    corners.append(f'M{x0},{y0 + dy*70} L{x0},{y0} L{x0 + dx*70},{y0}')
corner_sparks = "".join(spark(x0 + dx*20, y0 + dy*20, 7) for (x0, y0, dx, dy) in
                        [(m, m, 1, 1), (W - m, m, -1, 1), (m, H - m, 1, -1), (W - m, H - m, -1, -1)])
# constellation dots along the top
dots = "".join(spark(CX - 300 + i*40, 140, 4 if i % 3 else 6) for i in range(0))

def svg(ink, accent, bg, hairc, orbitc):
    bgrect = f'<rect width="{W}" height="{H}" fill="{bg}"/>' if bg else ""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="ASTERION">
<title>ASTERION</title>
{bgrect}
<g stroke="{orbitc}">{orbit}{orbit2}</g>
<g fill="none" stroke="{hairc}" stroke-width="1">
  <path d="{' '.join(hair)}"/>
  <path d="{' '.join(corners)}"/>
</g>
<g fill="{ink}">
  <path fill-rule="evenodd" stroke="{ink}" stroke-width="1" d="{' '.join(glyph_d)}"/>
  <path d="{top_d}"/>
  <path stroke="{ink}" stroke-width="1" d="{acad_d}"/>
</g>
<g stroke="{ink}">{''.join(ornaments_ink)}</g>
<g fill="{accent}">
  <path d="{star_d}"/>
  <path d="{''.join(sparks)}{corner_sparks}"/>
</g>
</svg>'''

open(f"{OUT}/asterion-wordmark-light{SUFFIX}.svg", "w").write(svg("#121212", "#121212", None, "#121212", "#bdbab2"))
open(f"{OUT}/asterion-wordmark-dark{SUFFIX}.svg", "w").write(svg("#ece6d6", "#f1d48a", None, "#ece6d6", "#3a4766"))
print("ok", round(total), round(cap))
