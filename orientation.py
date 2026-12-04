"""
Array orientation against brightness: how much sky for how much power.

The same 500,000 sun-synchronous satellites and the same count pipeline as
the published tables (whole sky, zenith limit from twilight.py, each case at
its own evening peak, as in seasonal.py). Only the attitude of the solar
array changes. See ORIENTATION.md.

    python3 orientation.py check     the two reference cases through this
                                     pipeline, against the published numbers
    python3 orientation.py power     power fraction of each attitude, and how
                                     many satellites show their sunlit side
                                     (geometry only, no optical constants)
    python3 orientation.py counts    naked-eye counts with the plate model
                                     (writes orientation_results.csv)
    python3 orientation.py back      sensitivity: earthshine on the array backs
    python3 orientation.py aim       glints aimed on purpose at one observer
                                     (writes orientation_aim.csv)

Requires numpy.
"""

import sys
import csv
import numpy as np

import lsm as L
import plate as P
import solar
import twilight as T

N_SATS = 500_000
RELAX = 10.0
AREA = 840.0                   # m2 of solar array (AI1: 1,000 m2 less 160 m2 radiator)
NIGHT_DEG = -6.0               # "night side" = Sun more than 6 deg down
STEP_MIN = 10                  # as sky_view.peak_minutes

SITES = (("Blacksburg", 37.2, 1), ("Leiden", 52.2, 7), ("65 N", 65.0, 1))
DATES = ((2026, 9, 22, "Sep equinox"), (2026, 12, 21, "Dec solstice"))

# whole sky, 37.2 N, dark site, README "The season matters" table
PUBLISHED = {("Sep equinox", "boley"): 37803, ("Sep equinox", "mini"): 3576,
             ("Dec solstice", "boley"): 62272, ("Dec solstice", "mini"): 18779}


def cases(table):
    """(key, label, attitude law). Order is the order of the tables."""
    out = [("sun", "1 Sun-pointing", P.att_sun)]
    for g in (10, 20, 30, 45, 60):
        out.append(("fixed%d" % g, "2 Fixed, tilted %d deg to zenith" % g, P.att_fixed(g)))
    out.append(("limb_night", "3 Terminator tracking, over the night side",
                P.att_limb(0.0)))
    out.append(("limb_always", "3 Terminator tracking, whole orbit", P.att_limb(None)))
    for p in (0.9, 0.75, 0.5, 0.0):
        out.append(("opt%02d" % round(p * 100),
                    "4 Optimized, at least %d%% power" % round(p * 100),
                    P.att_optimized(p, table)))
    return out


def evening_times(lat, dec):
    """Local solar times through the evening, as sky_view.peak_minutes scans."""
    ss = solar.sunset_lst(lat, dec)
    if ss is None:
        return []
    out = []
    for m in range(0, 241, STEP_MIN):
        lst = ss + m / 60.0
        el = L.sun_elevation(lat, lst, dec)
        if el <= 0:
            out.append((m, lst, el))
    return out


def reference_peak(cons, scale, lat, dec, bortle, model):
    """The published pipeline, verbatim, for the two reference cases."""
    s = L.sun_dir(dec)
    f = L.observe if model == "boley" else L.observe_empirical
    best = (None, -1.0, None)
    for m, lst, el in evening_times(lat, dec):
        vl = float(T.nelm(el, T.BORTLE[bortle]))
        r, u, e, n = L.observer(lat, lst)
        tot, mags = 0.0, []
        for c in cons:
            a, z, dd, V, lit = f(L.propagate(c, 0.0), r, u, e, n, s)
            k = lit & np.isfinite(V) & (a > -0.005) & (V < vl)
            tot += k.sum() * scale
            mags.append(V[k])
        if tot > best[1]:
            mags = np.concatenate(mags)
            best = (m, tot, float(np.median(mags)) if mags.size else float("nan"))
    return best


def power_fraction(cons, law, s):
    """Orbit-average power relative to a Sun-pointing array on the same orbit."""
    num = den = 0.0
    for c in cons:
        pos, rhat, that, hhat, alt = P.state(c, 0.0)
        lit = L.sunlit(pos, s)
        n = law(rhat, that, hhat, s, alt)
        num += (np.clip(n @ s, 0.0, 1.0) * lit).sum()
        den += lit.sum()
    return num / den


def geometry_peak(cons, scale, lat, dec, law):
    """
    Geometry only. Through the evening, the largest number of satellites that
    are sunlit, above the horizon, and have the sunlit side of the array
    turned toward the observer. Also the number sunlit and up at that time.
    """
    s = L.sun_dir(dec)
    best = (None, -1.0, 0.0, None)
    for m, lst, el in evening_times(lat, dec):
        if el > NIGHT_DEG:
            continue
        r, u, e, n = L.observer(lat, lst)
        front = up = 0.0
        for c in cons:
            o = P.observe_plate(c, 0.0, law, r, u, e, n, s, 1.0, 1.0)
            k = o["sunlit"] & (o["alt"] > -0.005)
            up += k.sum() * scale
            front += (k & (o["f_diffuse"] > 0)).sum() * scale
        if front > best[1]:
            best = (m, front, up, el)
    return best


def plate_evening(cons, scale, lat, dec, bortle, law, rhos, R0, lobe):
    """
    Naked-eye counts through one evening with the plate model.

    The geometry is computed once per time step and reused for every albedo,
    since the diffuse term is linear in it. For each albedo, with and without
    the floor, returns the count at its own peak, when that is, and the
    median V of the satellites counted.

    floor  the Mallama-anchored reference case (lsm.observe_empirical) added
           as the light from everything that is not array. Without it the
           count is of the arrays alone.
    Also returns the largest number of satellites, at any one time, whose
    specular term alone is brighter than V = -4.
    """
    s = L.sun_dir(dec)
    best = {(rho, fl): (None, -1.0, float("nan")) for rho in rhos for fl in (0, 1)}
    glint = 0.0
    for m, lst, el in evening_times(lat, dec):
        vl = float(T.nelm(el, T.BORTLE[bortle]))
        r, u, e, n = L.observer(lat, lst)
        obs = []
        g = 0.0
        for c in cons:
            o = P.observe_plate(c, 0.0, law, r, u, e, n, s, AREA, 1.0, R0, lobe)
            a, z, dd, Vf, lit = L.observe_empirical(o["pos"], r, u, e, n, s, k=0.0)
            o["f_floor"] = 10.0 ** (-0.4 * (Vf - P.V_SUN))
            o["up"] = o["sunlit"] & (o["alt"] > -0.005)
            Vs = P.mag(o["f_specular"]) + o["ext"]
            g += (o["up"] & (Vs < -4.0)).sum() * scale
            obs.append(o)
        glint = max(glint, g)
        for rho in rhos:
            for fl in (0, 1):
                tot, mags = 0.0, []
                for o in obs:
                    f = rho * o["f_diffuse"] + o["f_specular"] + fl * o["f_floor"]
                    V = P.mag(f) + o["ext"]
                    k = o["up"] & (f > 0) & (V < vl)
                    tot += k.sum() * scale
                    mags.append(V[k])
                if tot > best[(rho, fl)][1]:
                    mags = np.concatenate(mags)
                    best[(rho, fl)] = (m, tot, float(np.median(mags)) if mags.size
                                       else float("nan"))
    return best, glint


def setup():
    cons = L.build_sso(N_SATS, relax_deg=RELAX)
    return cons, N_SATS / L.total_of(cons)


def run_check():
    cons, scale = setup()
    print("Reference cases through this pipeline, Blacksburg 37.2 N, dark site\n")
    print("%-14s %-6s %10s %10s" % ("date", "model", "here", "published"))
    ok = True
    for y, mo, d, tag in DATES:
        dec, _ = solar.sun(y, mo, d)
        for model in ("boley", "mini"):
            m, n, med = reference_peak(cons, scale, 37.2, dec, 1, model)
            pub = PUBLISHED[(tag, model)]
            ok &= int(n) == pub
            print("%-14s %-6s %10d %10d" % (tag, model, int(n), pub))
    print("\n%s" % ("identical" if ok else "DIFFERENT: do not go further"))


def run_power():
    cons, scale = setup()
    table = P.HideTable(NIGHT_DEG)
    cs = cases(table)
    print("Geometry only. No albedo or reflectance enters anything below.\n")
    print("Orbit-average power, as a fraction of a Sun-pointing array\n")
    print("%-46s" % "attitude" + "".join("%14s" % t for *_, t in DATES))
    pw = {}
    for key, label, law in cs:
        row = []
        for y, mo, d, tag in DATES:
            dec, _ = solar.sun(y, mo, d)
            pw[(key, tag)] = power_fraction(cons, law, L.sun_dir(dec))
            row.append(pw[(key, tag)])
        print("%-46s" % label + "".join("%13.1f%%" % (100 * x) for x in row))

    print("\nThe same through the year, for the two attitudes that hide the sunlit")
    print("side: optimized with no power floor, and terminator tracking over the")
    print("night side\n")
    print("%-10s %12s %12s" % ("date", "optimized", "term. track"))
    laws = dict((k, lw) for k, _, lw in cs)
    yr = []
    for mo in range(1, 13):
        dec, _ = solar.sun(2026, mo, 21)
        s = L.sun_dir(dec)
        a, b = (power_fraction(cons, laws["opt00"], s),
                power_fraction(cons, laws["limb_night"], s))
        yr.append((a, b))
        print("%-10s %11.1f%% %11.1f%%" % ("2026-%02d-21" % mo, 100 * a, 100 * b))
    print("%-10s %11.1f%% %11.1f%%" % ("mean", 100 * np.mean([a for a, _ in yr]),
                                     100 * np.mean([b for _, b in yr])))

    print("\nSatellites sunlit, above the horizon, and showing the sunlit side of")
    print("the array to the observer, at the time of evening when that number is")
    print("largest (Sun at least 6 deg down). 'up' = sunlit and above the horizon")
    print("at the same moment, whatever side they show.\n")
    for name, lat, bortle in SITES:
        for y, mo, d, tag in DATES:
            dec, _ = solar.sun(y, mo, d)
            print("%s, %s" % (name, tag))
            print("  %-46s %7s %9s %9s %7s" % ("attitude", "power", "lit side", "up", "min"))
            for key, label, law in cs:
                m, front, up, el = geometry_peak(cons, scale, lat, dec, law)
                if m is None:
                    print("  %-46s %6.1f%% %9s" % (label, 100 * pw[(key, tag)], "-"))
                    continue
                print("  %-46s %6.1f%% %9s %9s %7d"
                      % (label, 100 * pw[(key, tag)], "{:,}".format(int(round(front))),
                         "{:,}".format(int(round(up))), m))
            print()


RHOS = (0.02, 0.05, 0.10, 0.20)


def run_counts(R0=0.05, lobe=1.0, out="orientation_results.csv"):
    cons, scale = setup()
    table = P.HideTable(NIGHT_DEG)
    cs = cases(table)
    rows = []
    fmt = lambda x: "{:,}".format(int(x))      # truncated, as the published tables
    for name, lat, bortle in SITES:
        for y, mo, d, tag in DATES:
            dec, _ = solar.sun(y, mo, d)
            s = L.sun_dir(dec)
            ref = {mdl: reference_peak(cons, scale, lat, dec, bortle, mdl)
                   for mdl in ("boley", "mini")}
            print("\n%s (Bortle %d), %s.  reference cases: no mitigation %s, "
                  "Mallama-anchored %s"
                  % (name, bortle, tag, fmt(ref["boley"][1]), fmt(ref["mini"][1])))
            print("  %-44s %6s |" % ("attitude", "power")
                  + "".join("%9s" % ("rho %.2f" % r) for r in RHOS) + " |"
                  + "".join("%9s" % ("rho %.2f" % r) for r in RHOS) + " | med V")
            print("  %-44s %6s |%s |%s |" % ("", "", "arrays alone".center(36),
                                              "arrays + floor".center(36)))
            for key, label, law in cs:
                pw = power_fraction(cons, law, s)
                best, glint = plate_evening(cons, scale, lat, dec, bortle, law,
                                            RHOS, R0, lobe)
                for (rho, fl), (m, n, md) in best.items():
                    rows.append(dict(site=name, lat=lat, bortle=bortle, date=tag,
                                     case=key, label=label, power=round(pw, 4),
                                     rho_front=rho, floor=fl, count=int(n),
                                     median_V="" if np.isnan(md) else round(md, 2),
                                     peak_min=m,
                                     glints_brighter_than_m4=int(glint)))
                print("  %-44s %5.1f%% |" % (label, 100 * pw)
                      + "".join("%9s" % fmt(best[(r, 0)][1]) for r in RHOS) + " |"
                      + "".join("%9s" % fmt(best[(r, 1)][1]) for r in RHOS)
                      + " | %5.2f" % best[(0.05, 1)][2], flush=True)
            for mdl, lab in (("boley", "no mitigation (reference)"),
                             ("mini", "Mallama-anchored (reference)")):
                rows.append(dict(site=name, lat=lat, bortle=bortle, date=tag,
                                 case=mdl, label=lab, power="", rho_front="",
                                 floor="", count=int(ref[mdl][1]),
                                 median_V="" if np.isnan(ref[mdl][2]) else round(ref[mdl][2], 2),
                                 peak_min=ref[mdl][0], glints_brighter_than_m4=""))
    with open(out, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print("\nwrote %s" % out)


def run_back(rho_backs=(0.05, 0.2, 0.5), keys=("fixed30", "limb_night", "opt00")):
    """
    Sensitivity: sunlit Earth lighting the BACK of an array that has turned
    its front away from the ground. Blacksburg, dark site. The back is taken
    as a diffuse plate; the Earth as a uniform diffuse sphere of albedo 0.30.
    """
    cons, scale = setup()
    table = P.HideTable(NIGHT_DEG)
    cs = [c for c in cases(table) if c[0] in keys]
    lat, bortle = 37.2, 1
    fmt = lambda x: "{:,}".format(int(x))
    print("Earthshine on the array backs. Blacksburg, dark site, 840 m2.\n"
          "Counts at each case's own evening peak; V is for the back alone.\n")
    for y, mo, d, tag in DATES:
        dec, _ = solar.sun(y, mo, d)
        s = L.sun_dir(dec)
        print("%s" % tag)
        print("  %-44s" % "attitude"
              + "".join("%22s" % ("back albedo %.2f" % r) for r in rho_backs))
        print("  %-44s" % "" + "".join("%22s" % "alone  +floor  med V" for r in rho_backs))
        for key, label, law in cs:
            best = {(r, fl): (-1.0, float("nan")) for r in rho_backs for fl in (0, 1)}
            for m, lst, el in evening_times(lat, dec):
                vl = float(T.nelm(el, T.BORTLE[bortle]))
                r_o, u, e, n = L.observer(lat, lst)
                obs = []
                for c in cons:
                    o = P.observe_plate(c, 0.0, law, r_o, u, e, n, s, AREA, 1.0)
                    k = o["sunlit"] & (o["alt"] > -0.005)
                    pos, nn = o["pos"][k], o["n"][k]
                    rel = pos - r_o
                    dist = np.linalg.norm(rel, axis=1)
                    toobs = -rel / dist[:, None]
                    cb = np.clip(-np.einsum("ij,ij->i", nn, toobs), 0.0, None)
                    E = P.earthshine_back(pos, nn, s, n_patch=(12, 24))
                    fb = E * AREA * cb / (np.pi * (dist * 1e3) ** 2)
                    a, z, dd, Vf, lit = L.observe_empirical(pos, r_o, u, e, n, s, k=0.0)
                    obs.append((fb, 10.0 ** (-0.4 * (Vf - P.V_SUN)), o["ext"][k]))
                for r in rho_backs:
                    for fl in (0, 1):
                        tot, mags = 0.0, []
                        for fb, ff, ext in obs:
                            f = r * fb + fl * ff
                            V = P.mag(f) + ext
                            kk = (f > 0) & (V < vl)
                            tot += kk.sum() * scale
                            mags.append((P.mag(r * fb) + ext)[fb > 0])
                        if tot > best[(r, fl)][0]:
                            mm = np.concatenate(mags)
                            best[(r, fl)] = (tot, float(np.median(mm)) if mm.size
                                             else float("nan"))
            print("  %-44s" % label
                  + "".join("%7s %7s %6.1f" % (fmt(best[(r, 0)][0]), fmt(best[(r, 1)][0]),
                                               best[(r, 0)][1]) for r in rho_backs),
                  flush=True)
        print()


def run_aim(lat=37.2, minutes=(40, 60, 90), keep=(0.9, 0.5), lobes=(0.0, 1.0, 5.0),
            out="orientation_aim.csv"):
    """
    Glints on purpose. Every sunlit satellite above the observer's horizon
    turns its array so the mirror ray hits the observer: the normal bisects the
    directions to the Sun and to the observer. The power kept at that moment is
    cos of the angle between normal and Sun. Count how many could do it while
    keeping at least a given share of their power, and how bright the flash is.
    840 m2, R = 0.05 with Fresnel's rise, extinction included.
    """
    cons, scale = setup()
    fmt = lambda x: "{:,}".format(int(x))
    rows = []
    print("Glints aimed at one observer at %.1f N, 840 m2, R = 0.05 (Fresnel).\n" % lat)
    for y, mo, d, tag in DATES:
        dec, _ = solar.sun(y, mo, d)
        s = L.sun_dir(dec)
        for m, lst, el in evening_times(lat, dec):
            if m not in minutes:
                continue
            r_o, u, e, n_ = L.observer(lat, lst)
            V = {lb: [] for lb in lobes}
            pw = []
            for c in cons:
                pos, rhat, that, hhat, alt = P.state(c, 0.0)
                rel = pos - r_o
                dist = np.linalg.norm(rel, axis=1)
                dirn = rel / dist[:, None]
                k = L.sunlit(pos, s) & (dirn @ u > 0.0)
                if not k.any():
                    continue
                nb = s - dirn[k]
                nb /= np.linalg.norm(nb, axis=1)[:, None]
                ci = nb @ s
                R = 0.05 + 0.95 * (1 - ci) ** 5
                ext = L.K_EXT * L.airmass(np.arcsin(np.clip(dirn[k] @ u, -1, 1)))
                for lb in lobes:
                    V[lb].append(P.flare_magnitude(R, AREA, dist[k], cos_i=ci, lobe_deg=lb) + ext)
                pw.append(ci)
            pw = np.concatenate(pw)
            W = {lb: np.concatenate(v) for lb, v in V.items()}
            up = pw.size * scale
            print("%s, %d min after sunset (Sun %.1f deg): %s sunlit and up" % (tag, m, el, fmt(up)))
            for p in keep:
                k = pw >= p
                row = {"date": tag, "minutes": m, "sun_el": round(el, 1), "sunlit_up": int(up),
                       "power_min": p, "count": int(k.sum() * scale)}
                for lb in lobes:
                    row["brighter_m6_lobe%g" % lb] = int((k & (W[lb] < -6)).sum() * scale)
                    row["median_V_lobe%g" % lb] = round(float(np.median(W[lb][k])), 1) if k.any() else ""
                rows.append(row)
                print("   power >= %d%%: %8s   median V %s" % (
                    100 * p, fmt(row["count"]),
                    "  ".join("%g deg %s" % (lb, row["median_V_lobe%g" % lb] if k.any() else "-")
                              for lb in lobes)), flush=True)
    with open(out, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print("\nwrote %s" % out)


if __name__ == "__main__":
    stage = sys.argv[1] if len(sys.argv) > 1 else "check"
    {"check": run_check, "power": run_power, "counts": run_counts,
     "back": run_back, "aim": run_aim}[stage]()
