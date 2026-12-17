"""
Lambertian sphere photometry and the SXODC orbit distribution, following
Boley, Lawler & Rein (2026), "Rings in the Sky", arXiv:2608.02757.

Their model, their parameters. The point of this module is to reproduce the
published reference rather than to invent a better one:

    V = -26.77 - 2.5 log10[ (2 zeta / 3 pi^2) ((pi - phi) cos phi + sin phi) ]
        + 5 log10 R + k chi(Z)                                        (their eq 2)

    zeta = albedo x cross-section = 0.2 x 800 m^2 = 160 m^2
    k    = 0.15 mag / airmass, Kasten & Young (1989) airmass
    R    = slant range, metres (same length unit as zeta)

Provenance of each number:
    800 m^2 area   SpaceX supplement to the FCC, 29 May 2026 (via the paper)
    0.2 albedo     the authors' assumption, not a filed value
    500/1000/2000  Schedule S, SAT-LOA-20260108-00016, planes 1-3
    97.4/99.5/104.9 Schedule S inclinations; equal to sun-synchronous to 0.02 deg
    +/-30 deg RAAN Schedule S nodal tolerance (the paper's "relaxed" case uses 10)
    1,000,000      SpaceX filing headline

build_sso is the sun-synchronous half of the filing, the configuration every
published table uses. build_i30 is the other half, the shells near 30 degrees
inclination (December 2026), and build_full is both.
"""

import os

import numpy as np

DEG = np.pi / 180.0
R_E = 6378.137                      # km, equatorial, as the paper uses
MU = 398600.4418
J2 = 1.08263e-3
OBLIQ = 23.4392811

ZETA = 0.2 * 800.0                  # m^2, albedo x cross-section
K_EXT = 0.15                        # mag per airmass
V_SUN = -26.77                      # the paper's solar constant term

# Schedule S planes 1-3: altitude km, inclination deg
SHELLS = ((500.0, 97.4), (1000.0, 99.5), (2000.0, 104.9))


# --------------------------------------------------------------- geometry
def sso_inclination(alt_km):
    """Inclination whose J2 nodal precession equals one revolution per year."""
    a = R_E + alt_km
    n = np.sqrt(MU / a ** 3)
    w_p = 2 * np.pi / (365.2422 * 86400.0)
    return np.degrees(np.arccos(-2 * w_p * a ** 2 / (3 * J2 * n * R_E ** 2)))


def sun_dir(dec_deg=0.0):
    """Unit vector to the Sun. Sub-solar longitude is fixed at 0 by choice."""
    d = dec_deg * DEG
    return np.array([np.cos(d), 0.0, np.sin(d)])


def observer(lat_deg, lst_hr):
    """Observer position and local ENU basis, for local solar time lst_hr."""
    lon = (lst_hr - 12.0) * 15.0 * DEG
    lat = lat_deg * DEG
    up = np.array([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)])
    east = np.cross([0.0, 0.0, 1.0], up)
    east /= np.linalg.norm(east)
    north = np.cross(up, east)
    return R_E * up, up, east, north


def sun_elevation(lat_deg, lst_hr, dec_deg=0.0):
    _, up, _, _ = observer(lat_deg, lst_hr)
    return np.degrees(np.arcsin(np.dot(sun_dir(dec_deg), up)))


def airmass(alt_rad):
    """Kasten & Young 1989, as used in the paper."""
    z = np.clip(90.0 - alt_rad / DEG, 0.0, 91.5)
    return 1.0 / (np.cos(z * DEG) + 0.50572 * (96.07995 - z) ** -1.6364)


# ---------------------------------------------------------- constellation
def build(n_sats, relax_deg=10.0, x_ring=True, shells=SHELLS, seed=5):
    """
    Dawn-dusk sun-synchronous X-ring across the three filed shells.

    x_ring    both the 06:00 and 18:00 node families, which tilt 8-15 deg in
              opposite senses from the terminator plane and cross near the
              poles. This is the "X" in the paper's figure 1.
    relax_deg uniform +/- jitter on the node, the paper's "relaxed" case.
              relax_deg = 0 reproduces their "tight" case.
    """
    rng = np.random.default_rng(seed)
    ltans = (18.0, 6.0) if x_ring else (18.0,)
    fams = [(alt, lt) for alt, _ in shells for lt in ltans]
    n_fam = len(fams)

    n_planes_tot = int(np.clip(round(np.sqrt(n_sats) * 1.2), n_fam, 1200))
    n_planes_tot = max(n_planes_tot, n_fam)
    per_fam = int(np.ceil(n_planes_tot / n_fam))
    per_plane = int(np.ceil(n_sats / (per_fam * n_fam)))

    node, m_vec, a_all = [], [], []
    for alt, lt in fams:
        inc = sso_inclination(alt) * DEG
        raan0 = (lt - 12.0) * 15.0
        raan = (raan0 + rng.uniform(-relax_deg, relax_deg, per_fam)) * DEG
        nd = np.stack([np.cos(raan), np.sin(raan), np.zeros(per_fam)], axis=1)
        zc = np.array([0.0, 0.0, 1.0])
        h = np.cos(inc) * zc[None, :] + np.sin(inc) * np.cross(zc[None, :], nd)
        node.append(nd)
        m_vec.append(np.cross(h, nd))
        a_all.append(np.full(per_fam, R_E + alt))

    node = np.vstack(node)
    m_vec = np.vstack(m_vec)
    a = np.concatenate(a_all)
    n_planes = node.shape[0]

    th0 = (np.linspace(0, 2 * np.pi, per_plane, endpoint=False)[None, :]
           + rng.random((n_planes, 1)) * 2 * np.pi
           + rng.normal(0, 0.3 * 2 * np.pi / per_plane, (n_planes, per_plane)))
    return dict(node=node, m=m_vec, a=a, th0=th0,
                n=np.sqrt(MU / a ** 3), total=n_planes * per_plane)


def propagate(c, t_s):
    th = c["th0"] + c["n"][:, None] * t_s
    p = (np.cos(th)[..., None] * c["node"][:, None, :]
         + np.sin(th)[..., None] * c["m"][:, None, :]) * c["a"][:, None, None]
    return p.reshape(-1, 3)


# ---------------------------------------------------------------- lighting
def sunlit(pos, s):
    """Cylindrical umbra. Solar declination enters through s."""
    along = pos @ s
    perp = np.linalg.norm(pos - along[:, None] * s[None, :], axis=1)
    return (along > 0) | (perp > R_E)


def observe(pos, r_obs, up, east, north, s, zeta=ZETA, k=K_EXT):
    """Return alt, az, range, V magnitude, sunlit mask. Boley et al. eq 2."""
    rel = pos - r_obs
    d = np.linalg.norm(rel, axis=1)
    u = rel / d[:, None]
    alt = np.arcsin(np.clip(u @ up, -1, 1))
    az = np.arctan2(u @ east, u @ north) % (2 * np.pi)

    # phase angle: Sun-satellite-observer
    cos_phi = np.clip(-(u @ s), -1.0, 1.0)
    phi = np.arccos(cos_phi)
    g = (np.pi - phi) * np.cos(phi) + np.sin(phi)          # Lambertian sphere
    inner = (2.0 * zeta / (3.0 * np.pi ** 2)) * g

    R_m = d * 1e3
    with np.errstate(divide="ignore", invalid="ignore"):
        V = (V_SUN - 2.5 * np.log10(np.maximum(inner, 1e-300))
             + 5.0 * np.log10(R_m) + k * airmass(alt))
    return alt, az, d, V, sunlit(pos, s)


# =====================================================================
# The filed configuration, from Table 1 of the SpaceX letter to the FCC
# dated 29 May 2026 (ICFS File No. SAT-LOA-20260108-00016).
#
#  Group  Altitude    Incl   Shells  Planes/shell  Sats/plane   Max sats
#    1     550-568   26-32     10        30           333         99,900
#    2     565-585    97.7     10         2         4,999         99,980
#    3     686-718      30     25        30           333        249,750
#    4     707-744    97.2     22         2         5,565        244,860
#    5     946-978      30     25        30           333        249,750
#    6    967-1002    99.4     22         2         5,770        253,880
#  TOTAL                                                       1,000,000
#
# The rows sum to 1,198,120 but the column is "Maximum Satellites per
# Group" and the TOTAL is capped at 1,000,000. Groups 2, 4 and 6 are the
# sun-synchronous ones and are 49.97% of the row sum, so the terminator
# population at the cap is 499,716. Only these three make the ring.
#
# Two planes per shell is the X-ring: the filed structure puts both node
# families at the SAME altitude, so they cross rather than nest.
# =====================================================================

SSO_GROUPS = (
    # (alt_lo, alt_hi, incl_deg, n_shells, planes_per_shell, sats_per_plane)
    (565.0,  585.0, 97.7, 10, 2, 4999),
    (707.0,  744.0, 97.2, 22, 2, 5565),
    (967.0, 1002.0, 99.4, 22, 2, 5770),
)
SSO_FILED_TOTAL = sum(s * p * n for _, _, _, s, p, n in SSO_GROUPS)   # 598,720


def build_sso(n_total, relax_deg=10.0, seed=5):
    """
    The sun-synchronous half, as filed, scaled to n_total satellites.

    Returns a list of constellation dicts (one per altitude group) because
    the groups have different satellites-per-plane and cannot share one
    th0 array. propagate() works on each element unchanged.
    """
    rng = np.random.default_rng(seed)
    scale = n_total / SSO_FILED_TOTAL
    out = []
    for lo, hi, inc_filed, n_shells, per_shell, per_plane in SSO_GROUPS:
        per = max(int(round(per_plane * scale)), 1)
        alts = np.linspace(lo, hi, n_shells)
        node, m_vec, a_all = [], [], []
        for alt in alts:
            inc = sso_inclination(alt) * DEG
            for j in range(per_shell):                 # j = 0 -> 18:00, j = 1 -> 06:00
                raan0 = 90.0 if j == 0 else -90.0
                raan = (raan0 + rng.uniform(-relax_deg, relax_deg)) * DEG
                nd = np.array([np.cos(raan), np.sin(raan), 0.0])
                zc = np.array([0.0, 0.0, 1.0])
                h = np.cos(inc) * zc + np.sin(inc) * np.cross(zc, nd)
                node.append(nd)
                m_vec.append(np.cross(h, nd))
                a_all.append(R_E + alt)
        node = np.asarray(node)
        m_vec = np.asarray(m_vec)
        a = np.asarray(a_all)
        n_planes = node.shape[0]
        th0 = (np.linspace(0, 2 * np.pi, per, endpoint=False)[None, :]
               + rng.random((n_planes, 1)) * 2 * np.pi
               + rng.normal(0, 0.3 * 2 * np.pi / per, (n_planes, per)))
        out.append(dict(node=node, m=m_vec, a=a, th0=th0,
                        n=np.sqrt(MU / a ** 3), total=n_planes * per))
    return out


def total_of(cons):
    return sum(c["total"] for c in cons)


# =====================================================================
# The other half: groups 1, 3 and 5 of the same Table 1, near 30 degrees.
#
#  Group  Altitude    Incl   Shells  Planes/shell  Sats/plane   Max sats
#    1     550-568   26-32     10        30           333         99,900
#    3     686-718      30     25        30           333        249,750
#    5     946-978      30     25        30           333        249,750
#
# 599,400 at the filed maximums, 500,284 at the 1,000,000 cap if every group
# is filled in proportion. They are not sun-synchronous: their nodes drift
# through all local times in weeks, so they make no ring, and the planes of a
# shell are taken evenly spaced in node (Walker-like) with each shell's
# starting node random, since shells at different altitudes drift at
# different rates. Group 1's inclinations run 26 to 32 degrees across its ten
# shells, lowest shell least inclined; the filing gives the range only.
# Positions within a plane are spaced and jittered as in build_sso.
# Added December 2026 (Revision 8 in ASSUMPTIONS.md).
# =====================================================================

I30_GROUPS = (
    # (alt_lo, alt_hi, incl_lo, incl_hi, n_shells, planes_per_shell, sats_per_plane)
    (550.0, 568.0, 26.0, 32.0, 10, 30, 333),
    (686.0, 718.0, 30.0, 30.0, 25, 30, 333),
    (946.0, 978.0, 30.0, 30.0, 25, 30, 333),
)
I30_FILED_TOTAL = sum(s * p * n for *_, s, p, n in I30_GROUPS)        # 599,400


def build_i30(n_total, seed=5):
    """The ~30 degree groups as filed, scaled to n_total satellites. Same
    format as build_sso: a list of constellation dicts, one per group."""
    rng = np.random.default_rng(seed)
    scale = n_total / I30_FILED_TOTAL
    zc = np.array([0.0, 0.0, 1.0])
    out = []
    for lo, hi, ilo, ihi, n_shells, per_shell, per_plane in I30_GROUPS:
        per = max(int(round(per_plane * scale)), 1)
        node, m_vec, a_all = [], [], []
        for alt, inc_deg in zip(np.linspace(lo, hi, n_shells),
                                np.linspace(ilo, ihi, n_shells)):
            inc = inc_deg * DEG
            start = rng.uniform(0.0, 2 * np.pi)
            for j in range(per_shell):
                raan = start + 2 * np.pi * j / per_shell
                nd = np.array([np.cos(raan), np.sin(raan), 0.0])
                h = np.cos(inc) * zc + np.sin(inc) * np.cross(zc, nd)
                node.append(nd)
                m_vec.append(np.cross(h, nd))
                a_all.append(R_E + alt)
        node = np.asarray(node)
        m_vec = np.asarray(m_vec)
        a = np.asarray(a_all)
        n_planes = node.shape[0]
        th0 = (np.linspace(0, 2 * np.pi, per, endpoint=False)[None, :]
               + rng.random((n_planes, 1)) * 2 * np.pi
               + rng.normal(0, 0.3 * 2 * np.pi / per, (n_planes, per)))
        out.append(dict(node=node, m=m_vec, a=a, th0=th0,
                        n=np.sqrt(MU / a ** 3), total=n_planes * per))
    return out


# =====================================================================
# Today's Starlink, for comparison (December 2026, Revision 13 in ASSUMPTIONS.md).
#
# starlink_shells.csv, written by starlink_today.py from the CelesTrak element
# set for the Starlink group (11,154 satellites, epochs mostly 12 December
# 2026): one row per shell, an inclination group and a 10 km altitude band.
# "even" shells drift through all local times, so their planes are spread
# evenly in node with a random start, about 20 satellites to a plane, as in
# build_i30. "ltan" shells are the near-sun-synchronous 97 degree satellites:
# one plane at the local time of the ascending node taken from the elements.
# =====================================================================

STARLINK_CSV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "starlink_shells.csv")


def starlink_rows(path=STARLINK_CSV):
    import csv
    with open(path) as f:
        return list(csv.DictReader(line for line in f if not line.startswith("#")))


STARLINK_TOTAL = sum(int(r["n"]) for r in starlink_rows())        # 11,154


def build_starlink(seed=5, path=STARLINK_CSV):
    """Today's Starlink as a list of constellation dicts, one per shell, in the
    format of build_sso; count with scale STARLINK_TOTAL / total_of(...)."""
    rng = np.random.default_rng(seed)
    zc = np.array([0.0, 0.0, 1.0])
    out = []
    for r in starlink_rows(path):
        n_sat, alt, inc = int(r["n"]), float(r["alt"]), float(r["inc"]) * DEG
        if r["node"] == "ltan":
            raans = [(float(r["ltan"]) - 12.0) * 15.0 * DEG]
            per = n_sat
        else:
            n_pl = max(int(round(n_sat / 20.0)), 1)
            per = max(int(round(n_sat / n_pl)), 1)
            start = rng.uniform(0.0, 2 * np.pi)
            raans = [start + 2 * np.pi * j / n_pl for j in range(n_pl)]
        node, m_vec = [], []
        for raan in raans:
            nd = np.array([np.cos(raan), np.sin(raan), 0.0])
            h = np.cos(inc) * zc + np.sin(inc) * np.cross(zc, nd)
            node.append(nd)
            m_vec.append(np.cross(h, nd))
        node = np.asarray(node)
        m_vec = np.asarray(m_vec)
        a = np.full(len(raans), R_E + alt)
        n_planes = node.shape[0]
        th0 = (np.linspace(0, 2 * np.pi, per, endpoint=False)[None, :]
               + rng.random((n_planes, 1)) * 2 * np.pi
               + rng.normal(0, 0.3 * 2 * np.pi / per, (n_planes, per)))
        out.append(dict(node=node, m=m_vec, a=a, th0=th0,
                        n=np.sqrt(MU / a ** 3), total=n_planes * per))
    return out


# =====================================================================
# China's CTC-1 and CTC-2 (December 2026, Revision 15 in ASSUMPTIONS.md).
#
# ctc_planes.csv, written by ctc_filings.py from the two ITU filings: every plane
# with its satellites, altitude, inclination, node longitude, sun-synchronous flag
# and local time, and each satellite's phase in its plane. The two filings are one
# design, orbit for orbit and phase for phase; flown literally the satellites of
# the second would sit on those of the first, so CTC-2's are placed half a spacing
# further along each plane. The filings start every plane at phase 0, a nominal
# value: taken literally it lines up satellites of neighboring planes (for one,
# every fourth of a 120-satellite plane with those of the 30-satellite planes
# stacked beside it), so each plane keeps its filed spacing but starts at a random
# phase (December 17, 2026), the same for a plane of CTC-1 and its CTC-2 twin. Planes that are not sun-synchronous drift through all
# local times, so each shell (altitude and inclination) keeps its filed node
# spacing but gets a random start. Sun-synchronous planes keep their filed local
# time, read as the local time of the descending node (lt_type "D"). The two
# Molniya planes per filing (600 x 39,700 km, 4 satellites) are left out: the
# propagation here is for circular orbits. The others are within 10 km of
# circular and are taken at their mean altitude.
# =====================================================================

CTC_CSV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ctc_planes.csv")


def ctc_rows(path=CTC_CSV):
    import csv
    with open(path) as f:
        return list(csv.DictReader(line for line in f if not line.startswith("#")))


def _ctc_phases(r):
    n = int(r["n"])
    if r["phases"].startswith("step:"):
        return np.arange(n) * float(r["phases"][5:])
    return np.array([float(x) for x in r["phases"].split(";")])


def build_ctc(seed=5, path=CTC_CSV):
    """Both CTC filings as a list of constellation dicts, one per shell and
    satellites per plane, in the format of build_sso. The total is the satellites
    modeled; count with scale 1."""
    rng = np.random.default_rng(seed)
    rng_ph = np.random.default_rng(seed + 1)          # starting phases, one per CTC-1 plane
    zc = np.array([0.0, 0.0, 1.0])
    start, groups, phase0 = {}, {}, {}
    for r in ctc_rows(path):
        peri, apo = float(r["perigee_km"]), float(r["apogee_km"])
        if apo - peri > 100.0:
            continue                                  # Molniya
        alt, inc, n = (peri + apo) / 2.0, float(r["inc"]), int(r["n"])
        if r["sso"] == "True":
            lt = r["lt"].zfill(6)
            t = int(lt[:2]) + int(lt[2:4]) / 60.0 + int(lt[4:]) / 3600.0
            ltan = t + 12.0 if r["lt_type"] == "D" else t
            raan = (ltan - 12.0) * 15.0 * DEG
        else:
            key = (alt, inc)
            if key not in start:
                start[key] = rng.uniform(0.0, 2 * np.pi)
            raan = start[key] + float(r["node_long"]) * DEG
        th = _ctc_phases(r) * DEG
        pid = int(r["plane"])
        if pid not in phase0:
            phase0[pid] = rng_ph.uniform(0.0, 2 * np.pi)
        th = th + phase0[pid]
        if r["filing"] == "CTC-2":
            th = th + np.pi / n                       # half a spacing along the plane
        g = groups.setdefault((alt, inc, n), dict(node=[], m=[], th0=[]))
        nd = np.array([np.cos(raan), np.sin(raan), 0.0])
        h = np.cos(inc * DEG) * zc + np.sin(inc * DEG) * np.cross(zc, nd)
        g["node"].append(nd)
        g["m"].append(np.cross(h, nd))
        g["th0"].append(th)
    out = []
    for (alt, inc, n), g in groups.items():
        node = np.asarray(g["node"])
        a = np.full(node.shape[0], R_E + alt)
        out.append(dict(node=node, m=np.asarray(g["m"]), a=a, th0=np.asarray(g["th0"]),
                        n=np.sqrt(MU / a ** 3), total=node.shape[0] * n))
    return out


CTC_TOTAL = sum(int(r["n"]) for r in ctc_rows()
                if float(r["apogee_km"]) - float(r["perigee_km"]) <= 100.0)


def build_full(relax_deg=10.0, seed=5):
    """All 1,000,000: the sun-synchronous half (build_sso) and the ~30 degree
    half (build_i30), each with its own scale so that each stands for exactly
    500,000. Returns [(groups, scale), (groups, scale)]; count each and add."""
    sso = build_sso(500_000, relax_deg=relax_deg, seed=seed)
    i30 = build_i30(500_000, seed=seed)
    return [(sso, 500_000 / total_of(sso)), (i30, 500_000 / total_of(i30))]


# =====================================================================
# Second brightness model: measured Starlink Gen2 Mini, scaled to AI1.
#
# Mallama, Cole, Harrington, Hornig, Respler, Worley & Lee (2023),
# "Starlink Generation 2 Mini Satellites: Photometric Characterization",
# arXiv:2306.06657.
#
#   Phase function, brightness-mitigation mode, normalised to 1,000 km
#   (their Figure 5, least-squares quadratic):
#       V_1000 = 2.630 + 0.1065 phi - 0.0005167 phi^2      (phi in degrees)
#   Mean over all their observations: 7.87 +/- 0.09
#   Unmitigated mean:                 5.08 +/- 0.08
#   Total area: 116.03 m2  (104.96 solar arrays + 11.07 antenna panel)
#
# AI1 total area 1,000 m2: an 840 m2 array (210 kW at 250 W/m2) plus a 160 m2
# radiator, the figures on SpaceX's Starmind page since the August 2026
# revision of the design. So 8.62x the Mini's area, i.e. 2.34 mag brighter.
# Until Revision 7 (December 2026) this used the June 2026 design: 710 m2
# (600 + 110), 6.12x, 1.97 mag. See ASSUMPTIONS.md, Revision 7.
#
# IMPORTANT CAVEAT, stated by Mallama in section 1: the Gen2 Mini mitigation
# is TWO things, an improved reflective layer AND "they adjust the attitude
# of the solar arrays to minimize brightness when near the Earth's
# terminator." AI1 cannot do the second. Its arrays are power-constrained
# face-on and it lives on the terminator permanently. So an unknown part of
# the 2.79 mag of Mini mitigation does not transfer, and this model is a
# FLOOR, not a prediction.
#
# Also not modelled: specular glints off 840 m2 of flat array. Those only
# push upward.
# =====================================================================

MINI_PHASE = (2.630, 0.1065, -0.0005167)     # Mallama 2023 Fig 5, mitigated
MINI_MEAN_MIT = 7.87                          # their Table 2
MINI_MEAN_UNMIT = 5.08
MINI_AREA = 116.03
AI1_AREA = 1000.0
AI1_DELTA_MAG = 2.5 * np.log10(AI1_AREA / MINI_AREA)     # 2.34


# The measured model behind the mitigated case (December 2026: a choice of two).
#
#   mini23  the Gen2 Mini above, Mallama et al. 2023. The default, and the model of every
#           number published before December 12, 2026.
#   v3      Starlink V3, Mallama, Cole, McNaught & Harrington (2026), "The Brightness of
#           Starlink Version 3 Satellites", arXiv:2612.15623. Phase function in mitigation
#           mode at 1,000 km, their Figure 5: 5.68 + 0.0336 phi - 2.41e-4 phi^2. 118
#           magnitudes of the first Starship batch (30.5 deg, 345 km), phase angles 11 to 138
#           deg. Area 274.22 m2 (their Figure 4: two 20.2 x 6.36 m arrays and a 6.4 x 2.7 m
#           bus), so AI1 is 3.65x a V3, 1.40 mag.
#
# lo, hi: the phase angles the observations cover. Outside them the quadratic is
# extrapolated. For the Gen2 Mini they are read from the 2023 paper's Figure 5 (points and
# fitted curve from about 25 to 127 deg); for V3, computed from the paper's appendix.
#
# The two means at 1,000 km scaled to 1,000 m2 agree: Gen2 Mini 7.35 (the authors' 2026
# figure, not the 7.87 of the 2023 paper) - 2.34 = 5.01; V3 6.42 - 1.40 = 5.02. The phase
# functions do not, and that is what moves the counts.
EMPIRICAL = {
    "mini23": {"phase": MINI_PHASE, "area": MINI_AREA, "lo": 25.0, "hi": 127.0},
    "v3": {"phase": (5.68, 0.0336, -2.41e-4), "area": 274.22, "lo": 11.0, "hi": 138.0},
}
for _e in EMPIRICAL.values():
    _e["dmag"] = 2.5 * np.log10(AI1_AREA / _e["area"])
# Today's Starlink (build_starlink): the Gen2 Mini phase function at the Mini's
# own size, unscaled, for every satellite. The Mini is the most numerous type in
# orbit; the older V1.5 and the new V3 differ (Revision 13).
EMPIRICAL["sl"] = dict(EMPIRICAL["mini23"], dmag=0.0)
# China's CTC filings (build_ctc), drawn as the Chinese satellites measured so far, at
# their own size (no scaling). Shape: the phase function measured on Qianfan, a straight
# line of 0.01047 mag per degree (Mallama et al. 2024, arXiv:2409.20432, their equation
# 2, about 65 magnitudes at phase angles 40 to 140 deg). Level: the mean at 1,000 km,
# taken at a phase angle of 90 deg, from Mallama & Cole 2025 (arXiv:2507.00107,
# Table 1): Qianfan 5.24 (1,161 magnitudes), Guowang 4.21 (455). Both were measured
# while the satellites were raising their orbits.
CTC_SLOPE = 0.01047
EMPIRICAL["ctcq"] = dict(phase=(5.24 - 90 * CTC_SLOPE, CTC_SLOPE, 0.0), area=None,
                         lo=40.0, hi=140.0, dmag=0.0)
EMPIRICAL["ctcg"] = dict(EMPIRICAL["ctcq"], phase=(4.21 - 90 * CTC_SLOPE, CTC_SLOPE, 0.0))


def mini_v1000(phi_deg, emp="mini23"):
    """Measured Starlink magnitude at 1,000 km, mitigation mode (Gen2 Mini by default)."""
    c0, c1, c2 = EMPIRICAL[emp]["phase"]
    return c0 + c1 * phi_deg + c2 * phi_deg ** 2


def observe_empirical(pos, r_obs, up, east, north, s, mode="mitigated", k=K_EXT, emp="mini23"):
    """
    AI1 brightness anchored to measured Starlink photometry, scaled by area.

    mode "mitigated"   phase function, SpaceX's best demonstrated result
    mode "unmitigated" flat 5.08, what the same hardware does without it
    emp  "mini23"      Gen2 Mini, Mallama et al. 2023 (default)
         "v3"          Starlink V3, Mallama et al. 2026
    """
    rel = pos - r_obs
    d = np.linalg.norm(rel, axis=1)
    u = rel / d[:, None]
    alt = np.arcsin(np.clip(u @ up, -1, 1))
    az = np.arctan2(u @ east, u @ north) % (2 * np.pi)

    phi = np.degrees(np.arccos(np.clip(-(u @ s), -1.0, 1.0)))
    m1000 = mini_v1000(phi, emp) if mode == "mitigated" else np.full_like(phi, MINI_MEAN_UNMIT)
    dmag = EMPIRICAL[emp]["dmag"] if mode == "mitigated" else AI1_DELTA_MAG
    V = (m1000 - dmag
         + 5.0 * np.log10(d / 1000.0) + k * airmass(alt))
    return alt, az, d, V, sunlit(pos, s)


def brightness_fn(model):
    """The observe function for a model name: "boley", "mini" (Gen2 Mini 2023), "v3", or
    "sl" (today's Starlink: the Gen2 Mini measurements at the Mini's own size)."""
    if model == "boley":
        return observe
    emp = model if model in ("v3", "sl", "ctcq", "ctcg") else "mini23"
    return lambda *a, **kw: observe_empirical(*a, emp=emp, **kw)
