"""
How far the Mallama et al. (2023) Gen2 Mini photometry can test a flat-plate
model. Read ORIENTATION.md section 3 before quoting anything printed here.

What the paper gives (arXiv:2306.06657):
    on station, "brightness mitigation mode", 480 km
        1000-km magnitude 7.87 +/- 0.09 (sd 0.79), and a quadratic phase
        function fitted to about 65 points between phase 25 and 126 deg,
        all but 7 of them beyond 55 deg (their Figure 5)
    "early mission phases including orbit raising", 320 to 480 km
        1000-km magnitude 5.08 +/- 0.08 (sd 1.70). No phase function, and
        the attitude in those phases is not described.
    areas: antenna panel (chassis) 11.07 m2, two solar arrays 104.96 m2

What SpaceX says the attitude is (Brightness Mitigation Best Practices, 2022):
    the flat nadir face carries a mirror film whose specular peak "never
    intersects Earth"; near the terminator the arrays "point the knife edge
    of the solar array at the earth limb"; in orbit raise the satellites
    "aren't able to perform solar array off-pointing".

So in the mitigated mode the arrays are hidden from the ground by design and
a plate model of the arrays predicts no direct light from them at all. What
is left to compare is the chassis, with free optical constants. Two tests:

    A  mitigated: arrays at limb knife-edge (contribute nothing), chassis
       nadir plate with a diffuse albedo and a forward-scattering lobe,
       constants fitted to the phase function.
    B  early mission: the attitude is unknown, so three plausible ones are
       tried with the array constants held at the values used for AI1.

    python3 validate_plate.py
"""

import numpy as np
import lsm as L
import plate as P

DEG = np.pi / 180.0
A_CHASSIS, A_ARRAY = 11.07, 104.96
MIT_MEAN, MIT_SD = 7.87, 0.79
EARLY_MEAN, EARLY_SD = 5.08, 1.70
PHI_LO, PHI_HI = 25.0, 126.0          # range of their Figure 5


def geometry(alt_km, n=400_000, lat=40.0, min_el=20.0, seed=3):
    """
    Random sunlit satellites at one altitude over a mid-latitude observer
    in twilight and night, as a visual observer would catch them.
    """
    rng = np.random.default_rng(seed)
    sun_el = rng.uniform(-30.0, -6.0, n)
    r_obs, up, east, north = L.observer(lat, 12.0)          # any longitude
    # Sun direction for each sample: at elevation sun_el, random azimuth
    az_s = rng.uniform(0, 2 * np.pi, n)
    s = (np.cos(sun_el * DEG)[:, None] * (np.sin(az_s)[:, None] * east
                                          + np.cos(az_s)[:, None] * north)
         + np.sin(sun_el * DEG)[:, None] * up)
    # satellite: uniform over the shell cap above min_el
    r = L.R_E + alt_km
    lam_max = np.arccos(L.R_E / r * np.cos(min_el * DEG)) - min_el * DEG
    lam = np.arccos(1 - rng.random(n) * (1 - np.cos(lam_max)))
    psi = rng.uniform(0, 2 * np.pi, n)
    rhat = (np.cos(lam)[:, None] * up
            + np.sin(lam)[:, None] * (np.sin(psi)[:, None] * east
                                      + np.cos(psi)[:, None] * north))
    pos = r * rhat
    along = np.einsum("ij,ij->i", pos, s)
    perp = np.linalg.norm(pos - along[:, None] * s, axis=1)
    lit = (along > 0) | (perp > L.R_E)
    rel = pos - r_obs
    d = np.linalg.norm(rel, axis=1)
    o = -rel / d[:, None]
    phase = np.degrees(np.arccos(np.clip(np.einsum("ij,ij->i", o, s), -1, 1)))
    return dict(rhat=rhat[lit], s=s[lit], o=o[lit], d=d[lit], phase=phase[lit],
                alt=np.full(lit.sum(), alt_km))


def v1000(f, d_km):
    """Magnitude adjusted to 1,000 km, as Mallama does."""
    return P.mag(f) - 5.0 * np.log10(d_km / 1000.0)


def flux_plate(g, n, area, rho, R0=0.0, lobe=1.0, fresnel=False):
    """Diffuse + specular flux for per-sample Sun directions."""
    fd, fs = P.plate_flux(n, g["s"], g["o"], g["d"] * 1e3, area, rho, 0.0,
                          R0, lobe, fresnel)
    return fd + fs


def binned(phase, m, edges):
    """Mean magnitude (of the mean flux) per phase bin."""
    out = np.full(len(edges) - 1, np.nan)
    for i in range(len(edges) - 1):
        k = (phase >= edges[i]) & (phase < edges[i + 1]) & np.isfinite(m)
        if k.sum() > 50:
            out[i] = np.mean(m[k])
    return out


def mallama(phi):
    return L.mini_v1000(phi)


def test_mitigated():
    g = geometry(480.0)
    n_ch = -g["rhat"]                                     # nadir face
    edges = np.arange(25.0, 130.1, 7.5)
    mid = 0.5 * (edges[:-1] + edges[1:])
    target = mallama(mid)

    # arrays at limb knife-edge: check that they send nothing down
    theta = np.maximum(np.pi / 2 - P.limb_tilt(g["alt"])
                       - np.arcsin(np.einsum("ij,ij->i", g["rhat"], g["s"])), 0.0)
    e = np.arcsin(np.clip(np.einsum("ij,ij->i", g["rhat"], g["s"]), -1, 1))
    horiz = P._unit(g["s"] - np.sin(e)[:, None] * g["rhat"])
    el = np.minimum(e + theta, np.pi / 2)
    n_arr = np.cos(el)[:, None] * horiz + np.sin(el)[:, None] * g["rhat"]
    f_arr = flux_plate(g, n_arr, A_ARRAY, 0.05)
    print("A. Mitigated mode, 480 km")
    print("   arrays at limb knife-edge: sunlit side visible in %.2f%% of %d "
          "geometries (expected 0)" % (100 * (f_arr > 0).mean(), f_arr.size))

    best = None
    for rho in (0.005, 0.01, 0.02, 0.03, 0.05, 0.08):
        for R0 in (0.0, 0.3, 0.6, 0.9):
            for lobe in (5.0, 10.0, 20.0, 30.0):
                if R0 == 0.0 and lobe != 5.0:
                    continue
                f = flux_plate(g, n_ch, A_CHASSIS, rho, R0, lobe)
                m = v1000(f, g["d"])
                b = binned(g["phase"], m, edges)
                ok = np.isfinite(b) & (mid >= 55.0)
                if ok.sum() < 5:
                    continue
                rms = np.sqrt(np.mean((b[ok] - target[ok]) ** 2))
                if best is None or rms < best[0]:
                    best = (rms, rho, R0, lobe, b, m)
    rms, rho, R0, lobe, b, m = best
    print("   chassis fit over phase 55-126 deg: diffuse albedo %.3f, "
          "specular %.1f, lobe %.0f deg" % (rho, R0, lobe))
    print("   rms against the Mallama quadratic, 55-126 deg: %.2f mag "
          "(their scatter about it is about 0.6)" % rms)
    print("   %8s %10s %10s %8s" % ("phase", "Mallama", "plate", "diff"))
    for x, t, y in zip(mid, target, b):
        print("   %8.1f %10.2f %10s %8s"
              % (x, t, "%.2f" % y if np.isfinite(y) else "-",
                 "%+.2f" % (y - t) if np.isfinite(y) else "-"))
    k = np.isfinite(m) & (g["phase"] >= PHI_LO) & (g["phase"] <= PHI_HI)
    print("   mean 1000-km magnitude over 25-126 deg: plate %.2f, Mallama %.2f"
          % (np.mean(m[k]), MIT_MEAN))
    return rho, R0, lobe


def test_early(rho_front=0.05):
    print("\nB. Early mission phases, 350 km (attitude not published)")
    g = geometry(350.0)
    e = np.arcsin(np.clip(np.einsum("ij,ij->i", g["rhat"], g["s"]), -1, 1))
    horiz = P._unit(g["s"] - np.sin(e)[:, None] * g["rhat"])
    cases = (
        ("arrays normal to the Sun", g["s"], rho_front),
        ("arrays flat, cells to nadir", -g["rhat"], rho_front),
        ("arrays vertical, facing the Sun's azimuth", horiz, rho_front),
    )
    print("   array diffuse albedo %.2f, as used for AI1; chassis omitted" % rho_front)
    print("   %-44s %8s %6s %10s" % ("attitude", "mean", "sd", "seen from"))
    for name, n, rho in cases:
        f = flux_plate(g, n, A_ARRAY, rho)
        m = v1000(f, g["d"])
        k = f > 0
        print("   %-44s %8.2f %6.2f %9.0f%%"
              % (name, np.mean(m[k]), np.std(m[k]), 100 * k.mean()))
    print("   %-44s %8.2f %6.2f" % ("Mallama et al., early mission", EARLY_MEAN, EARLY_SD))
    # albedo each attitude would need to match the mean
    print("   albedo that would match 5.08 in each attitude:")
    for name, n, rho in cases:
        f = flux_plate(g, n, A_ARRAY, 1.0)
        m = v1000(f, g["d"])
        k = f > 0
        print("   %-44s %8.3f" % (name, 10 ** (0.4 * (np.mean(m[k]) - EARLY_MEAN))))


if __name__ == "__main__":
    test_mitigated()
    test_early()
