"""
The AI1 radiator and body as surfaces of their own. A sensitivity beside the
array-orientation analysis (ORIENTATION.md, section 7); it feeds nothing else
and changes neither reference case.

Attitude, from SpaceX's own drawings and stills (spacex.com/spacexsi/starmind):
the arrays face the Sun, the wingspan lies along the orbit, and the radiator
stands at right angles to the wingspan, edge-on to the Sun.

    n   array normal          = s, the direction to the Sun
    w   wingspan axis         = along-track, made perpendicular to s
    radiator                  two faces with normals +w and -w, RAD_AREA each

    light on a radiator face  (1) the sunlit Earth: a uniform diffuse sphere of
                                  albedo 0.30 (plate.earthshine_back)
                              (2) the Sun, if the face is turned off edge-on by
                                  an angle eps about the vertical: sin(eps) of
                                  direct sunlight on one face. eps stands for
                                  pointing error and for a panel that is not
                                  flat. Every satellite gets the same eps, half
                                  of them turned each way.
    radiator finish           diffuse, albedo swept over RHO
    body                      a diffuse sphere, zeta = albedo x cross-section,
                              the photometry of lsm.observe

Not modeled: a mirror-like radiator finish, the radiator's shadow on the
arrays and the arrays' on the radiator, and the truss and frames of the body.

Blacksburg, dark site, the README's naked-eye limit and evening scan.

    python3 surfaces.py        # prints the tables, writes orientation_surfaces.csv
"""

import csv

import numpy as np

import lsm as L
import orientation as O
import plate as P
import solar
import twilight as T

RAD_AREA = 160.0               # m2 per face (SpaceX Starmind page, August 2026 design)
RHO = (0.1, 0.5, 0.9)          # radiator albedo: dark, gray, white
EPS = (0.0, 2.0, 5.0)          # degrees off edge-on to the Sun
ZETA_BODY = (1.0, 5.0)         # m2
LAT, BORTLE = 37.2, 1
OUT = "orientation_surfaces.csv"


def radiator(pos, that, d, o, s, sign):
    """
    The radiator face the observer sees, per unit (albedo x area): the flux
    from earthshine, and the flux per sin(eps) from the Sun, as fractions of
    direct sunlight. sign = +1 or -1, the way each satellite is turned.
    """
    w = that - (that @ s)[:, None] * s[None, :]
    w /= np.linalg.norm(w, axis=1)[:, None]
    side = np.sign(np.einsum("ij,ij->i", w, o))
    face = w * side[:, None]                               # outward normal of that face
    g = np.einsum("ij,ij->i", face, o) / (np.pi * (d * 1e3) ** 2)
    E = P.earthshine_back(pos, -face, s, n_patch=(12, 24))
    return E * g, np.where(sign == side, g, 0.0), E


def sphere(o, s, d):
    """A diffuse sphere of zeta = 1 m2 (lsm.observe), fraction of direct sunlight."""
    phi = np.arccos(np.clip(o @ s, -1.0, 1.0))
    return ((2.0 / (3.0 * np.pi ** 2)) * ((np.pi - phi) * np.cos(phi) + np.sin(phi))
            / (d * 1e3) ** 2)


def evening(cons, scale, dec, rng):
    """Every case at its own evening peak. Returns {key: (alone, with rest, minute, median V, brightest V)}."""
    s = L.sun_dir(dec)
    best, earth = {}, None
    for m, lst, sun_el in O.evening_times(LAT, dec):
        vl = float(T.nelm(sun_el, T.BORTLE[BORTLE]))
        r_o, u, e, n = L.observer(LAT, lst)
        parts = []
        for c in cons:
            pos, rhat, that, hhat, alt = P.state(c, 0.0)
            rel = pos - r_o
            d = np.linalg.norm(rel, axis=1)
            el = np.arcsin(np.clip(rel @ u / d, -1.0, 1.0))
            k = L.sunlit(pos, s) & (el > -0.005)
            pos, that, d, el = pos[k], that[k], d[k], el[k]
            o = -(pos - r_o) / d[:, None]
            sign = rng.choice((-1.0, 1.0), size=d.size)
            fe, fs, E = radiator(pos, that, d, o, s, sign)
            a, z, dd, Vf, lit = L.observe_empirical(pos, r_o, u, e, n, s, k=0.0)
            rest = 10.0 ** (-0.4 * (Vf - P.V_SUN))            # the mitigated reference
            parts.append((fe, fs, sphere(o, s, d), rest, L.K_EXT * L.airmass(el), E))
        cases = [(("radiator", rho, eps), lambda p, rho=rho, eps=eps:
                  rho * RAD_AREA * (p[0] + np.sin(np.radians(eps)) * p[1]))
                 for rho in RHO for eps in EPS]
        cases += [(("body", z, 0.0), lambda p, z=z: z * p[2]) for z in ZETA_BODY]
        for key, flux in cases:
            alone = both = 0.0
            mags = []
            for p in parts:
                f = flux(p)
                V = P.mag(f) + p[4]
                alone += ((f > 0) & (V < vl)).sum() * scale
                both += (P.mag(f + p[3]) + p[4] < vl).sum() * scale
                mags.append(V[f > 0])
            mags = np.concatenate(mags)
            if mags.size == 0:
                continue
            if key not in best or alone > best[key][0] or (alone == best[key][0] == 0
                                                           and both > best[key][1]):
                best[key] = (alone, both, m, float(np.median(mags)), float(mags.min()))
        if m == 60:
            earth = np.concatenate([p[5] for p in parts])
    return best, earth


def equivalent_zeta(phase_deg):
    """The diffuse sphere as bright as the mitigated reference at one phase angle."""
    v_ref = L.mini_v1000(phase_deg) - L.AI1_DELTA_MAG
    phi = np.radians(phase_deg)
    g = (2.0 / (3.0 * np.pi ** 2)) * ((np.pi - phi) * np.cos(phi) + np.sin(phi)) / 1e12
    return 10.0 ** (-0.4 * (v_ref - L.V_SUN)) / g


def main():
    cons, scale = O.setup()
    rng = np.random.default_rng(3)
    fmt = lambda x: "{:,}".format(int(x))
    rows = []
    print("Radiator and body as surfaces of their own. Blacksburg, dark site.\n"
          "Radiator %.0f m2 per face, edge-on to the Sun, wingspan along the orbit.\n"
          "Counts at each case's own evening peak: alone / with the rest of the\n"
          "spacecraft (the mitigated reference case).\n" % RAD_AREA)
    for y, mo, d, tag in O.DATES:
        dec, _ = solar.sun(y, mo, d)
        best, earth = evening(cons, scale, dec, rng)
        ref = O.reference_peak(cons, scale, LAT, dec, BORTLE, "mini")
        print("%s.  mitigated reference alone: %s" % (tag, fmt(ref[1])))
        print("  earthshine on the radiator face in view, 60 min after sunset, as a\n"
              "  fraction of direct sunlight: median %.4f, 95th percentile %.4f"
              % (np.median(earth), np.percentile(earth, 95)))
        print("  %-22s" % "radiator albedo"
              + "".join("%26s" % ("%g deg off edge-on" % e) for e in EPS))
        for rho in RHO:
            print("  %-22.1f" % rho + "".join(
                "%12s /%7s %5.1f" % (fmt(best[("radiator", rho, e)][0]),
                                     fmt(best[("radiator", rho, e)][1]),
                                     best[("radiator", rho, e)][4]) for e in EPS))
        print("  (third number: the brightest single radiator, V)")
        for z in ZETA_BODY:
            b = best[("body", z, 0.0)]
            print("  body, zeta %g m2: %s alone, median V %.1f, brightest %.1f"
                  % (z, fmt(b[0]), b[3], b[4]))
        print()
        for (surf, a, e), (alone, both, m, med, br) in best.items():
            rows.append(dict(date=tag, surface=surf,
                             albedo=a if surf == "radiator" else "",
                             zeta_m2=a if surf == "body" else "",
                             deg_off_edge_on=e if surf == "radiator" else "",
                             count_alone=int(alone), count_with_rest=int(both),
                             mitigated_reference=int(ref[1]), peak_min=m,
                             median_V=round(med, 2), brightest_V=round(br, 2)))
    print("The mitigated reference case is as bright as a diffuse sphere of zeta =\n"
          "  %.1f m2 at phase 30 deg, %.1f at 60, %.1f at 90, %.1f at 120."
          % tuple(equivalent_zeta(p) for p in (30, 60, 90, 120)))
    with open(OUT, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print("\nwrote %s" % OUT)


if __name__ == "__main__":
    main()
