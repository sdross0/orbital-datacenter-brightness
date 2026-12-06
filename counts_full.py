"""
The full filing: the sun-synchronous ring and the shells near 30 degrees.

Every other table in this repository is for the sun-synchronous half alone,
500,000 satellites. This one adds the other half of Table 1 of the 29 May 2026
filing (lsm.build_i30, 500,000) and reports the two halves side by side, with
the same brightness models, the same twilight limit (twilight.py) and the same
conventions as counts_twilight.py: whole sky, above the horizon, naturally
dark site.

    python3 counts_full.py           the evening at Blacksburg, equinox
    python3 counts_full.py peaks     evening peaks by latitude and season (slow)

Requires numpy.
"""

import sys
import numpy as np
import lsm as L
import twilight as T
import realstars as RS
import solar

PARTS = L.build_full(relax_deg=10.0)        # [(ring, scale), (30 deg shells, scale)]


def count(cons, scale, lat, lst, dec, vlim, model):
    r_obs, up, east, north = L.observer(lat, lst)
    s = L.sun_dir(dec)
    f = L.observe if model == "boley" else L.observe_empirical
    n = 0.0
    for c in cons:
        alt, az, d, V, lit = f(L.propagate(c, 0.0), r_obs, up, east, north, s)
        n += (lit & np.isfinite(V) & (alt > -0.005) & (V < vlim)).sum() * scale
    return n


def both(lat, lst, dec, vlim):
    """{model: (ring, shells)} at one instant."""
    return {m: tuple(count(c, sc, lat, lst, dec, vlim, m) for c, sc in PARTS)
            for m in ("boley", "mini")}


def evening():
    lat, dec, ra_sun = 37.23, 0.0, 12.0              # as counts_twilight.py
    print("Blacksburg (37.2 N), equinox, dark site. Whole sky, above the horizon.")
    print("ring = sun-synchronous 500,000; 30deg = the shells near 30 degrees, 500,000.\n")
    print("%5s %6s %6s | %8s %8s %8s | %7s %7s %7s | %6s"
          % ("min", "sun el", "V lim", "unm ring", "unm 30d", "unm all",
             "mit ring", "mit 30d", "mit all", "stars"))
    for mins in (0, 30, 45, 58, 70, 80, 90, 106, 118, 120, 150, 180, 198, 240, 270):
        lst = 18.0 + mins / 60.0
        el = L.sun_elevation(lat, lst, dec)
        vl = float(T.nelm(el, None))
        c = both(lat, lst, dec, vl)
        s_alt, _, s_mag, _ = RS.sky(lst, ra_sun, lat)
        up = s_alt > 0
        ns = int((s_mag[up] + L.K_EXT * L.airmass(s_alt[up]) < vl).sum())
        print("%5d %6.1f %6.2f | %8s %8s %8s | %7s %7s %7s | %6s" % (
            mins, el, vl, *("{:,}".format(int(round(x))) for x in
                            (c["boley"][0], c["boley"][1], sum(c["boley"]),
                             c["mini"][0], c["mini"][1], sum(c["mini"]))),
            "{:,}".format(ns)))


LATS = (0.0, 15.0, 28.0, 37.2, 45.0, 51.5, 60.0)
DATES = ((2026, 9, 22, "Sep equinox"), (2026, 12, 21, "Dec solstice"), (2026, 6, 21, "Jun solstice"))


def peaks():
    """Largest whole-sky count in the 6 hours after sunset, 5-minute steps,
    for the ring, the shells and both together (each peak at its own time)."""
    print("Evening peaks, whole sky, dark site. ring / 30 deg shells / all 1,000,000.\n")
    print("%-13s %6s | %26s | %26s" % ("date", "lat", "no mitigation", "optimistic"))
    for y, m, d, tag in DATES:
        dec, _ = solar.sun(y, m, d)
        for lat in LATS:
            ss = solar.sunset_lst(lat, dec)
            if ss is None:
                continue
            rows = []
            for mins in range(0, 361, 5):
                lst = ss + mins / 60.0
                vl = float(T.nelm(L.sun_elevation(lat, lst, dec), None))
                c = both(lat, lst, dec, vl)
                rows.append((*c["boley"], sum(c["boley"]), *c["mini"], sum(c["mini"])))
            pk = np.array(rows).max(axis=0)
            print("%-13s %6.1f | %8s %8s %8s | %8s %8s %8s"
                  % (tag, lat, *("{:,}".format(int(round(x))) for x in pk)), flush=True)


if __name__ == "__main__":
    peaks() if len(sys.argv) > 1 and sys.argv[1] == "peaks" else evening()
