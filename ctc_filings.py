"""
China's CTC-1 and CTC-2 constellations, from their ITU filings (December 2026).

Reads the orbit and phase tables of the two filings and writes ctc_planes.csv,
the table lsm.build_ctc turns into a constellation in the same form as the
Starmind shells. Only the table is committed.

The filings are public in the ITU's "as received" database
(https://www.itu.int/ITU-R/space/asreceived/Publication/AsReceived):

    CTC-1  CHN2025-79441  coordination request, received 24 December 2025
    CTC-2  CHN2025-79398  advance publication (API/A), received 24 December 2025

Each one's package ("download all files") holds a Microsoft Access database:
CTC-1_CRC_20251224.mdb and CTC-2_API_20251225.mdb. Export two tables from each
with mdbtools, then run this script on the four CSV files:

    mdb-export CTC-1_CRC_20251224.mdb orbit > ctc1_orbit.csv
    mdb-export CTC-1_CRC_20251224.mdb phase > ctc1_phase.csv
    mdb-export CTC-2_API_20251225.mdb orbit > ctc2_orbit.csv
    mdb-export CTC-2_API_20251225.mdb phase > ctc2_phase.csv
    python3 ctc_filings.py <directory with the four CSV files>

What the filings give, per orbital plane: the number of satellites, perigee and
apogee altitude, inclination, longitude of the ascending node, whether the plane
is sun-synchronous and, if it is, a local time with its type (all are "D"; read
here as the local time of the descending node), and each satellite's phase angle
in its plane. Each filing has 3,660 planes and 96,714 satellites. The two are the
same design: CTC-2 matches CTC-1 plane for plane except for the local time of one
sun-synchronous plane.

One row per plane and filing. `phases` is either "step:S" (S degrees apart from
0, the usual case) or the filed angles separated by ";".
"""

import csv
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "ctc_planes.csv")


def read(d, name):
    orbit = {r["orb_id"]: r for r in csv.DictReader(open(os.path.join(d, name + "_orbit.csv")))}
    phases = {}
    for r in csv.DictReader(open(os.path.join(d, name + "_phase.csv"))):
        phases.setdefault(r["orb_id"], []).append(float(r["phase_ang"]))
    return orbit, phases


def phase_text(p):
    p = sorted(p)
    if len(p) > 1:
        d = [p[i + 1] - p[i] for i in range(len(p) - 1)]
        if p[0] == 0.0 and max(d) - min(d) < 1e-3:
            return "step:%g" % round(d[0], 4)
    elif p == [0.0]:
        return "step:0"
    return ";".join("%g" % round(x, 4) for x in p)


def main(d):
    rows = []
    for filing in ("ctc1", "ctc2"):
        orbit, phases = read(d, filing)
        for k in sorted(orbit, key=int):
            r = orbit[k]
            n = int(r["nbr_sat_pl"])
            if len(phases.get(k, [])) != n:
                raise SystemExit("%s plane %s: %d satellites, %d phases"
                                 % (filing, k, n, len(phases.get(k, []))))
            rows.append(dict(filing=filing.upper().replace("CTC", "CTC-"), plane=int(k), n=n,
                             perigee_km=float(r["perig_km"]), apogee_km=float(r["apog_km"]),
                             inc=round(float(r["inclin_ang"]), 4),
                             node_long=round(float(r["long_asc"]), 4),
                             sso=r["f_sunsynch"] == "Y", lt_type=r["lt_type"],
                             lt=r["lt_ref"], phases=phase_text(phases[k])))
    with open(OUT, "w", newline="") as f:
        f.write("# CTC-1 (CHN2025-79441) and CTC-2 (CHN2025-79398), orbit and phase tables of the\n")
        f.write("# ITU filings as received 24 December 2025. ctc_filings.py. lt: HHMMSS, lt_type D.\n")
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    for fl in ("CTC-1", "CTC-2"):
        r = [x for x in rows if x["filing"] == fl]
        print("%s: %d planes, %d satellites" % (fl, len(r), sum(x["n"] for x in r)))
    print("wrote %s, %.0f kB" % (OUT, os.path.getsize(OUT) / 1e3))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
