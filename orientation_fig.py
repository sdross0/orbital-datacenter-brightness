"""
Figure for ORIENTATION.md: naked-eye count against orbit-average power for
each array attitude, three sites, two dates. Reads orientation_results.csv
(python3 orientation.py counts).

    python3 orientation_fig.py        writes assets/orientation.png (six panels)
                                      and assets/orientation_headline.png
                                      (Blacksburg only, for the README and posts)

Requires numpy, matplotlib.
"""

import csv
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm

SRC, OUT = "orientation_results.csv", "assets/orientation.png"
OUT_HEAD = "assets/orientation_headline.png"

BG, TXT, DIM, GRID = "#0b1020", "#dfe6f2", "#93a2bf", "#26304a"
# orange and blue are the two reference cases, as everywhere else in the repository,
# here in darker steps that stay distinct as thin lines (checked for color-blind readers)
ORA, BLU, GRN, GRY = "#d98452", "#5a9bdd", "#41b06c", "#c3cbdb"

SITES = (("Blacksburg", "Blacksburg, 37.2 N, dark sky"),
         ("Leiden", "Leiden, 52.2 N, city sky (Bortle 7)"),
         ("65 N", "65 N, dark sky"))
DATES = ("Sep equinox", "Dec solstice")
FIXED = ("sun", "fixed10", "fixed20", "fixed30", "fixed45", "fixed60")
OPT = ("opt90", "opt75", "opt50", "opt00")
LIMB = ("limb_night", "limb_always")
RHO_MID, RHO_LO, RHO_HI = 0.05, 0.02, 0.20
LIN = 100.0                                   # linear below this, log above


def load():
    d, ref = {}, {}
    with open(SRC) as fh:
        for r in csv.DictReader(fh):
            k = (r["site"], r["date"])
            if r["case"] in ("boley", "mini"):
                ref[k + (r["case"],)] = int(r["count"])
            elif r["floor"] == "1":
                d.setdefault(k + (r["case"],), {})[float(r["rho_front"])] = (
                    100 * float(r["power"]), int(r["count"]))
    return d, ref


def fonts():
    try:
        base = "/usr/share/fonts/opentype/urw-base35/NimbusSansNarrow-%s.otf"
        return (fm.FontProperties(fname=base % "Regular"),
                fm.FontProperties(fname=base % "Bold"))
    except Exception:
        return None, None


def series(ax, d, site, date, keys, color, marker, line=True, hollow=False):
    x = [d[(site, date, k)][RHO_MID][0] for k in keys]
    y = [d[(site, date, k)][RHO_MID][1] for k in keys]
    lo = [d[(site, date, k)][RHO_LO][1] for k in keys]
    hi = [d[(site, date, k)][RHO_HI][1] for k in keys]
    ax.vlines(x, lo, hi, color=color, lw=1.0, alpha=0.75, zorder=3)
    if line:
        ax.plot(x, y, color=color, lw=1.1, zorder=4)
    ax.plot(x, y, ls="none", marker=marker, ms=4.6, zorder=5,
            mfc=BG if hollow else color, mec=color, mew=1.1)
    return x, y


def main():
    d, ref = load()
    fp, fb = fonts()
    kw = dict(fontproperties=fp) if fp else {}
    fig, axes = plt.subplots(2, 3, figsize=(11.6, 7.4), dpi=170, sharex=True, sharey=True)
    fig.patch.set_facecolor(BG)
    fig.subplots_adjust(left=0.098, right=0.985, top=0.80, bottom=0.125,
                        wspace=0.07, hspace=0.20)

    for i, date in enumerate(DATES):
        for j, (site, title) in enumerate(SITES):
            ax = axes[i, j]
            ax.set_facecolor(BG)
            ax.set_yscale("symlog", linthresh=LIN, linscale=0.3)
            ax.set_xlim(43, 102.5)
            ax.set_ylim(-18, 1.2e5)
            for sp in ("top", "right"):
                ax.spines[sp].set_visible(False)
            for sp in ("left", "bottom"):
                ax.spines[sp].set_color(GRID)
            ax.tick_params(colors=DIM, labelsize=9.5, length=3, color=GRID)
            ax.set_yticks([0, 100, 1e3, 1e4, 1e5])
            ax.set_yticklabels(["0", "100", "1,000", "10,000", "100,000"])
            ax.set_xticks([50, 60, 70, 80, 90, 100])
            ax.minorticks_off()
            for lab in ax.get_xticklabels() + ax.get_yticklabels():
                if fp:
                    lab.set_fontproperties(fp)
                lab.set_color(DIM)

            # the two reference cases, as quiet context
            nb, nm = ref[(site, date, "boley")], ref[(site, date, "mini")]
            ax.axhline(nb, color=ORA, lw=0.9, alpha=0.8, zorder=1)
            ax.axhline(nm, color=BLU, lw=0.9, alpha=0.8, zorder=1)
            ax.annotate("unmitigated reference  {:,}".format(nb), xy=(43.6, nb),
                        xytext=(0, 3), textcoords="offset points", color=DIM,
                        fontsize=9, va="bottom", **kw)
            ax.annotate("mitigated reference  {:,}".format(nm), xy=(43.6, nm),
                        xytext=(0, 3 if nm == 0 else -4), textcoords="offset points",
                        color=DIM, fontsize=9, va="bottom" if nm == 0 else "top", **kw)

            xf, yf = series(ax, d, site, date, FIXED, GRY, "o")
            xl, yl = series(ax, d, site, date, LIMB, GRY, "s", line=False, hollow=True)
            xo, yo = series(ax, d, site, date, OPT, GRN, "D")

            ax.text(0.0, 1.04, title if i == 0 else "", transform=ax.transAxes,
                    color=TXT, fontsize=11.5, **({"fontproperties": fb} if fb else {}))
            if j == 0:
                ax.text(-0.215, 0.5, date, transform=ax.transAxes, color=TXT,
                        fontsize=11.5, rotation=90, va="center",
                        **({"fontproperties": fb} if fb else {}))

            # direct labels, once per row
            if j == 0:
                top = max(yf[0], 1)
                flat = yf[0] < 1.05 * nm      # on the floor: the label goes below
                if flat:
                    ax.annotate("Sun-pointing", xy=(xf[0], yf[0]), xytext=(4, -7),
                                textcoords="offset points", ha="right", va="top",
                                color=GRY, fontsize=9, **kw)
                else:                         # clear of the angle labels: below the floor
                    ax.annotate("Sun-pointing", xy=(xf[0], yf[0]),
                                xytext=(xf[0] + 0.6, nm / 2.0), ha="right", va="top",
                                color=GRY, fontsize=9,
                                arrowprops=dict(arrowstyle="-", color=GRY, lw=0.7,
                                                alpha=0.5, shrinkB=5), **kw)
                for k, g in zip(range(1, 6), (10, 20, 30, 45, 60)):
                    ax.annotate("%d\N{DEGREE SIGN}" % g, xy=(xf[k], yf[k]),
                                xytext=(-3, 6), textcoords="offset points",
                                ha="right", color=GRY, fontsize=8.5, **kw)
            if j == 2:
                ax.annotate("terminator tracking,\nnight side only",
                            xy=(xl[0], yl[0]), xytext=(0, 5), textcoords="offset points",
                            ha="center", va="bottom", color=GRY, fontsize=8.5, **kw)
                ax.annotate("whole orbit", xy=(xl[1], yl[1]), xytext=(-4, 5),
                            textcoords="offset points", ha="left", va="bottom",
                            color=GRY, fontsize=8.5, **kw)
            if j == 1:
                k = int(np.argmin(xo))
                ax.annotate("optimized: tilted only as far\nas needed, where needed",
                            xy=(xo[k], yo[k]),
                            xytext=(-28, 46) if i == 0 else (-16, -22),
                            textcoords="offset points", ha="right",
                            va="center" if i == 0 else "top", color=GRN, fontsize=9,
                            arrowprops=dict(arrowstyle="-", color=GRN, lw=0.7, alpha=0.6,
                                            shrinkB=4), **kw)

    fig.text(0.098, 0.955, "Turning the arrays: satellites visible against power kept",
             color="#ffffff", fontsize=17, **({"fontproperties": fb} if fb else {}))
    fig.text(0.098, 0.925,
             "500,000 satellites, 840 m\N{SUPERSCRIPT TWO} flat arrays, naked eye, whole sky, "
             "each case at its evening peak.  Circles: array tilted a fixed angle toward the "
             "zenith, 0 (Sun-pointing) to 60\N{DEGREE SIGN}.  Squares: terminator tracking.\n"
             "Marker: array diffuse albedo 0.05; bar: 0.02 to 0.20 (not validated).  "
             "Light from everything except the array front is taken to be the mitigated reference.",
             color=DIM, fontsize=9.6, va="top", linespacing=1.45, **kw)
    fig.text(0.54, 0.062, "orbit-average power, percent of a Sun-pointing array",
             color=TXT, fontsize=11, ha="center", **kw)
    fig.text(0.008, 0.465, "satellites visible to the naked eye", color=TXT, fontsize=11,
             rotation=90, va="center", **kw)
    fig.text(0.098, 0.018,
             "Vertical scale is linear from 0 to 100 and logarithmic above.  Model and numbers: "
             "ORIENTATION.md, orientation.py, orientation_results.csv.  S. D. Ross, Virginia Tech, 2026.",
             color=DIM, fontsize=8.6, **kw)
    fig.savefig(OUT, facecolor=BG)
    print("wrote", OUT)


def headline(site="Blacksburg"):
    """
    One site, both dates, large type: the figure for the README and for posts.
    The band is the array albedo range 0.02 to 0.20, the line 0.05.
    """
    d, ref = load()
    fp, fb = fonts()
    kw = dict(fontproperties=fp) if fp else {}
    kb = dict(fontproperties=fb) if fb else {}
    fig, axes = plt.subplots(1, 2, figsize=(12.8, 7.2), dpi=200, sharey=True)
    fig.patch.set_facecolor(BG)
    fig.subplots_adjust(left=0.085, right=0.975, top=0.755, bottom=0.175, wspace=0.07)
    titles = {"Sep equinox": "September equinox", "Dec solstice": "December solstice"}

    for ax, date in zip(axes, DATES):
        ax.set_facecolor(BG)
        ax.set_yscale("log")
        ax.set_xlim(43, 103.5)
        ax.set_ylim(650, 1.1e5)
        for sp in ("top", "right"):
            ax.spines[sp].set_visible(False)
        for sp in ("left", "bottom"):
            ax.spines[sp].set_color(GRID)
        ax.tick_params(colors=DIM, labelsize=12.5, length=3, color=GRID)
        ax.set_yticks([1e3, 3e3, 1e4, 3e4, 1e5])
        ax.set_yticklabels(["1,000", "3,000", "10,000", "30,000", "100,000"])
        ax.set_xticks([50, 60, 70, 80, 90, 100])
        ax.set_xticklabels(["50%", "60%", "70%", "80%", "90%", "100%"])
        ax.minorticks_off()
        for lab in ax.get_xticklabels() + ax.get_yticklabels():
            if fp:
                lab.set_fontproperties(fp)
            lab.set_color(DIM)
            lab.set_fontsize(12.5)
        ax.text(0.0, 1.035, titles[date], transform=ax.transAxes, color=TXT,
                fontsize=16, **kb)

        nb, nm = ref[(site, date, "boley")], ref[(site, date, "mini")]
        ax.axhline(nb, color=ORA, lw=1.3, zorder=1)
        ax.axhline(nm, color=BLU, lw=1.3, zorder=1)
        ax.annotate("unmitigated reference  {:,}".format(nb), xy=(43.6, nb),
                    xytext=(0, 4), textcoords="offset points", color=ORA,
                    fontsize=13, va="bottom", **kw)
        ax.annotate("floor  {:,}\nmitigated reference".format(nm), xy=(43.6, nm),
                    xytext=(0, -5), textcoords="offset points", color=BLU,
                    fontsize=13, va="top", **kw)

        def band(keys, color):
            P = [d[(site, date, k)] for k in keys]
            x = [p[RHO_MID][0] for p in P]
            y = [p[RHO_MID][1] for p in P]
            lo = [p[RHO_LO][1] for p in P]
            hi = [p[RHO_HI][1] for p in P]
            o = np.argsort(x)
            xs, ys = np.array(x)[o], np.array(y)[o]
            ax.fill_between(xs, np.array(lo)[o], np.array(hi)[o], color=color,
                            alpha=0.18, lw=0, zorder=2)
            ax.plot(xs, ys, color=color, lw=1.6, zorder=4)
            ax.plot(xs, ys, ls="none", marker="o", ms=6.5, mfc=color, mec=BG,
                    mew=1.2, zorder=5)
            return x, y

        xf, yf = band(FIXED, GRY)
        xo, yo = band(OPT, GRN)
        xl = [d[(site, date, "limb_night")][RHO_MID][0]]
        yl = [d[(site, date, "limb_night")][RHO_MID][1]]
        ax.plot(xl, yl, ls="none", marker="s", ms=6.5, mfc=BG, mec=GRY, mew=1.4, zorder=5)

        # direct labels
        flat = yf[0] < 1.05 * nm          # Sun-pointing sits on the floor: label it below
        ax.annotate("Sun-pointing", xy=(xf[0], yf[0]), xytext=(4, -10) if flat else (-2, 11),
                    textcoords="offset points", ha="right", va="top" if flat else "baseline",
                    color=GRY, fontsize=12.5, **kw)
        k_opt = int(np.argmin(xo))
        sav = 100 - xo[k_opt]
        ax.annotate("terminator tracking", xy=(xl[0], yl[0]), xytext=(0, -10),
                    textcoords="offset points", ha="center", va="top", color=GRY,
                    fontsize=12.5, **kw)
        green = ("tilted only where needed:\nhidden from the whole night\nside for %d%% of power"
                 % round(sav))
        if date == "Sep equinox":
            ax.text(82.5, nm / 1.12, "tilted a fixed angle\ntoward the zenith", color=GRY,
                    fontsize=12.5, ha="center", va="top", **kw)
            for k, g in zip(range(2, 6), (20, 30, 45, 60)):
                ax.annotate("%d\N{DEGREE SIGN}" % g, xy=(xf[k], yf[k]),
                            xytext=(0, 9), textcoords="offset points", ha="center",
                            color=GRY, fontsize=11.5, **kw)
            ax.annotate(green, xy=(xo[k_opt], yo[k_opt]), xytext=(95.2, 1.6 * nm),
                        color=GRN, fontsize=13.5, ha="center", va="bottom",
                        arrowprops=dict(arrowstyle="-", color=GRN, lw=0.9, shrinkB=6), **kw)
        else:
            ax.text(58.5, 1.3 * nm, "tilted a fixed angle\ntoward the zenith", color=GRY,
                    fontsize=12.5, ha="center", va="bottom", **kw)
            for k, g in zip(range(1, 6), (10, 20, 30, 45, 60)):
                ax.annotate("%d\N{DEGREE SIGN}" % g, xy=(xf[k], yf[k]),
                            xytext=(-3, 10), textcoords="offset points", ha="right",
                            color=GRY, fontsize=11.5, **kw)
            ax.annotate(green, xy=(xo[k_opt], yo[k_opt]), xytext=(90, 7600),
                        color=GRN, fontsize=13.5, ha="center", va="top",
                        arrowprops=dict(arrowstyle="-", color=GRN, lw=0.9, shrinkB=6), **kw)

    fig.text(0.085, 0.94, "Hiding the solar arrays costs a little power. "
             "It brings the sky down to a floor, not to zero.",
             color="#ffffff", fontsize=21, **kb)
    fig.text(0.085, 0.895,
             "Satellites visible to the naked eye, whole sky, Blacksburg VA (37 N), dark sky, "
             "at each case's evening peak.  500,000 orbital data centers, 840 m\N{SUPERSCRIPT TWO} "
             "flat solar arrays.",
             color=DIM, fontsize=13, va="top", **kw)
    fig.text(0.085, 0.855,
             "Line: array albedo 0.05.  Band: 0.02 to 0.20, not validated.  "
             "Everything except the array fronts is taken to be as dark as the mitigated reference.",
             color=DIM, fontsize=13, va="top", **kw)
    fig.text(0.53, 0.085, "orbit-average power kept, compared with arrays always facing the Sun",
             color=TXT, fontsize=14, ha="center", **kw)
    fig.text(0.012, 0.465, "satellites visible", color=TXT, fontsize=14, rotation=90,
             va="center", **kw)
    fig.text(0.085, 0.022,
             "S. D. Ross, Virginia Tech, 2026.  Model, caveats and numbers: "
             "github.com/sdross0/orbital-datacenter-brightness, ORIENTATION.md",
             color=DIM, fontsize=11.5, **kw)
    fig.savefig(OUT_HEAD, facecolor=BG)
    print("wrote", OUT_HEAD)


if __name__ == "__main__":
    main()
    headline()
