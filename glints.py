"""
Glints from one place: how many flashes a night, how bright, when and where.

The two reference cases (lsm.py) are averages: a satellite is as bright as a
sphere or a measured Starlink, whatever its attitude. A flat array mirrors the
Sun instead, and only where the mirror ray lands. ORIENTATION.md section 6
shows that a Sun-pointing array sends that ray back toward the Sun, so a
perfectly pointed constellation flashes only for observers near the
anti-solar point. Real arrays are not perfectly pointed. This script asks how
many flashes one observer sees when each array is off the Sun by a small
error.

Model
    attitude      array normal = direction to the Sun, plus a pointing error
                  eps, a 2-D Gaussian of width sigma per axis (an error that
                  is the same for a satellite through a pass: a bias, not a
                  fast jitter). sigma = 0 is perfect pointing.
    glint         the mirror ray leaves the plate at 2 eps from the Sun's
                  direction, so it reaches the observer when eps = phi/2
                  toward the observer, phi the phase angle
                  (Sun-satellite-observer). plate.plate_flux's specular
                  term, 840 m2, R = 0.05 with Fresnel's rise, extinction
                  included. Lobe 0 is a flat plate: the mirror image of the
                  Sun's disk, uniform out to its edge (0.267 deg) and nothing
                  beyond. Lobe 1 deg is a wavy plate: plate.py's Gaussian.
                  (plate.py's Gaussian for a flat plate has tails past the
                  disk's edge; they would make flat flashes about 2.7 times
                  too long and too many.)
    counted       from sunset to sunrise; a flash counts if it is brighter
                  than V_t and than the naked-eye limit at the zenith at
                  that moment (twilight.nelm, dark site). A flash of -8 is
                  visible minutes after sunset.
    flash         the satellite is brighter than V_t while the mirror ray
                  is within delta_max of the observer. In eps that is a disk
                  of radius delta_max/2 around the needed eps.
    expected      P(brighter than V_t) for one satellite = the Gaussian's
                  mass in that disk (non-central chi-square, 2 d.o.f.).
                  Summed over every sunlit satellite above the horizon: the
                  number flashing at that moment, on average.
    rate          a disk of radius r whose centre moves at angular speed v
                  is crossed, on average, in pi r / (2 v); the number
                  flashing divided by that is the flashes per unit time.
    tumbling      a dead satellite with its normal anywhere on the sphere:
                  P = (1 - cos r) / 2; reported per 1,000 such satellites.

Not modeled: the back of the array, the radiator and the body (surfaces.py),
fast jitter (shorter, more numerous flashes for the same total), and
anything that makes the error depend on where the satellite is in its orbit.

    python3 glints.py               the sites and dates below, writes glints.csv
"""

import csv
import sys

import numpy as np
from scipy.stats import ncx2

import lsm as L
import plate as P
import solar
import twilight as T

N_SATS, RELAX = 500_000, 10.0
AREA, R0 = 840.0, 0.05
SIGMAS = (0.0, 0.5, 1.0, 2.0, 5.0)          # deg, pointing error per axis
LOBES = (0.0, 1.0)                           # deg, reflected-lobe width
V_TS = (0.0, -4.0)                           # flashes brighter than these
STEP_MIN = 5
DT = 1.0                                     # s, for angular speeds
SUN_DOWN = 0.0                               # count from sunset: a flash beats twilight

SITES = (("Mauna Kea, Hawaii", 19.8), ("Cherry Springs, Pennsylvania", 41.7),
         ("Churchill, Manitoba", 58.8), ("Rubin Observatory, Chile", -30.24))
DATES = ((2026, 1, 20, "Jan"), (2026, 2, 19, "Feb"), (2026, 3, 20, "Mar eq"),
         (2026, 4, 20, "Apr"), (2026, 5, 21, "May"), (2026, 6, 21, "Jun sol"),
         (2026, 7, 22, "Jul"), (2026, 8, 22, "Aug"), (2026, 9, 22, "Sep eq"),
         (2026, 10, 23, "Oct"), (2026, 11, 22, "Nov"), (2026, 12, 21, "Dec sol"))

LN10_25 = np.log(10.0) / 2.5
SUN_RADIUS = np.radians(0.2666)              # angular radius of the Sun's disk


def snapshot(cons, lat, lst, s):
    """Sunlit satellites above the horizon: phase, range, elevation, azimuth,
    and the angular speed of the Sun-observer bisector (rad/s)."""
    out = []
    for t, dl in ((0.0, 0.0), (DT, DT / 3600.0)):
        r_o, up, east, north = L.observer(lat, lst + dl)
        rows = []
        for c in cons:
            pos = P.state(c, t)[0]
            rel = pos - r_o
            d = np.linalg.norm(rel, axis=1)
            o = -rel / d[:, None]
            h = s[None, :] + o
            h /= np.linalg.norm(h, axis=1)[:, None]
            el = np.arcsin(np.clip(-(o @ up), -1, 1))
            az = np.arctan2(-(o @ east), -(o @ north)) % (2 * np.pi)
            rows.append((pos, d, o, h, el, az))
        out.append([np.concatenate(x) for x in zip(*rows)])
    (pos, d, o, h, el, az), h1 = out[0], out[1][3]
    v = np.linalg.norm(h1 - h, axis=1) / DT
    keep = L.sunlit(pos, s) & (el > 0.0)
    phi = np.arccos(np.clip(o @ s, -1.0, 1.0))
    return phi[keep], d[keep], el[keep], az[keep], v[keep]


def peak_mag(phi, d_km, el, lobe_deg):
    """V at the centre of the reflected beam, extinction included."""
    mu = np.cos(phi / 2.0)
    R = R0 + (1.0 - R0) * (1.0 - mu) ** 5
    omega = P.OMEGA_SUN + 2.0 * np.pi * np.radians(lobe_deg) ** 2
    f = R * AREA * mu / (omega * (d_km * 1e3) ** 2)
    return P.mag(f) + L.K_EXT * L.airmass(el), omega / (2.0 * np.pi)


def flashes(phi, d, el, v, sigma_deg, lobe_deg, v_t):
    """(number flashing now, flashes per hour, P per satellite) for one case."""
    V0, sig2 = peak_mag(phi, d, el, lobe_deg)
    ok = V0 < v_t
    r = np.zeros_like(phi)
    if lobe_deg == 0.0:
        r[ok] = 0.5 * SUN_RADIUS                                   # the Sun's disk
    else:
        r[ok] = 0.5 * np.sqrt(2.0 * sig2 * (v_t - V0[ok]) * LN10_25)   # disk radius in eps
    need = phi / 2.0
    p = np.zeros_like(phi)
    if sigma_deg == 0.0:
        p[ok] = (need[ok] < r[ok]).astype(float)
    else:
        sg = np.radians(sigma_deg)
        p[ok] = ncx2.cdf((r[ok] / sg) ** 2, 2, (need[ok] / sg) ** 2)
    dur = np.where(ok & (v > 0), np.pi * r / (2.0 * np.maximum(v, 1e-12)), np.inf)
    return p.sum(), (p / dur).sum() * 3600.0, p, r


def night(cons, scale, lat, y, m, d):
    dec, _ = solar.sun(y, m, d)
    s = L.sun_dir(dec)
    ss = solar.sunset_lst(lat, dec)
    rows = []
    t0 = ss if ss is not None else 12.0          # midnight sun / polar night: whole day
    for k in range(0, int(24 * 60 / STEP_MIN)):
        lst = t0 + k * STEP_MIN / 60.0
        sun_el = L.sun_elevation(lat, lst, dec)
        if ss is not None and k > 0 and sun_el > 0:
            break                                 # sunrise
        if sun_el > SUN_DOWN:
            continue
        phi, dist, el, az, v = snapshot(cons, lat, lst, s)
        lim = float(T.nelm(sun_el))               # naked-eye limit at the zenith, dark site
        for sg in SIGMAS:
            for lobe in LOBES:
                for vt in V_TS:
                    n, rate, p, r = flashes(phi, dist, el, v, sg, lobe, min(vt, lim))
                    w = p * scale
                    rows.append(dict(min_after_sunset=k * STEP_MIN, sun_el=round(sun_el, 2),
                                     sigma=sg, lobe=lobe, v_t=vt, n_now=n * scale,
                                     per_hour=rate * scale,
                                     el_mean=float(np.degrees((w * el).sum() / w.sum())) if w.sum() else "",
                                     az_mean=float(np.degrees(np.arctan2((w * np.sin(az)).sum(),
                                                                         (w * np.cos(az)).sum())) % 360)
                                     if w.sum() else ""))
        # tumbling: per 1,000 dead satellites spread like the rest
        for lobe in LOBES:
            for vt in V_TS:
                V0, sig2 = peak_mag(phi, dist, el, lobe)
                vt = min(vt, lim)
                ok = V0 < vt
                if lobe == 0.0:
                    rr = np.where(ok, 0.5 * SUN_RADIUS, 0.0)
                else:
                    rr = np.where(ok, 0.5 * np.sqrt(2.0 * sig2 * np.maximum(vt - V0, 0)
                                                    * LN10_25), 0.0)
                pt = (1.0 - np.cos(rr)) / 2.0
                rows.append(dict(min_after_sunset=k * STEP_MIN, sun_el=round(sun_el, 2),
                                 sigma="tumbling", lobe=lobe, v_t=vt,
                                 n_now=pt.sum() * scale * 1000.0 / N_SATS,
                                 per_hour="", el_mean="", az_mean=""))
    return rows


def main():
    cons = L.build_sso(N_SATS, relax_deg=RELAX)
    scale = N_SATS / L.total_of(cons)
    sites = SITES if len(sys.argv) < 2 else [s for s in SITES if sys.argv[1] in s[0]]
    out = []
    for name, lat in sites:
        for y, m, d, tag in DATES:
            rows = night(cons, scale, lat, y, m, d)
            for r in rows:
                r.update(site=name, lat=lat, date=tag)
            out += rows
            print("%s, %s: done (%d steps)" % (name, tag, len({r["min_after_sunset"] for r in rows})),
                  flush=True)
    fn = "glints.csv" if len(sys.argv) < 2 else "glints_%s.csv" % sys.argv[1].split()[0]
    with open(fn, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["site", "lat", "date", "min_after_sunset", "sun_el",
                                           "sigma", "lobe", "v_t", "n_now", "per_hour",
                                           "el_mean", "az_mean"])
        w.writeheader()
        w.writerows(out)
    print("wrote", fn)


if __name__ == "__main__":
    main()
