"""
Figure for posts and ORIENTATION.md section 6: one solar array at three
angles (face the Sun, tilt up, tilt down), a schematic with the numbers behind
each. Reads orientation_results.csv (python3 orientation.py counts) and
orientation_aim.csv (python3 orientation.py aim); the flare magnitudes are the
night-side glint table of ORIENTATION.md section 6.

    python3 orientation_angles.py     writes assets/orientation_angles.png

Requires numpy, matplotlib.
"""
import csv
import os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.patches import Wedge, Circle

OUT = "assets/orientation_angles.png"
BG, TXT, DIM = "#0b1020", "#dfe6f2", "#93a2bf"
ORA, GRN, GRY, SUN = "#d98452", "#41b06c", "#c3cbdb", "#f2c14e"
DAY, NIGHT = "#2b3a5c", "#141b2e"
base = "/usr/share/fonts/opentype/urw-base35/NimbusSansNarrow-%s.otf"
if os.path.exists(base % "Regular"):
    kw = dict(fontproperties=fm.FontProperties(fname=base % "Regular"))
    kb = dict(fontproperties=fm.FontProperties(fname=base % "Bold"))
else:
    kw, kb = {}, dict(fontweight="bold")
D = np.pi / 180
H, ANG, NIGHT_EDGE = 0.28, 32.0, 6.0      # schematic: altitude exaggerated


def unit(v):
    return v / np.linalg.norm(v)


P = (1 + H) * np.array([-np.sin(ANG * D), np.cos(ANG * D)])
S = np.array([1.0, 0.0])
UP = unit(unit(P) - (unit(P) @ S) * S)
lam = np.degrees(np.arccos(1 / (1 + H)))
phi = np.linspace((ANG - lam) * D, (ANG + lam) * D, 3000)
G = np.c_[-np.sin(phi), np.cos(phi)]
NIGHTG = -G[:, 0] > np.sin(NIGHT_EDGE * D)


def sees_front(n):
    return (n @ S > 0) & ((G - P) @ n > 0)


def tilt(t):
    return np.cos(t * D) * S + np.sin(t * D) * UP


def tilt_up():
    for t in np.arange(0, 90, 0.1):
        if not (sees_front(tilt(t)) & NIGHTG).any():
            return tilt(t)


def hit(r):
    b = P @ r; c = P @ P - 1; disc = b * b - c
    if disc <= 0:
        return None
    return P + (-b - np.sqrt(disc)) * r


def tilt_down():
    for t in np.arange(0, 40, 0.1):
        n = tilt(-t)
        q = hit(2 * (n @ S) * n - S)
        if q is not None and np.degrees(np.arcsin(-q[0])) > 16:
            return n, q


def panel(ax, mode):
    ax.set_facecolor(BG); ax.set_aspect("equal"); ax.axis("off")
    # drawn with the Sun on the right, shown mirrored: sunlight from the left,
    # as in the usual Sun-Earth rotating frame
    ax.set_xlim(1.02, -1.30); ax.set_ylim(0.32, 1.75)
    ax.add_patch(Wedge((0, 0), 1, -90, 90, color=DAY, zorder=1))
    ax.add_patch(Wedge((0, 0), 1, 90, 270, color=NIGHT, zorder=1))
    for y in (0.45, 0.75, 1.58):
        x1 = np.sqrt(1 - y * y) if y < 1 else -1.25
        ax.annotate("", xy=(x1 + 0.03, y), xytext=(1.0, y),
                    arrowprops=dict(arrowstyle="-|>", color=SUN, lw=0.8, alpha=0.4, mutation_scale=8), zorder=2)
    ax.text(0.98, 1.68, "sunlight", color=SUN, alpha=0.85, fontsize=12, ha="left", va="center", **kw)
    ax.text(0.40, 0.36, "day", color=TXT, fontsize=13, ha="center", **kw)
    ax.text(-0.40, 0.36, "night", color=TXT, fontsize=13, ha="center", **kw)
    q = None
    if mode == "sun":
        n = S
    elif mode == "up":
        n = tilt_up()
    else:
        n, q = tilt_down()
    front = sees_front(n) & NIGHTG
    if front.any():
        gg = G[front]
        ax.plot(gg[:, 0] * 1.004, gg[:, 1] * 1.004, color=SUN, lw=5, solid_capstyle="butt", zorder=5)
        for g in gg[:: max(1, len(gg) // 6)]:
            ax.plot([P[0], g[0]], [P[1], g[1]], color=SUN, lw=0.6, alpha=0.3, zorder=3)
    else:
        tng = np.array([-n[1], n[0]])
        ax.plot(*np.c_[P - 0.95 * tng, P + 0.5 * tng], color=GRY, lw=0.8, ls=(0, (3, 3)), alpha=0.6, zorder=3)
    r = unit(2 * (n @ S) * n - S)
    if q is None:
        end = P + 0.42 * r
        ax.annotate("", xy=end, xytext=P + 0.05 * r,
                    arrowprops=dict(arrowstyle="-|>", color="#ffffff", lw=1.4, mutation_scale=12), zorder=7)
    else:
        ax.plot(*np.c_[P + 0.05 * r, q], color="#ffffff", lw=1.4, zorder=7)
        ax.add_patch(Circle(q, 0.028, color="#ffffff", zorder=9))
        ax.add_patch(Circle(q, 0.06, color="#ffffff", alpha=0.25, zorder=9))
    tng = np.array([-n[1], n[0]]); L = 0.16; off = 0.012 * n
    a, b = P - L / 2 * tng, P + L / 2 * tng
    ax.plot(*np.c_[a + off, b + off], color=SUN, lw=4.5, solid_capstyle="butt", zorder=8)
    ax.plot(*np.c_[a - off, b - off], color="#5d6680", lw=4.5, solid_capstyle="butt", zorder=8)
    return n, r, q


def about(x):
    """Two significant figures, with thousands separators."""
    x = int(x)
    p = max(0, len(str(x)) - 2)
    return "{:,}".format(int(round(x, -p)))


def numbers():
    d = {}
    with open("orientation_results.csv") as fh:
        for r in csv.DictReader(fh):
            if r["site"] != "Blacksburg":
                continue
            if r["case"] in ("boley", "mini"):
                d[(r["date"], r["case"])] = int(r["count"])
            elif r["floor"] == "1" and float(r["rho_front"]) == 0.05:
                d[(r["date"], r["case"])] = int(r["count"])
                d[(r["date"], r["case"], "pw")] = 100 * float(r["power"])
    with open("orientation_aim.csv") as fh:
        for r in csv.DictReader(fh):
            if r["date"] == "Dec solstice" and r["minutes"] == "60" and r["power_min"] == "0.9":
                d["aim"] = int(r["count"])
    return d


def main():
    d = numbers()
    sav = sorted(round(100 - d[(t, "opt00", "pw")]) for t in ("Sep equinox", "Dec solstice"))
    fig = plt.figure(figsize=(12.8, 7.2), dpi=200)
    fig.patch.set_facecolor(BG)
    W, X0, GAP = 0.315, 0.012, 0.0215
    heads = (("1. Face the Sun", TXT), ("2. Tilt up, over the night side", GRN), ("3. Tilt down a few degrees", ORA))
    for i, mode in enumerate(("sun", "up", "down")):
        x = X0 + i * (W + GAP)
        ax = fig.add_axes([x, 0.40, W, 0.45])
        n, r, q = panel(ax, mode)
        ax.text(0.0, 1.0, heads[i][0], transform=ax.transAxes, color=heads[i][1], fontsize=19, va="bottom", **kb)
        if mode == "sun":
            ax.text(-0.27, 0.62, "night side sees\nthe lit face", color=SUN, fontsize=13, ha="center", va="center", **kw)
            e = P + 0.42 * r
            ax.text(e[0] + 0.02, e[1] + 0.05, "mirror glint\nback to the Sun", color="#ffffff", fontsize=12, ha="right", va="bottom", **kw)
        elif mode == "up":
            ax.text(-0.27, 0.62, "night side sees\nonly the dark back", color=TXT, fontsize=13, ha="center", va="center", **kw)
            e = P + 0.42 * r
            ax.text(e[0] + 0.03, e[1] - 0.02, "glint goes\nto space", color="#ffffff", fontsize=12, ha="right", va="bottom", **kw)
        else:
            ax.text(-0.27, 0.62, "night side sees\nthe lit face", color=SUN, fontsize=13, ha="center", va="center", **kw)
            ax.text(q[0] + 0.07, q[1] + 0.07, "a flash here", color="#ffffff", fontsize=13, ha="right", va="bottom", **kw)
        body = {
            "sun": ["Power: full",
                    "Seen at once from Blacksburg VA,",
                    "December: about " + about(d[("Dec solstice", "sun")]),
                    "September: about " + about(d[("Sep equinox", "sun")]),
                    "(published bright case: %s and %s)" % (about(d[("Dec solstice", "boley")]), about(d[("Sep equinox", "boley")]))],
            "up": ["Power: %d%% to %d%% less, over the orbit" % tuple(sav),
                   "A steep tilt, but only while over the night side.",
                   "What people see is the body only,",
                   "December: about " + about(d[("Dec solstice", "opt00")]),
                   "September: about " + about(d[("Sep equinox", "opt00")]),
                   "(= the published dim case)"],
            "down": ["Power: about full",
                     "Night-side flash: magnitude -9.5 for a flat",
                     "panel, -6 if slightly wavy (Venus is -4.5),",
                     "on a spot 10 to 20 km wide, about a second",
                     "or two. Each satellite can aim at one place."],
        }[mode]
        y = 0.355
        for j, line in enumerate(body):
            fig.text(x + 0.003, y, line, color=TXT if j == 0 else DIM, fontsize=15 if j == 0 else 13.5,
                     va="top", **(kb if j == 0 else kw))
            y -= 0.048 if j == 0 else 0.040
    fig.text(0.012, 0.955, "Same solar array, three angles", color="#ffffff", fontsize=24, va="center", **kb)
    fig.text(0.012, 0.905, "500,000 orbital data centers, 600 to 1,000 km up.  "
             "Sunlit face yellow, back gray.  Not to scale.",
             color=DIM, fontsize=13, va="center", **kw)
    fig.text(0.012, 0.038, "Aimed on purpose: an hour after a December sunset, about %s of them above Blacksburg " % about(d["aim"]) +
             "could each flash it at once, at 90% power or more.",
             color=TXT, fontsize=14, va="center", **kw)
    fig.text(0.012, 0.010, "Counts are naked-eye satellites under a dark sky, published model; how reflective arrays are is not "
             "validated.  S. D. Ross, Virginia Tech.  github.com/sdross0/orbital-datacenter-brightness",
             color=DIM, fontsize=10.5, va="center", **kw)
    fig.savefig(OUT, facecolor=BG)


if __name__ == "__main__":
    main()
