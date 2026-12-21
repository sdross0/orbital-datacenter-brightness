"""
Today's Starlink by satellite type (December 2026): which share of each shell in
starlink_shells.csv is Gen1, Gen2 Mini or direct-to-cell.

The app draws every Starlink with the Gen2 Mini phase function (Revision 13).
Gen1 satellites are brighter: Mallama et al. (2023, arXiv:2306.06657) Table 3
gives the mean magnitude at 1,000 km as 7.87 for mitigated Minis, 7.00 for Gen1
VisorSat, 6.34 for Gen1 Post-VisorSat (v1.5) and 6.08 for the Gen1 Original.
The option "Starlink by type" (physics.js SL_TYPES) draws each satellite as one
of these, by the share of each type in its shell. Direct-to-cell satellites are
not on the Mini curve: they have their own (Mallama et al. 2025,
arXiv:2502.03651; physics.js DTC_PHASE, ASSUMPTIONS.md Revision 19).

Types come from Jonathan McDowell's GCAT satellite catalog (column Bus):
"Starlink" is Gen1, "Starlink V2M" the Gen2 Mini, "Starlink V2MO" the optimized
Mini, "Starlink V2MD" direct-to-cell. Gen1 is split by launch date: Original
before 7 August 2020 (the first launch with visors), VisorSat to 1 September
2021, Post-VisorSat (v1.5) after. Both files are public:

    curl -o satcat.tsv https://planet4589.org/space/gcat/tsv/cat/satcat.tsv
    curl -o starlink.tle "https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle"
    python3 starlink_types.py starlink.tle satcat.tsv

Each satellite is put in the shell of starlink_shells.csv with its inclination
group and 10 km altitude band (starlink_today.py's grouping; the 97 degree
shells' local-time split is not used, so all planes of one band share its mix).
A shell with no satellite in the element set takes its inclination group's mix,
and one whose whole inclination group is missing (the 30.5 degree shell in the
20 December set) is drawn as Minis.
Writes starlink_types.csv and prints the table for physics.js.
"""

import csv
import datetime as dt
import os
import sys

import numpy as np

import lsm
from starlink_today import INC_GROUPS, BAND_KM, MU, R_E

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "starlink_types.csv")
TYPES = ("original", "visorsat", "v15", "mini", "mini_opt", "dtc")
# brighter than the Gen2 Mini curve, mag (Mallama et al. 2023, Table 3, means at 1,000 km);
# direct-to-cell has a curve of its own instead (physics.js DTC_PHASE)
DMAG = {"original": 7.87 - 6.08, "visorsat": 7.87 - 7.00, "v15": 7.87 - 6.34,
        "mini": 0.0, "mini_opt": 0.0}
VISOR_FROM = dt.date(2020, 8, 7)
V15_FROM = dt.date(2021, 9, 1)


def read_elements(path):
    """(norad, mean motion rev/day, inclination deg) from a 3-line TLE file."""
    out = []
    for line in open(path):
        if line.startswith("2 "):
            out.append((line[2:7].strip(), float(line[52:63]), float(line[8:16])))
    return out


def read_gcat(path):
    g = {}
    with open(path) as f:
        rows = csv.DictReader((l for l in f if not l.startswith("# ")), delimiter="\t")
        for r in rows:
            s = r["Satcat"].strip()
            if s:
                g[s] = r
    return g


def kind(r):
    bus = r["Bus"].strip()
    if bus == "Starlink V2M":
        return "mini"
    if bus == "Starlink V2MO":
        return "mini_opt"
    if bus == "Starlink V2MD":
        return "dtc"
    d = dt.datetime.strptime(r["LDate"].strip()[:11], "%Y %b %d").date()
    return "original" if d < VISOR_FROM else "visorsat" if d < V15_FROM else "v15"


def main(tle, satcat):
    els, gcat = read_elements(tle), read_gcat(satcat)
    rows = lsm.starlink_rows()
    counts = [dict.fromkeys(TYPES, 0) for _ in rows]
    group_counts = {}
    missing = 0
    keyed = {}
    for i, r in enumerate(rows):
        inc = float(r["inc"])
        gi = [j for j, (lo, hi) in enumerate(INC_GROUPS) if lo <= inc < hi][0]
        keyed.setdefault((gi, float(r["alt"])), []).append(i)
    for norad, mm, inc in els:
        r = gcat.get(norad.lstrip("0") or norad) or gcat.get(norad)
        if r is None:
            missing += 1
            continue
        k = kind(r)
        n = mm * 2 * np.pi / 86400.0
        alt = (MU / n ** 2) ** (1.0 / 3.0) - R_E
        band = np.floor(alt / BAND_KM) * BAND_KM + BAND_KM / 2
        gi = [j for j, (lo, hi) in enumerate(INC_GROUPS) if lo <= inc < hi][0]
        group_counts.setdefault(gi, dict.fromkeys(TYPES, 0))[k] += 1
        for i in keyed.get((gi, float(band)), []):
            counts[i][k] += 1
    out = []
    for i, r in enumerate(rows):
        c = counts[i]
        tot = sum(c.values())
        inc = float(r["inc"])
        gi = [j for j, (lo, hi) in enumerate(INC_GROUPS) if lo <= inc < hi][0]
        src = "band"
        if tot == 0 and gi in group_counts:
            c, tot, src = group_counts[gi], sum(group_counts[gi].values()), "group"
        elif tot == 0:
            # no satellite of this inclination group in the element set: drawn as Minis
            c, tot, src = dict(c, mini_opt=1), 1, "none"
        out.append(dict(inc=r["inc"], alt=r["alt"], n=r["n"], matched=tot, source=src,
                        **{t: round(c[t] / tot, 4) for t in TYPES}))
    with open(OUT, "w", newline="") as f:
        f.write("# Share of each Starlink type in each shell of starlink_shells.csv (same order).\n")
        f.write("# starlink_types.py, from %s and GCAT (%s). source: band = satellites in that\n"
                % (os.path.basename(tle), os.path.basename(satcat)))
        f.write("# inclination group and 10 km band; group = no satellite there, the group's mix;\n")
        f.write("# none = no satellite of that inclination group in the element set, drawn as Minis.\n")
        w = csv.DictWriter(f, fieldnames=["inc", "alt", "n", "matched", "source"] + list(TYPES))
        w.writeheader()
        w.writerows(out)
    tot = {t: 0.0 for t in TYPES}
    for r in out:
        for t in TYPES:
            tot[t] += r[t] * int(r["n"])
    N = sum(int(r["n"]) for r in out)
    print("%d elements, %d not in GCAT; %d shells, %d from their group's mix -> %s"
          % (len(els), missing, len(out), sum(r["source"] == "group" for r in out), OUT))
    print("fleet as drawn: " + ", ".join("%s %.1f%%" % (t, 100 * tot[t] / N) for t in TYPES))
    # physics.js: per shell, cumulative shares of original, visorsat, v15 (the rest is Mini-like,
    # less the direct-to-cell share, SL_DTC)
    cum = []
    for r in out:
        a = r["original"]; b = a + r["visorsat"]; c = b + r["v15"]
        cum.append("%g,%g,%g" % (round(a, 4), round(b, 4), round(c, 4)))
    print("SL_TYPES_CUM = [" + ",".join(cum) + "]")
    print("SL_DTC = [" + ",".join("%g" % r["dtc"] for r in out) + "]")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
