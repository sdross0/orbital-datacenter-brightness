"""
Twilight sky radiance over the whole dome.

`twilight.py` gives the ZENITH brightness against solar elevation, calibrated
to measurement. That is one number for the whole sky, which is not enough to
render a frame: during twilight the sky toward the Sun is several magnitudes
brighter than the zenith, and the anti-solar sky carries the rising shadow of
the Earth and the Belt of Venus above it.

This module spreads the measured zenith value over the dome:

    S(alt, theta) = S_zenith
                    - A exp(-theta / theta0)      brightening toward the Sun
                    - B (X(alt) - 1)              brightening toward the horizon
                    + shadow(alt, theta)          Earth's shadow, anti-solar

where theta is the angular distance from the Sun and X is airmass. S is in
mag/arcsec2, so a NEGATIVE term means brighter.

The shape parameters are empirical and chosen to look right; only the zenith
is anchored to data. That is a real limitation and it is why the counts in
this repository still quote the zenith value: the frame is the illustration,
the counts are the claim.

Colour is handled separately: twilight reddens toward the Sun and toward the
horizon, because the light has come through more air.
"""

import numpy as np
import twilight as T

DEG = np.pi / 180.0

A_SUN, THETA0 = 3.0, 28.0        # mag, deg. Brightening toward the Sun.
H_AIRGLOW = 90.0                 # km, emitting layer height                 # mag per unit airmass beyond 1
BELT_MAG = 0.55                  # Belt of Venus enhancement
SHADOW_MAG = 0.85                # darkening inside Earth's shadow

# Artificial skyglow at the zenith, mag/arcsec2, or None for a pristine site.
# Set this and every consumer of brightness() follows: the rendered sky gets
# brighter, the local naked-eye limit rises, and satellites and stars that no
# longer beat the sky stop being drawn. Keeping it here rather than in frame.py
# is what makes the picture and the count agree under light pollution.
SQM_ART = None


def airmass(alt_rad):
    """Kasten-Young, floored at 2 deg so it stays finite below the horizon."""
    z = np.clip(90.0 - np.maximum(alt_rad / DEG, 2.0), 0.0, 88.0)
    return 1.0 / (np.cos(z * DEG) + 0.50572 * (96.07995 - z) ** -1.6364)


def airglow(alt):
    """
    Brightening toward the horizon from the airglow layer, in magnitudes.

    Two competing effects. The van Rhijn factor is the extra path length
    through a shell at H_AIRGLOW, which brightens the sky toward the horizon.
    Extinction along that same path attenuates it. The product peaks around
    10-15 degrees elevation and falls again at the horizon, which is why a
    genuinely dark horizon can look darker than the sky above it.

    Returns a magnitude offset: negative is brighter.
    """
    RE = 6371.0
    z = np.pi / 2 - np.maximum(alt, 0.5 * DEG)
    q = (RE / (RE + H_AIRGLOW)) ** 2 * np.sin(z) ** 2
    van_rhijn = 1.0 / np.sqrt(np.maximum(1.0 - q, 1e-6))
    X = airmass(alt)
    ratio = van_rhijn * 10.0 ** (-0.4 * 0.15 * (X - 1.0))
    return -2.5 * np.log10(np.maximum(ratio, 1e-6))


def shadow_height(sun_alt_deg):
    """Approximate elevation of the top of Earth's shadow, anti-solar."""
    return np.clip(-2.1 * sun_alt_deg, 0.0, 90.0)


def shadow_fade(sun_alt_deg):
    """Strength of Earth's shadow and the Belt of Venus: 1 at sunset, 0 with the Sun 6 deg down."""
    return np.clip((sun_alt_deg + 6.0) / 6.0, 0.0, 1.0)


def brightness(alt, az, sun_alt_deg, sun_az_rad):
    """Sky brightness, mag/arcsec2, for arrays of altitude and azimuth (rad)."""
    S0 = float(T.sky_brightness(sun_alt_deg))
    sa = sun_alt_deg * DEG
    cos_t = (np.sin(alt) * np.sin(sa)
             + np.cos(alt) * np.cos(sa) * np.cos(az - sun_az_rad))
    theta = np.degrees(np.arccos(np.clip(cos_t, -1, 1)))

    # The directional glow is residual twilight: it fades as the Sun sinks and
    # is gone by the end of astronomical twilight.
    twi = np.clip((sun_alt_deg + 18.0) / 18.0, 0.0, 1.0)
    S = S0 - A_SUN * twi * np.exp(-theta / THETA0) + airglow(alt)

    # anti-solar: Earth's shadow below its top, Belt of Venus just above.
    #
    # Both fade as the Sun sinks, and that is not cosmetic. The shadow and the belt are only visible because there is
    # sunlit air to cast a shadow on. Once the Sun is 18 degrees down there is
    # no scattered sunlight left anywhere, the whole sky is inside the shadow,
    # and a rising edge with a bright rim above it is a leftover from an
    # earlier hour rather than anything in the sky. Without this the belt term
    # kept brightening a band near 60 degrees altitude hours after sunset.
    h = shadow_height(sun_alt_deg)
    anti = np.clip((theta - 90.0) / 60.0, 0.0, 1.0)          # 0 near Sun, 1 opposite
    e = alt / DEG
    inside = np.clip((h - e) / 4.0, 0.0, 1.0)
    belt = np.exp(-((e - h - 4.0) / 5.0) ** 2)
    #
    # They fade faster than the glow: the shadow's edge rises, spreads and is
    # lost against the darkening sky by the end of civil twilight, the Sun 6
    # degrees down (ASSUMPTIONS.md 9). Fading them over all 18 degrees of
    # twilight left a pink band 20-35 degrees up in the anti-solar sky long
    # after it disappears in photographs.
    S = S + shadow_fade(sun_alt_deg) * anti * (SHADOW_MAG * inside - BELT_MAG * belt)

    # Artificial skyglow, added in linear flux. It is given as a zenith value
    # and carried across the dome with the same geometry as airglow: scattered
    # from a low layer, so it brightens toward the horizon and is then dimmed
    # again by extinction. That shape is approximate. A real light dome is not
    # axisymmetric, since it points at whatever town is nearest.
    if SQM_ART is not None:
        S = T.add_glow(S, SQM_ART + airglow(alt))
    return S, theta


def colour(theta, alt, sun_alt_deg):
    """
    RGB hue of the twilight sky. Warm toward the Sun and toward the horizon.

    Both warm terms fade with twilight, for the same reason the shadow does.
    A dark sky is not orange in the west; the residual left on the warm term
    is atmospheric reddening of what light there is near the horizon, which
    does survive the night.
    """
    twi = np.clip((sun_alt_deg + 18.0) / 18.0, 0.0, 1.0)
    warm = (np.exp(-theta / 46.0) * np.clip(1.0 - alt / (35 * DEG), 0.0, 1.0)
            * (0.15 + 0.85 * twi))
    h = shadow_height(sun_alt_deg)
    e = alt / DEG
    belt = (np.exp(-((e - h - 4.0) / 6.0) ** 2)
            * np.clip((theta - 100.0) / 60.0, 0, 1) * shadow_fade(sun_alt_deg))
    day = np.array([0.42, 0.55, 1.00])       # scattered blue
    dusk = np.array([1.00, 0.62, 0.34])      # sunset orange
    pink = np.array([1.00, 0.68, 0.72])      # Belt of Venus
    w = np.clip(warm, 0, 1)[..., None]
    b = np.clip(belt, 0, 1)[..., None]
    c = day * (1 - w) + dusk * w
    return c * (1 - b) + pink * b


def radiance(alt, az, sun_alt_deg, sun_az_rad, pix_arcsec2):
    """Linear sky flux per pixel, and its colour."""
    S, theta = brightness(alt, az, sun_alt_deg, sun_az_rad)
    m_pix = S - 2.5 * np.log10(pix_arcsec2)
    f = 10.0 ** (-0.4 * m_pix)
    return f, colour(theta, alt, sun_alt_deg), S
