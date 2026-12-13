"""
Today's Starlink, as a comparison for the Starmind sky (December 2026).

Reads a CelesTrak GP element set for the Starlink group and writes
starlink_shells.csv, the table lsm.build_starlink turns into a constellation in
the same form as the Starmind shells. Only the table is committed; the element
set is public:

    curl -o starlink.json \\
      "https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=json"
    python3 starlink_today.py starlink.json

How the catalog becomes shells. Every satellite in the element set is kept,
including those still raising their orbits or coming down, since they are up
there and can be seen. They are grouped by inclination (30.5, 43, 53, 70 and
97 degrees) and by altitude in 10 km bands. Each band is one shell:

  - Inclinations 30.5 to 70 degrees drift through every local time in weeks,
    as the Starmind shells near 30 degrees do, so a band's planes are spread
    evenly in node with a random start (lsm.build_i30 does the same), about
    20 satellites to a plane.
  - The 97 degree satellites are close to sun-synchronous: their planes keep
    their local time, so where they sit relative to the Sun matters. Each band
    is split by the local time of its ascending node in half-hour bins, taken
    from the element set, one plane per bin.

Positions within a plane are spaced and jittered as in lsm.build_sso. What is
lost: the actual planes of the drifting shells and every satellite's place in
its plane. The app has no longitude and no clock time, so it could not use
them anyway: like the Starmind sky, this is a statistically representative
sky for a latitude, date and sun time, not a prediction of tonight's passes.
"""

import csv
import datetime as dt
import json
import os
import sys

import numpy as np

import solar

MU = 398600.4418
R_E = 6378.137
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "starlink_shells.csv")
INC_GROUPS = ((0, 35), (35, 50), (50, 60), (60, 80), (80, 110))
POLAR = (80, 110)
BAND_KM = 10.0
LTAN_BIN_H = 0.5


def main(path):
    d = json.load(open(path))
    n = np.array([x["MEAN_MOTION"] for x in d]) * 2 * np.pi / 86400.0
    alt = (MU / n ** 2) ** (1.0 / 3.0) - R_E
    inc = np.array([x["INCLINATION"] for x in d])
    raan = np.array([x["RA_OF_ASC_NODE"] for x in d])
    epochs = [dt.datetime.fromisoformat(x["EPOCH"]) for x in d]
    # local time of the ascending node: 12 h + (node - Sun's right ascension) / 15
    sun_ra = np.array([solar.sun(t.year, t.month, t.day)[1] * 15.0 for t in epochs])
    ltan = np.mod((raan - sun_ra) / 15.0 + 12.0, 24.0)
    band = np.floor(alt / BAND_KM) * BAND_KM + BAND_KM / 2

    rows, used = [], np.zeros(len(d), bool)
    for lo, hi in INC_GROUPS:
        g = (inc >= lo) & (inc < hi)
        if not g.any():
            continue
        i_med = float(np.median(inc[g]))
        for b in np.unique(band[g]):
            k = g & (band == b)
            used |= k
            if (lo, hi) == POLAR:
                lb = np.floor(ltan[k] / LTAN_BIN_H)
                for v in np.unique(lb):
                    kk = lb == v
                    rows.append(dict(inc=round(i_med, 2), alt=float(b), n=int(kk.sum()),
                                     node="ltan", ltan=round(float(np.median(ltan[k][kk])), 3)))
            else:
                rows.append(dict(inc=round(i_med, 2), alt=float(b), n=int(k.sum()),
                                 node="even", ltan=""))
    if not used.all():
        raise SystemExit("%d satellites outside the inclination groups" % (~used).sum())

    ep = sorted(x["EPOCH"][:10] for x in d)
    with open(OUT, "w", newline="") as f:
        f.write("# Starlink in orbit, from the CelesTrak GP element set for the Starlink group\n")
        f.write("# (%d satellites; element epochs %s to %s, most %s). starlink_today.py.\n"
                % (len(d), ep[0], ep[-1], max(set(ep), key=ep.count)))
        f.write("# inc: median of the inclination group, deg; alt: centre of a 10 km band, km;\n")
        f.write("# node: even = planes spread evenly in node, ltan = one plane at that local time (h)\n")
        w = csv.DictWriter(f, fieldnames=["inc", "alt", "n", "node", "ltan"])
        w.writeheader()
        w.writerows(rows)
    print("%d satellites, %d shells -> %s" % (len(d), len(rows), OUT))
    for lo, hi in INC_GROUPS:
        g = (inc >= lo) & (inc < hi)
        if g.any():
            print("  inclination %5.2f: %5d" % (np.median(inc[g]), g.sum()))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "starlink.json")
