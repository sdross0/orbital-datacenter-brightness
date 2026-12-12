"""
How the evening peak moves through the year.

The tables elsewhere in this repository are all for an equinox. That turns out
to be close to the quietest time of year, so quoting it alone understates the
range badly. Run this to see the whole cycle.

The driver is phase angle. In a dawn-dusk sun-synchronous orbit the angle
Sun-satellite-observer depends on where the Sun sits relative to the orbit
plane, and that swings with the seasons. Near a solstice the satellites are
front-lit, at small phase angles, where Mallama's measured phase function is
several magnitudes brighter than at the side-lit angles you get near an
equinox. The idealised Lambertian model has a much weaker phase dependence, so
the mitigated case moves far more than the unmitigated one.

    python3 seasonal.py            # Blacksburg
    python3 seasonal.py 55         # any latitude
    python3 seasonal.py 37.2 full  # the full filing, ring and ~30 degree shells

The full filing (December 2026) adds the shells near 30 degrees, which drift
through every local time: they are lit from in front in every season and fill
the evenings the ring leaves empty at low and mid latitudes.
"""

import sys

import numpy as np

import lsm as L
import sky_view as SV
import solar

LAT = float(sys.argv[1]) if len(sys.argv) > 1 else 37.2
FULL = len(sys.argv) > 2 and sys.argv[2] == "full"
# "v3" as a further argument scales the mitigated case from Starlink V3 (Mallama et al. 2026)
# instead of Gen2 Mini (2023), the published default: python seasonal.py 37.2 full v3
MIT = "v3" if "v3" in sys.argv[2:] else "mini"
BORTLE = 1

DATES = [(2026, 1, 20, "Jan"), (2026, 2, 19, "Feb"), (2026, 3, 20, "Mar eq"),
         (2026, 4, 20, "Apr"), (2026, 5, 21, "May"), (2026, 6, 21, "Jun sol"),
         (2026, 7, 22, "Jul"), (2026, 8, 22, "Aug"), (2026, 9, 22, "Sep eq"),
         (2026, 10, 23, "Oct"), (2026, 11, 22, "Nov"), (2026, 12, 21, "Dec sol")]


def window(parts, y, m, d, model):
    """First and last minute after sunset with at least one satellite up."""
    on = [t for t in range(0, 241, 2)
          if sum(SV.whole_sky_count(cons, scale, y, m, d, LAT, t, True,
                                    BORTLE, model) for cons, scale in parts) >= 1]
    return (on[0], on[-1]) if on else (None, None)


def peak(parts, y, m, d, model):
    """sky_view.peak_minutes for one or both halves, counts added at each minute."""
    if len(parts) == 1:
        return SV.peak_minutes(parts[0][0], parts[0][1], y, m, d, LAT, True, model, BORTLE)
    best = (None, -1.0)
    dec, _ = solar.sun(y, m, d)
    ss = solar.sunset_lst(LAT, dec)
    for mins in range(0, 241, 10):
        if L.sun_elevation(LAT, ss + mins / 60.0, dec) > 0:
            continue
        tot = sum(SV.whole_sky_count(cons, scale, y, m, d, LAT, mins, True, BORTLE, model)
                  for cons, scale in parts)
        if tot > best[1]:
            best = (mins, tot)
    return best


def main():
    if FULL:
        parts = L.build_full(relax_deg=10.0)
    else:
        cons = L.build_sso(500_000, relax_deg=10.0)
        parts = [(cons, 500_000 / L.total_of(cons))]

    print("Whole sky, %.1f N, dark site, %s. Instantaneous counts at each peak.\n"
          % (LAT, "full filing, 1,000,000" if FULL else "sun-synchronous ring, 500,000"))
    if MIT == "v3":
        print("Mitigated case scaled from Starlink V3 (2026), not Gen2 Mini (2023).\n")
    print("%-8s %11s %11s %8s %9s %9s"
          % ("date", "unmitigated", "mitigated", "stars", "mit/stars", "mit window"))

    for y, m, d, tag in DATES:
        dec, ra = solar.sun(y, m, d)
        ss = solar.sunset_lst(LAT, dec)
        if ss is None:
            print("%-8s  no sunset at this latitude" % tag)
            continue
        pk = {}
        for model in ("boley", MIT):
            pk["mini" if model == MIT else model] = peak(parts, y, m, d, model)
        # Stars are counted at the mitigated peak, which is the moment the
        # comparison is about. Real catalogue positions for that date.
        t_star = pk["mini"][0] if pk["mini"][1] > 0 else pk["boley"][0]
        _, stars = SV.star_counts_zenith(LAT, dec, ra, ss, t_star, BORTLE)
        lo, hi = window(parts, y, m, d, MIT)
        span = "none" if lo is None else "%d-%d min" % (lo, hi)
        ratio = pk["mini"][1] / stars if stars else 0.0
        print("%-8s %11s %11s %8s %9.2f %9s"
              % (tag, "{:,}".format(int(pk["boley"][1])),
                 "{:,}".format(int(pk["mini"][1])),
                 "{:,}".format(stars), ratio, span))

    if not FULL and MIT == "mini":
        print("\nThe mitigated column is the one to watch. It is the optimistic")
        print("reference case, and it is not a floor: at the December solstice it")
        print("is roughly five times its equinox value.")


if __name__ == "__main__":
    main()
