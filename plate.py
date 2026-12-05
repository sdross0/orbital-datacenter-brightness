"""
Flat-plate photometry of a solar array, and the attitude laws that point it.

Used only by the array-orientation analysis (orientation.py, ORIENTATION.md).
The two reference brightness cases in lsm.py are untouched and nothing here
feeds the published tables.

The satellite is reduced to its solar array: one flat plate of area A with
unit normal n on the cell side.

    diffuse     E / E_sun = rho A |n.s| |n.o| / (pi d^2)
                only when the Sun and the observer are on the same side of
                the plate; rho is the front or the back albedo accordingly
    specular    E / E_sun = R A (n.s) / (Omega d^2) exp(-delta^2 / 2 sig^2)
                delta = angle between the mirror ray and the observer,
                Omega = Omega_sun + 2 pi sig_r^2, 2 pi sig^2 = Omega
                so a perfectly flat plate (sig_r = 0) returns the brief's
                f = R A / (Omega_sun L^2) at the centre of the beam, and a
                wavy one spreads the same power over a wider lobe

    s = unit vector to the Sun, o = unit vector from satellite to observer,
    d = range in metres, sig_r = 1-sigma width of the reflected lobe.

    V = -26.74 - 2.5 log10(E / E_sun) + k X(alt)

Not modelled: the bus, the radiators (held edge-on to the Sun, so a flat
radiator has no sunlit face; surfaces.py asks what happens when it is not
exactly so), wing-on-wing shadowing, light through the array (SpaceX's
"lampshade"), and edges. Earthshine on the back of the array is
available as a separate term (earthshine_back) so its size can be stated.
"""

import numpy as np
import lsm as L

DEG = np.pi / 180.0
V_SUN = -26.74                 # apparent V magnitude of the Sun
OMEGA_SUN = 6.80e-5            # sr, solid angle of the solar disk
EARTH_ALBEDO = 0.30


# ------------------------------------------------------------- orbit frame
def state(c, t_s):
    """
    Position and the local orbit frame of every satellite in one group.

    Returns pos (km), rhat (zenith), that (along track), hhat (orbit normal),
    alt (km). Same propagation as lsm.propagate, with the frame kept.
    """
    th = c["th0"] + c["n"][:, None] * t_s
    ct, st = np.cos(th)[..., None], np.sin(th)[..., None]
    node, m = c["node"][:, None, :], c["m"][:, None, :]
    rhat = ct * node + st * m
    that = -st * node + ct * m
    hhat = np.broadcast_to(np.cross(c["node"], c["m"])[:, None, :], rhat.shape)
    a = np.broadcast_to(c["a"][:, None], th.shape)
    return ((rhat * a[..., None]).reshape(-1, 3), rhat.reshape(-1, 3),
            that.reshape(-1, 3), hhat.reshape(-1, 3), a.reshape(-1) - L.R_E)


def _unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-300)


def sun_elevation_at(rhat, s):
    """Elevation of the Sun above the satellite's local horizontal, radians."""
    return np.arcsin(np.clip(rhat @ s, -1.0, 1.0))


def tilt_to_zenith(rhat, s, theta):
    """The Sun direction rotated toward the local zenith by theta (radians)."""
    e = sun_elevation_at(rhat, s)
    horiz = _unit(s[None, :] - np.sin(e)[:, None] * rhat)     # Sun's azimuth
    el = np.minimum(e + theta, np.pi / 2)
    return np.cos(el)[:, None] * horiz + np.sin(el)[:, None] * rhat


# ----------------------------------------------------------- attitude laws
def att_sun(rhat, that, hhat, s, alt):
    """Case 1. Array normal to the Sun everywhere. Full power."""
    return np.broadcast_to(s, rhat.shape).copy()


def att_fixed(gamma_deg, chi_deg=0.0):
    """
    Case 2. One orientation, fixed in the orbit frame for the whole orbit.

    The normal starts on the sunward orbit normal and is tilted by gamma
    toward the direction (cos chi) zenith + (sin chi) along-track.
    """
    g, x = gamma_deg * DEG, chi_deg * DEG

    def law(rhat, that, hhat, s, alt):
        hs = hhat * np.sign(hhat @ s)[:, None]
        return (np.cos(g) * hs + np.sin(g) * (np.cos(x) * rhat + np.sin(x) * that))
    return law


def limb_tilt(alt):
    """Depression of the Earth's limb below the local horizontal, radians."""
    return np.arccos(L.R_E / (L.R_E + alt))


def att_limb(apply_below_deg=None):
    """
    Case 3. Terminator tracking as SpaceX describes it for Gen2: "point the
    knife edge of the solar array at the earth limb". The plate is tilted
    toward the zenith until the whole Earth is behind it, and no further, so
    no observer on the ground can see the sunlit side.

    apply_below_deg  None: at all times. A number: only while the Sun is
                     below that elevation at the sub-satellite point;
                     elsewhere the array is normal to the Sun.
    """
    def law(rhat, that, hhat, s, alt):
        e = sun_elevation_at(rhat, s)
        theta = np.maximum(np.pi / 2 - limb_tilt(alt) - e, 0.0)
        if apply_below_deg is not None:
            theta = np.where(e < apply_below_deg * DEG, theta, 0.0)
        return tilt_to_zenith(rhat, s, theta)
    return law


class HideTable:
    """
    The smallest tilt toward the zenith that hides the sunlit side of the
    array from every point on the ground that (a) has the satellite above its
    horizon and (b) has the Sun more than `night_deg` below its own horizon.

    A function of the satellite's altitude and of the Sun's elevation at the
    satellite only, so it is tabulated once and interpolated. `margin_deg`
    is added to the tabulated tilt to cover the grid spacing.
    """

    def __init__(self, night_deg=-6.0, alts=(560.0, 600.0, 700.0, 750.0, 960.0, 1010.0),
                 margin_deg=0.5):
        self.night_deg = night_deg
        self.margin = margin_deg * DEG
        self.alts = np.asarray(alts, float)
        self.e_grid = np.arange(-40.0, 40.01, 0.5) * DEG
        self.th_grid = np.arange(0.0, 120.01, 0.25) * DEG
        self.table = np.array([self._build(a) for a in self.alts])

    def _build(self, alt):
        r = L.R_E + alt
        lam0 = np.arccos(L.R_E / r)
        lam = np.linspace(0.0, lam0, 120)[:, None]
        psi = np.linspace(0.0, np.pi, 181)[None, :]           # symmetric in psi
        g = L.R_E * np.stack([np.sin(lam) * np.cos(psi), np.sin(lam) * np.sin(psi),
                              np.cos(lam) * np.ones_like(psi)], -1).reshape(-1, 3)
        rel = g - np.array([0.0, 0.0, r])                  # satellite to ground
        ghat = g / L.R_E
        out = np.zeros(self.e_grid.size)
        ct, st = np.cos(self.th_grid), np.sin(self.th_grid)
        for i, e in enumerate(self.e_grid):
            s = np.array([np.cos(e), 0.0, np.sin(e)])
            night = ghat @ s < np.sin(self.night_deg * DEG)
            if not night.any():
                continue
            el = np.minimum(e + self.th_grid, np.pi / 2)
            n = np.stack([np.cos(el), np.zeros_like(el), np.sin(el)], -1)
            worst = (rel[night] @ n.T).max(axis=0)          # > 0: front seen
            hidden = np.nonzero(worst <= 0.0)[0]
            out[i] = self.th_grid[hidden[0]] if hidden.size else self.th_grid[-1]
        return out

    def need(self, alt, e):
        """Tilt needed, radians, for arrays of altitude (km) and Sun elevation."""
        cols = np.stack([np.interp(e, self.e_grid, row) for row in self.table])
        j = np.clip(np.searchsorted(self.alts, alt) - 1, 0, self.alts.size - 2)
        w = np.clip((alt - self.alts[j]) / (self.alts[j + 1] - self.alts[j]), 0.0, 1.0)
        i = np.arange(e.size)
        th = (1.0 - w) * cols[j, i] + w * cols[j + 1, i]
        return np.where(th > 0.0, th + self.margin, 0.0)


def att_optimized(p_min, table):
    """
    Case 4. At each point of the orbit, the orientation that sends the least
    light to the night-side ground in view while keeping at least p_min of
    full power (n.s >= p_min).

    For a flat plate the answer has a closed form. Tilting toward the zenith
    lowers the light on every ground point at once, so the best orientation
    is the smallest tilt that hides the sunlit side completely, or the
    largest tilt the power floor allows if that is smaller.
    """
    cap = np.arccos(np.clip(p_min, 0.0, 1.0))

    def law(rhat, that, hhat, s, alt):
        e = sun_elevation_at(rhat, s)
        return tilt_to_zenith(rhat, s, np.minimum(table.need(alt, e), cap))
    return law


# -------------------------------------------------------------- photometry
def plate_flux(n, s, o, d_m, area, rho_front, rho_back=0.0,
               R0=0.0, lobe_deg=1.0, fresnel=True):
    """
    Flux from the plate at the observer, as a fraction of direct sunlight.

    Returns (diffuse, specular). Both are zero for a plate whose sunlit side
    faces away from the observer.
    """
    mu_i = n @ s if s.ndim == 1 else np.einsum("ij,ij->i", n, s)
    mu_o = np.einsum("ij,ij->i", n, o)
    same = mu_i * mu_o > 0.0
    rho = np.where(mu_i > 0.0, rho_front, rho_back)
    diffuse = np.where(same, rho * area * np.abs(mu_i * mu_o) / (np.pi * d_m ** 2), 0.0)

    spec = np.zeros_like(diffuse)
    if R0 > 0.0:
        ss = np.broadcast_to(s, n.shape)
        mirror = 2.0 * mu_i[:, None] * n - ss
        delta = np.arccos(np.clip(np.einsum("ij,ij->i", mirror, o), -1.0, 1.0))
        R = R0 + (1.0 - R0) * (1.0 - np.clip(mu_i, 0.0, 1.0)) ** 5 if fresnel else R0
        omega = OMEGA_SUN + 2.0 * np.pi * (lobe_deg * DEG) ** 2
        sig2 = omega / (2.0 * np.pi)
        lit = (mu_i > 0.0) & (mu_o > 0.0)
        spec = np.where(lit, R * area * mu_i / (omega * d_m ** 2)
                        * np.exp(-delta ** 2 / (2.0 * sig2)), 0.0)
    return diffuse, spec


def flare_magnitude(R, area, range_km, cos_i=1.0, lobe_deg=0.0):
    """Peak magnitude at the centre of the reflected beam (the brief's formula)."""
    omega = OMEGA_SUN + 2.0 * np.pi * (lobe_deg * DEG) ** 2
    f = R * area * cos_i / (omega * (range_km * 1e3) ** 2)
    return V_SUN - 2.5 * np.log10(f)


def earthshine_back(pos, n, s, n_patch=(24, 48), albedo=EARTH_ALBEDO):
    """
    Sunlight reflected by the Earth onto the BACK of the plate, as a fraction
    of direct sunlight. Lambertian Earth of uniform albedo; no atmosphere, no
    twilight glow. An order-of-magnitude term, used to show that it is small.
    """
    r = np.linalg.norm(pos, axis=1)
    rhat = pos / r[:, None]
    e1 = _unit(np.cross(rhat, np.array([0.0, 0.0, 1.0]) + 1e-9))
    e2 = np.cross(rhat, e1)
    lam0 = np.arccos(L.R_E / r)
    nl, npsi = n_patch
    u = (np.arange(nl) + 0.5) / nl
    psi = (np.arange(npsi) + 0.5) / npsi * 2 * np.pi
    out = np.zeros(pos.shape[0])
    nb = -n
    for ui in u:
        lam = lam0 * ui
        dA = (L.R_E * 1e3) ** 2 * np.sin(lam) * (lam0 / nl) * (2 * np.pi / npsi)
        for p in psi:
            ghat = (np.cos(lam)[:, None] * rhat
                    + np.sin(lam)[:, None] * (np.cos(p) * e1 + np.sin(p) * e2))
            rel = (L.R_E * ghat - pos) * 1e3                  # ground -> ... m
            D = np.linalg.norm(rel, axis=1)
            w = -rel / D[:, None]                             # ground to satellite
            cs = np.clip(ghat @ s, 0.0, None)                 # Sun on the ground
            ce = np.clip(np.einsum("ij,ij->i", ghat, w), 0.0, None)
            ci = np.clip(-np.einsum("ij,ij->i", nb, w), 0.0, None)
            out += albedo / np.pi * cs * ce * ci * dA / D ** 2
    return out


# ---------------------------------------------------------------- observing
def observe_plate(c, t_s, law, r_obs, up, east, north, s, area, rho_front,
                  R0=0.0, lobe_deg=1.0, fresnel=True, k=L.K_EXT):
    """
    One altitude group seen from one observer under one attitude law.

    Returns a dict: alt, az, range_km, sunlit, power (n.s, the fraction of
    full power at that instant), f_diffuse, f_specular (fractions of direct
    sunlight, before extinction), and the extinction in magnitudes.
    """
    pos, rhat, that, hhat, alt_km = state(c, t_s)
    n = law(rhat, that, hhat, s, alt_km)
    rel = pos - r_obs
    d = np.linalg.norm(rel, axis=1)
    u = rel / d[:, None]
    el = np.arcsin(np.clip(u @ up, -1, 1))
    az = np.arctan2(u @ east, u @ north) % (2 * np.pi)
    fd, fs = plate_flux(n, s, -u, d * 1e3, area, rho_front, 0.0, R0, lobe_deg, fresnel)
    lit = L.sunlit(pos, s)
    return dict(alt=el, az=az, range_km=d, sunlit=lit,
                power=np.clip(n @ s, 0.0, 1.0), f_diffuse=fd, f_specular=fs,
                ext=k * L.airmass(el), pos=pos, n=n,
                phase=np.degrees(np.arccos(np.clip(-(u @ s), -1.0, 1.0))))


def mag(f):
    """Magnitude of a flux given as a fraction of direct sunlight."""
    with np.errstate(divide="ignore"):
        return V_SUN - 2.5 * np.log10(np.maximum(f, 1e-300))


if __name__ == "__main__":
    # The checks the brief asks for.
    print("Iridium, R A = 1.6 m2 at 780 km      %6.2f   (observed -8 to -9.5)"
          % flare_magnitude(1.0, 1.6, 780.0))
    print("AI1, 1,000 m2, R = 0.05, 600 km      %6.2f   (full Moon -12.7)"
          % flare_magnitude(0.05, 1000.0, 600.0))
    print("same, lobe 1 deg                     %6.2f"
          % flare_magnitude(0.05, 1000.0, 600.0, lobe_deg=1.0))
    print("same, lobe 5 deg                     %6.2f"
          % flare_magnitude(0.05, 1000.0, 600.0, lobe_deg=5.0))
    t = HideTable(-6.0)
    print("\nTilt needed to hide the sunlit side from ground with the Sun 6 deg down")
    print("%8s" % "Sun el" + "".join("%10.0f km" % a for a in t.alts))
    for e in (10, 5, 0, -5, -10, -15, -20):
        row = [np.degrees(t.need(np.array([a]), np.array([e * DEG]))[0]) for a in t.alts]
        print("%8d" % e + "".join("%13.1f" % x for x in row))
