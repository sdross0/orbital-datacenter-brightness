# Orbital data centers in dawn-dusk SSO: what they look like from the ground

Physically propagated, not generated.

**Current clip:** `sso_two_models.mp4` (35.7 s, 1672x940) — see Revision 3
**Current model:** `lsm.py` (`build_sso`), `ground_lsm.py`, `orbit_lsm.py`,
`outbound.py`, `assemble_full.py`
**Verification:** `verify_lsm.py` (all checks pass)

> **Read Revision 2 at the end of this file first.** It supersedes the
> constellation, the satellite count and the power figure given below.
> Only the photometry in section 1 is still current.
>
> **Revision 7 (4 December 2026) moves the mitigated case to SpaceX's August
> 2026 AI1 design.** Mitigated numbers in Revisions 3 to 6 are for the June
> 2026 design and are kept as they were written.

Everything below Appendix A is superseded. It is kept only so the history of
the errors is legible.

---

## 1. Photometry is not mine

Brightness comes from the model published in

> Boley, A. C., Lawler, S. M. & Rein, H. (2026), "Rings in the Sky: Orbital
> Data Centres and Potential Impacts to Astronomy and the Sky",
> arXiv:2608.02757

used unchanged, their equation 2:

    V = -26.77 - 2.5 log10[ (2 zeta / 3 pi^2) ((pi - phi) cos phi + sin phi) ]
        + 5 log10 R + k chi(Z)

A Lambertian sphere, phase angle `phi`, slant range `R` in metres, Kasten-Young
airmass `chi` at zenith angle `Z`. The authors' position is that this is a
**no-mitigation reference**, not a prediction: real satellites should come in
below it only to the extent operators actually mitigate.

## 2. Parameters, with provenance

| quantity | value | source |
|---|---|---|
| cross-sectional area | 800 m2 | SpaceX supplement to FCC, 29 May 2026 |
| albedo | 0.2 | Boley et al. assumption, **not** a filed value |
| zeta = albedo x area | 160 m2 | the only quantity that sets brightness |
| altitude shells | 500 / 1,000 / 2,000 km | Schedule S, SAT-LOA-20260108-00016, planes 1-3 |
| inclinations | 97.4 / 99.5 / 104.9 deg | Schedule S; sun-synchronous to 0.02 deg |
| RAAN tolerance | +/- 30 deg filed | Schedule S; render uses +/- 10, the paper's "relaxed" case |
| node families | LTAN 06:00 and 18:00 | X-ring; crossings near the poles |
| total satellites | 1,000,000 | SpaceX filing headline |
| extinction | k = 0.15 mag/airmass | Boley et al. |
| observer | Blacksburg VA, 37.23 N, LST 18:35 | sun 4.2 deg below the horizon |
| epoch | equinox, circular orbits | see section 6 on why this matters |
| star catalogue | Yale BSC cumulative counts | `stars.py`, real counts, same extinction |

## 3. Per-satellite power: what it does and does not affect

**Assumed value: 120 kW**, from Musk's description of the satellite as
"essentially an optimized Vera Rubin NVL72."

**This number does not enter the brightness calculation at all.** It appears
only in the on-screen caption ("36 MW total", "12 GW total", "120 GW total").
Setting it to 50 kW or 500 kW would render an identical sky.

That is a deliberate change from the first-pass model, where area was *derived*
from power via Stefan-Boltzmann and the solar constant, so a bad power guess
propagated straight into apparent magnitude. It is now taken from the filing
instead.

The two numbers are not fully consistent, in an informative direction. An
independent power balance at 300 K radiator temperature, emissivity 0.9,
two-sided, and 30% cells gives:

| power | area required |
|---|---|
| 120 kW | 439 m2  (145 radiator + 294 array) |
| 200 kW | 732 m2 |
| 219 kW | 801 m2 |

SpaceX filed 800 m2, which under those assumptions is a **220 kW** satellite,
not a 120 kW one. Either the radiators run cooler than 300 K, the cells are
worse than 30%, there is margin, or the machine is closer to 200 kW than the
NVL72 analogy suggests.

**Consequence for captions:** the area is filed and defensible. The power is
inference, and the gigawatt total is inference layered on inference. Prefer
"800 m2 each, per the FCC filing" over any GW figure in public material.

**Legacy value:** `Scenario.power_MW = 100.0` still sits in `sso_datacenter.py`,
and `scaleup.py` uses 100 MW / 1 MW. Neither feeds the current clip. They are
dead defaults from the first week, before the NVL72 comment.

## 4. Results

Blacksburg, equinox, sun 4.2 deg below the horizon, looking away from the
sunset. Naked-eye limit V < 6, extinction applied identically to stars and
satellites.

Above the horizon and sunlit at that instant, out of 1,000,000: **164,028**.
That figure is pure orbital geometry and does not depend on any brightness
assumption.

| satellites filed | visible to the eye | vs 1,612 stars |
|---|---|---|
| 300 | 40 | 0.03x |
| 100,000 | 13,576 | 8.4x |
| 1,000,000 | 133,335 | 82.7x |

Boley et al. conclude "about 100 times more visible satellites in the night sky
than visible stars." Same order, from a different constellation build.

### Sensitivity to the brightness model

The conclusion is far more robust than the model. Applying a uniform dimming
to every satellite:

| dimming | visible V<6 | vs stars |
|---|---|---|
| none | 133,335 | 82.7x |
| 1 mag | 108,320 | 67.2x |
| 2 mag | 80,949 | 50.2x |
| 3 mag | 51,740 | 32.1x |
| 4 mag | 24,693 | 15.3x |
| 5 mag | 9,886 | 6.1x |
| 6 mag | 2,668 | 1.7x |
| 7 mag | 239 | 0.1x |

Parity with the stars requires about **6.4 magnitudes**, a factor of 347 in
reflected light, on a satellite with 800 m2 of surface. The best mitigation
Starlink has demonstrated is roughly 3 magnitudes on a satellite forty times
smaller.

Against the IAU recommendation of V > 7 + 2.5 log10(altitude / 550 km):
**1.4%** of the shell complies as modelled, median shortfall 4.7 mag.

Light pollution makes the ratio worse, not better. At V < 5, roughly a suburban
sky, it is 108,320 satellites against 515 stars, or 210 to 1. City light erases
faint stars faster than it erases these.

## 5. Verification

`verify_lsm.py`, all passing:

| check | result |
|---|---|
| sun-synchronous inclinations vs filed Schedule S | 97.40 / 99.48 / 104.89 vs 97.4 / 99.5 / 104.9 |
| Lambertian sphere magnitude, closed form | V = -1.372 at phi=0, R=700 km |
| range scaling | 5 log10(2) exactly |
| V < 0 count vs paper Table 1 | 5,108 vs their 5,100 |
| stars V < 5 vs paper | 515 vs ~500 |
| stars V < 6 vs paper | 1,612 vs ~1,700 |
| eclipse threshold, Boley eq 3 fixed point | 1,391 km |
| eclipse threshold, beta angle route | 1,391 km |

Counts fainter than V=5 run high against their Table 1 (138,000 vs 98,000).
Expected: their 1,000,000 is split between the X-ring **and** a ~30 degree
inclination shell, while this build puts the whole million in the rings. The
V < 0 agreement, which is insensitive to the altitude distribution, is the
check that actually tests the photometry.

## 6. Corrections to claims made publicly

### 6a. "Nothing is eclipsed" — wrong below 1,400 km

Earlier versions of this document and my public posts stated that a dawn-dusk
sun-synchronous shell never enters Earth's shadow. That holds only above about
1,391 km. Sun-synchronous precession tracks Earth's **pole**, not the ecliptic,
so the 23.44 deg obliquity tilts the shadow cone relative to the orbit plane and
each ring acquires an eclipse season near one solstice.

Two independent derivations agree to the kilometre: Boley et al.'s equation 3
fixed point, and a beta-angle test against Earth's angular radius. Both give
1,391 km. Two of the three filed shells are below it.

At 700 km the shell is eclipsed whenever solar declination exceeds 17.5 deg,
roughly early May to early August for a dusk node, costing about 19 minutes of
each 98.6 minute orbit.

**But it matters less to the ground view than that sounds.** The eclipsed arc is
centred on the anti-solar direction, so at the eclipsing solstice it sits over
the opposite hemisphere from a dusk observer at mid-northern latitude. All
renders are at equinox, where no shell is eclipsed at any altitude.

This also undercuts the perpetual-sunlight argument *for* orbital data centres,
which is a bigger deal than anything in the video.

### 6b. The brightness calibration ran the wrong way

Earlier renders anchored to measured Starlink photometry (Mallama et al.),
applying a +3.6 mag offset calibrated against VisorSat. That offset absorbs the
*mitigation* Starlink achieves with visors and dark coatings, and also absorbs
the area difference between a Starlink and an ODC. Applying it to a satellite
forty times larger silently assumes ODC operators achieve VisorSat-grade
mitigation. Nobody has committed to that.

| version | effective albedo x area |
|---|---|
| earlier render, raw | 0.10 x 439 m2 = 43.9 m2 |
| earlier render, calibrated | after +3.6 mag = 1.59 m2 |
| Boley et al. reference | 0.20 x 800 m2 = 160 m2 |

The calibrated version was **5.0 magnitudes dimmer** than the published
reference, not brighter. The uncalibrated version was still 1.4 mag dimmer. The
public correction I was preparing was pointed in the wrong direction.

### 6c. Albedo 0.6 was wrong

Optical solar reflectors are bright, but the sun-facing surface here is
predominantly solar array, which is dark. 0.6 was indefensible. The current
model uses the paper's 0.2 on the full 800 m2 cross-section.

## 7. Not modelled

- **The ~30 degree inclination shell** from the May 2026 supplement. Boley et al.
  find this component dominates low and mid-latitude sky cover. Counts here are
  therefore a **floor**, not an estimate. (Modeled since Revision 8, December
  2026; the tables for the sun-synchronous half are unchanged.)
- **Specular glints.** Diffuse only. Real flat radiators and arrays flare far
  brighter for brief windows. Another reason these are a floor.
- **Diffuse sky background.** Individual point sources only. Hainaut (2026)
  shows aggregate scattered light spreads the impact well beyond the ring.

- **Star positions, in the counting scripts.** `stars.py` reproduces the real
  magnitude distribution from the catalogue tabulation but scatters stars at
  random, with a fabricated Milky Way. That is harmless for counting, which
  depends only on the distribution, and wrong for pictures. The renderer uses
  `realstars.py` instead: 8,913 real stars brighter than V = 6.5 from the HYG
  database, with true positions and B-V colour.

- **Twilight sky brightness, in the headline table.** The counts in `counts.py`
  apply V < 6 at every epoch. That is a *dark-sky* naked-eye threshold, and at
  sunset the sky is nowhere near dark, so those early-epoch counts credit the
  satellites with a detection limit the sky does not permit. Raised by
  @Obserfessor on X, and correct.

  `twilight.py` and `counts_twilight.py` apply an epoch-dependent limit
  instead. Two steps, and the sources matter:

  - Zenith sky brightness against solar elevation, from the piecewise fit by
    Han Kleijn (2017), hnsky.org/sqm_twilight.htm, made from his Unihedron
    SQM-L measurements plus published ESO twilight photometry. Cited as
    Kleijn rather than the underlying ESO work, because it is his fit that
    is implemented here.
  - Naked-eye limiting magnitude from that brightness, using Olof Carlin's
    inversion of Schaefer (1990), PASP 102, 212, in the form implemented in
    K. Fisher's Unihedron conversion calculator.

  **Known passband inconsistency.** Carlin's relation maps a B-band surface
  brightness to a V-band point-source limit, while the twilight fit is
  anchored to broadband SQM-L and V-band data. The mismatch is worth a few
  tenths of a magnitude and has not been reconciled. From `sensitivity.py`,
  0.1 mag moves the mitigated count by about 11 percent and the unmitigated
  one by 0.7 percent, so this is a real uncertainty on the blue column and a
  negligible one on the orange. The correction is large and it moves the result
  rather than shrinking it:

  | after sunset | sun el | V limit | unmitigated | mitigated | stars |
  |---|---|---|---|---|---|
  | 0 min | 0.0 | -6.90 | 0 | 0 | 0 |
  | 30 min | -6.0 | -0.64 | 151 | 0 | 1 |
  | 60 min | -11.9 | 5.01 | 33,496 | 0 | 536 |
  | 68 min | -13.4 | 5.86 | 37,656 | 515 | 1,395 |
  | 90 min | -17.7 | 6.49 | 32,310 | 720 | 2,868 |
  | 120 min | -23.5 | 6.48 | 18,569 | 0 | 2,831 |

  Nothing is visible in either case for roughly the first 25 minutes. The
  unmitigated count peaks near 68 minutes after sunset, not at sunset, and the
  mitigated count never exceeds about 1,300, which is fewer than the stars
  visible at the same moment.

  Still approximate. The sky-brightness fit is for the **zenith**. Naked-eye
  limits also vary substantially between observers, and the Schaefer relation
  is itself an approximation.

  **Boley et al. did not make this mistake.** Their paper gates on solar
  depression (counts shown only once the Sun is 6 degrees or more below the
  horizon), uses V < 5 rather than V < 6, and includes only satellites more
  than 10 degrees above the horizon. All three guards were dropped in adapting
  their model here, not by them. `counts_twilight.py` now reports their
  conventions alongside:

  | after sunset | this work | Boley conventions |
  |---|---|---|
  | 60 min | 33,496 | 26,923 |
  | 68 min | 37,656 | 24,447 |
  | 90 min | 32,310 | 15,741 |
  | 120 min | 18,569 | 8,051 |

  Under their conventions the mitigated case is **zero at every epoch**,
  because the brightest mitigated satellite anywhere in the constellation is
  V = 5.37, fainter than their V < 5 cut.

- **Artificial skyglow.** The counts assume a naturally dark site. Blacksburg
  is a town of 45,000 and is not one. `twilight.py` now takes an artificial
  skyglow term by Bortle class. At the unmitigated peak, satellites above 10
  degrees:

  | site | naked-eye limit | unmitigated | mitigated | stars | ratio |
  |---|---|---|---|---|---|
  | pristine, Bortle 1 | 5.89 | 27,567 | 550 | 1,394 | 20:1 |
  | rural, Bortle 3 | 5.64 | 26,784 | 191 | 1,052 | 25:1 |
  | rural/suburban, Bortle 4 | 5.46 | 26,036 | 36 | 872 | 30:1 |
  | suburban, Bortle 5 | 5.06 | 24,557 | 0 | 553 | 44:1 |
  | city, Bortle 8 | 3.49 | 13,995 | 0 | 94 | 149:1 |

  Skyglow separates the two cases rather than blurring them: it erases the
  faint mitigated satellites entirely while the bright unmitigated ones
  survive, and it removes stars faster than either. Kyba et al. (2023),
  Science 379, 265, find skyglow rising 9.6 %/yr, equivalent to the naked-eye
  limit falling 0.044 mag/yr, which pushes the ratio the same way over time.
  Extrapolating that rate across decades is speculative.

- **Camera azimuth in the video.** Fixed at 315 degrees, northwest, HFOV 95.
  Chosen by scanning heading against the number of satellites clearing the
  local sky limit, summed over the evening. Northwest wins because the
  dawn-dusk ring hugs the terminator, so it has to be looked for toward the
  sunset. Looking east is nearly empty: the darkest sky is anti-solar, and
  satellites there are in Earth's shadow. Totals across the evening were
  29,883 at 315 deg, 24,984 at 240 deg, 20,925 at 0 deg and about 20 anywhere
  between 60 and 120 deg.

- **Sky background in the render.** Now radiometric, in `skymodel.py`. The
  measured zenith brightness from `twilight.py` is spread over the dome by
  three terms: residual twilight brightening toward the Sun, which fades to
  nothing by the end of astronomical twilight; an airglow term using the van
  Rhijn path length through a 90 km layer, attenuated by extinction along the
  same path, which peaks near 12 deg elevation and leaves the horizon itself
  about 0.8 mag darker than the zenith; and Earth's shadow with the Belt of
  Venus above it in the anti-solar direction.

  Only the zenith is anchored to data. The angular shape is empirical and
  chosen to look right, which is why the counts still quote the zenith value:
  the frame is the illustration, the counts are the claim.

  With the sky carrying real units, a satellite is drawn only if it beats the
  local sky at its own position, so the number on screen and the picture beside
  it agree by construction rather than by assertion.
- **Orbit raising and lowering.** The paper estimates ~7% of satellites are off
  their operational altitude at any time, at unknown and probably higher
  brightness.
- **Tumbling failures.** ~1% Starlink on-orbit failure rate implies frequent
  very bright glints from 800 m2 of uncontrolled surface.
- Spherical Earth, circular orbits, cylindrical umbra, equal population split
  across the three shells (the filing gives no split).

## 8. Rendering notes

**Ground act.** 10x real time, labelled on screen. Brightest 300 sources get
individual PSF stamps; the remainder are splatted and FFT-convolved with the
same kernel, so both paths are linear superpositions of one profile. Stars and
satellites go through an identical magnitude to flux to PSF path, which is what
makes the on-screen count comparison honest.

**Orbit act.** The **same 500,000 satellites** as the ground act, not a reduced
sketch, so nothing changes at the handoff except the vantage point. Same
ephemeris viewed from a ray-traced Earth. Motion runs at 240x easing to 10x
through the dive, integrated *backwards* from the handoff so the last dive frame
lands exactly on the ground clip's t = 0. Satellites behind Earth are hidden by
line-of-sight sphere intersection. Brightness is the Boley Lambertian sphere
model throughout, at a fixed print exposure. Rendering uses the same two-path
scheme as the ground act: the brightest 400 sources get individual PSF stamps,
the remainder are splatted and FFT-convolved. 28-frame dissolve to the ground
plate.

**The globe.** Coastlines are real, from `global-land-mask` (~1 km). Surface
colour, cloud cover and sea ice are synthesised from climate bands plus fractal
noise. Geography true, appearance invented. No city lights, because inventing
those would put fake information in the part of the frame a viewer reads as data.

**Foreground.** From the supplied twilight plate. The sky gradient (Earth's
shadow plus Belt of Venus) is synthesised for the anti-solar view.

---

# Appendix A: superseded first-pass model

Kept for provenance. **Do not cite any number in this appendix.** Every
quantity here is wrong in at least one of the ways documented in section 6.

| Quantity | Value then | Why it is wrong |
|---|---|---|
| Altitude | 700 km, band 700-1000 | filing lists 500 / 1,000 / 2,000 |
| Per-satellite power | 100 MW | off by ~3 orders; also should not drive brightness |
| Albedo | 0.60 | see 6c |
| Total area | 3.66e5 m2, 605 m a side | consequence of the 100 MW error |
| Brightest satellite | mag -8.1 | consequence of the above |
| "Nothing is eclipsed" | asserted | see 6a |
| Star field | decorative, not a catalogue | now real Yale BSC counts |
| Filed population | quoted as 480,000 | filing headline is 1,000,000 |

Photometry then was a Lambertian flat panel held normal to the Sun,

    E_obs / E_sun = rho A cos(i) cos(e) / (pi d^2)

which is a defensible functional form. The failure was in the inputs, not the
optics.

Superseded files: `sso_datacenter.py` (still holds `power_MW = 100.0` as a dead
default), `scaleup.py`, `calibrated.py`, `vertical.py`, `dense.py` (its
`observe()` is unused by the current path; its splat and FFT helpers are still
used).

---

# Revision 2, 7 August 2026: the filed configuration

Supersedes everything above except the Boley/Lawler/Rein photometry, which is
unchanged. Current clip: `sso_odc_500k_landscape.mp4` (37.8 s, 1672x940).

## What changed

The previous render put all 1,000,000 satellites in sun-synchronous orbit.
That was wrong. Table 1 of the SpaceX letter to the FCC dated 29 May 2026
(ICFS File No. SAT-LOA-20260108-00016) splits the constellation:

| Group | Altitude | Incl | Shells | Planes/shell | Sats/plane | Max sats |
|---|---|---|---|---|---|---|
| 1 | 550-568 km | 26-32 | 10 | 30 | 333 | 99,900 |
| 2 | 565-585 km | 97.7 | 10 | 2 | 4,999 | 99,980 |
| 3 | 686-718 km | 30 | 25 | 30 | 333 | 249,750 |
| 4 | 707-744 km | 97.2 | 22 | 2 | 5,565 | 244,860 |
| 5 | 946-978 km | 30 | 25 | 30 | 333 | 249,750 |
| 6 | 967-1002 km | 99.4 | 22 | 2 | 5,770 | 253,880 |
| TOTAL | | | | | | 1,000,000 |

The rows sum to 1,198,120 while the TOTAL says 1,000,000. This is not an
error: the column is "**Maximum** Satellites per Group," so the per-group
figures are ceilings and the total is a cap. Groups 2, 4 and 6 are the
sun-synchronous ones and are 49.97% of the row sum, so the terminator
population at the cap is 499,716. **Only those three make the ring.**

The 30-degree groups are still not modelled. They contribute at low and mid
latitudes but not to the ring structure, so these counts remain a floor.

## Structural consequence

Two planes per shell means the X-ring puts **both node families at the same
altitude**. They cross rather than nest. Closing speeds at the crossings are
13 to 15 km/s. Boley's parenthetical about alternating nodes by altitude to
prevent ring intersections describes Blue Origin's Sunrise, which uses one
plane per shell. It does not describe SXODC.

With roughly 4,600 satellites per plane and only 108 planes, adjacent
satellites in a plane sit about 9.7 km apart, subtending half a degree at
typical slant range. That is why the render shows strings of beads rather
than a smooth band. The Schedule S specifies "Evenly-Spaced."

## Parameters

Unchanged from Revision 1: zeta = 0.2 x 800 m2, k = 0.15, Kasten-Young
airmass, Lambertian sphere per Boley et al. eq 2, observer at Blacksburg
37.23 N, LST 18:35, equinox, sun 4.2 deg below the horizon.

Per-satellite power is now **175 kW**, from Michael Kan (PCMag), replacing my
own 120 kW inference from Vera Rubin NVL72 rack draw. Musk described the
satellite as "essentially an optimized Vera Rubin NVL72 computer" but gave no
wattage; the 120 kW was mine, not his. Power appears only in the caption and
does not enter the photometry.

175 kW cross-checks against the filing: 800 m2 total minus 100 m2 of bus and
radiator leaves ~700 m2 of array, and 175 kW from that is 18.4% efficiency,
matching the "lightweight, flexible thin-film photovoltaic materials" the same
letter describes.

## Open question, not resolved

The same table lists Total Area 800 m2, Mass 3,000 kg, and Area-to-Mass
0.1333 m2/kg. But 800/3000 = 0.2667. The 0.1333 figure implies **400 m2**,
suggesting 800 m2 is one-sided physical area and 400 m2 is the average
projected cross-section.

Boley et al. take 800 m2 as the sphere cross-section. If 400 is correct,
every magnitude here is 0.75 too bright. This render uses 800 to stay
consistent with the published model. Query sent to the authors.

## Other filed numbers now on record

- Mass 3,000 kg each. At a 5-year life and the full million, that is 200,000
  reentries per year and 600,000 tonnes, 15 to 40 times the natural meteoric
  influx. My earlier public figure of 200,000 tonnes assumed 1 tonne and was
  3x low.
- 100 m2 of bus and radiator. Rejecting 175 kW from that area two-sided
  requires a radiator near 362 K (89 C). Radiator area is set by
  Stefan-Boltzmann, but temperature is the escape hatch and they are using it.
- SpaceX requests a waiver to dispose of satellites between 600 and 2,000 km
  into high-altitude Earth or heliocentric orbits rather than by reentry.
  Escape from these altitudes costs about 3.0 to 3.1 km/s and a 2,500 km
  graveyard about 0.65 to 0.86 km/s, against the 50 m/s they reserve.
- Passive decay time 1.2 to 1.9 years for the 550-585 km shells.

## Result

| satellites | above horizon | visible V<6 | vs 1,612 stars |
|---|---|---|---|
| 300 | 42 | 34 | 0.02x |
| 50,000 | 7,032 | 5,888 | 3.7x |
| 500,000 | 71,969 | 60,073 | 37.3x |

Every sun-synchronous group is below the 1,391 km threshold for year-round
illumination, so none achieves the perpetual sunlight that motivates the
orbit. 565 km needs 1,070; 1,002 km needs 1,221.

---

# Revision 3, 8 August 2026: two brightness models side by side

Clip: `sso_two_models.mp4` (35.7 s). Code: `compare.py`, `assemble_compare.py`.
Verification: `verify_cmp.py`, all passing.

Constellation unchanged from Revision 2: the three sun-synchronous groups of
SpaceX's filed Table 1, 500,000 satellites, X-ring, filed plane structure.

## Why two models

Revision 2 used only the Boley/Lawler/Rein Lambertian sphere. Their paper
states that this is a **no-mitigation reference**, not a prediction. It has
no attitude and does not know that SpaceX mitigates. Presenting it alone
overstates what is likely.

The second model is empirical. Mallama, Cole, Harrington, Hornig, Respler,
Worley & Lee (2023), arXiv:2306.06657, measured Starlink Gen2 Mini in
brightness mitigation mode and published a phase function, their Figure 5:

    V_1000 = 2.630 + 0.1065 phi - 0.0005167 phi^2      (phi in degrees)

Their mean over all observations is 7.87 +/- 0.09; unmitigated is 5.08. Total
Mini area is 116.03 m2 (104.96 arrays + 11.07 antenna panel), their section 2.

AI1 is 710 m2 (600 m2 array at 250 W/m2 plus a 110 m2 radiator, Starmind AI1
spec sheet), so 6.12x the area, 1.97 magnitudes brighter. Range and
Kasten-Young extinction are then applied per satellite from the propagator.

| model | AI1 at 1,000 km |
|---|---|
| Boley et al., Lambertian sphere | -0.60 at full phase, +0.65 at 90 deg |
| Mallama phase function, scaled | 4.60 at full phase, 6.06 at 90 deg |

## Result

Blacksburg, equinox, looking SSW, whole sky, V < 6, against 1,612 stars:

| epoch | sun elevation | Boley | Mallama-anchored | ratio |
|---|---|---|---|---|
| sunset | 0.0 | 66,316 | 11,517 | 5.8x |
| +30 min | -6.0 | 55,082 | 5,976 | 9.2x |
| +60 min | -11.9 | 41,730 | 1,712 | 24.4x |
| +90 min | -17.7 | 28,333 | 0 | - |

The two models agree within a factor of six at sunset and disagree completely
by ninety minutes, where one shows an arc and the other shows nothing. That
divergence is the finding. Nobody has flown an AI1, so neither column can be
confirmed.

## Three caveats stated on screen or in the description

**The empirical model is a floor, not a prediction.** Mallama's section 1
says the Gen2 Mini mitigation is two things: an improved reflective layer,
*and* "they adjust the attitude of the solar arrays to minimize brightness
when near the Earth's terminator." AI1 cannot do the second. Its arrays are
power-constrained face-on and it lives on the terminator permanently. An
unknown share of the 2.79 magnitudes of Mini mitigation therefore does not
transfer. (Too strong: it can, at a cost in power. See Revision 14, section
14.3.)

**Specular glints are not modelled.** 600 m2 of flat array will produce
mirror reflections that are invisible from almost everywhere and very bright
from one direction. With 500,000 satellites, someone is always in that cone.
Diffuse-only models cannot see this, and it only pushes upward.

**The satellite count above the horizon is pure geometry.** 74,375 of the
500,000 are above the horizon and sunlit at sunset. That figure does not
depend on either brightness model.

## What is NOT in SpaceX's filings

The January narrative (SAT-LOA-20260108-00016) contains two sentences on the
subject: SpaceX will preserve astronomy "including by developing
industry-leading brightness mitigations." No magnitude target, no coating, no
attitude policy, no verification method. The 29 May supplement contains no
mention of brightness at all. Boley et al. note in their introduction that
operators who once committed to a magnitude 7 threshold have since moved away
from it.

So the mitigated column is being generous: it holds SpaceX to their own best
demonstrated result on hardware they were careful with, which is more than
they have committed to.

## Camera

Fixed azimuth 200 degrees, south-southwest, HFOV 95. Chosen because the ring
sweeps from due south at sunset toward the northwest, and a fixed SSW camera
keeps it in frame across all four epochs. Panning to follow the ring would
have been easier to look at and less honest. The frame shows roughly a sixth
of the sky; the counters report the whole sky.

# Revision 4, 16 August 2026: the season, and two model bugs

Building an interactive version of the simulation, which lets anyone pick a
latitude, date and time rather than fixing them at Blacksburg and an equinox,
turned up one substantive result and two defects in the sky model. All three
are recorded here because two of them change published claims.

## 4.1 The seasonal swing is the largest effect in this repository

Every earlier table is for an equinox. The equinox turns out to sit close to
the quietest point of the year for the mitigated case, so quoting it alone
was misleading.

Whole sky, 37.2 N, dark site, each model at its own peak:

| date | unmitigated | mitigated | stars | mitigated / stars |
|---|---|---|---|---|
| Mar equinox | 37,568 | 1,334 | 2,527 | 0.5 |
| Jun solstice | 759 | 0 | 917 | 0 |
| Sep equinox | 37,803 | 1,401 | 2,376 | 0.6 |
| Dec solstice | 62,272 | 13,745 | 2,602 | 5.3 |

*Mitigated equinox figures in this table are single-realisation values and carry about 30% scatter from the random placement of orbital planes; read them as one significant figure. See section 5.2 of ASSUMPTIONS.md.*

Between about 13 April and 30 August the mitigated case never becomes visible
at all at this latitude, and the transition at each end takes under two weeks:
258 satellites on 2 April, 69 on 8 April, zero by 14 April. From October
through February it exceeds the stars, by about five to one at the solstice,
and stays visible for close to three hours instead of forty minutes.
Reproduce with `seasonal.py`.

**Mechanism.** A dawn-dusk sun-synchronous orbit is fixed relative to the
day-night line but not relative to the Sun's declination, so the
Sun-satellite-observer phase angle swings through the year. Over the satellites
actually visible at each peak:

| date | minimum phase | median phase |
|---|---|---|
| Sep equinox | 94 deg | 122 deg |
| Dec solstice | 11 deg | 55 deg |

The Mallama Gen2 Mini phase function is 3.64 mag at 10 degrees and 8.03 mag at
90, a factor of about 58 in flux, so a constellation seen at solstice geometry
is being lit in the part of the curve where it is dramatically brighter. The
Lambertian sphere of Boley et al. has a much weaker phase dependence, which is
why the two columns move by very different factors across the year.

**What this changes.** The claim that the optimistic mitigated case never
approaches the star count, made in earlier versions of the README and in the
11 August LinkedIn post, is true at an equinox and false for roughly half the
year. It has been corrected in the README.

**What it does not change.** Nothing in the unmitigated column, and nothing
about the equinox figures themselves, which remain correct for their date.

## 4.2 Earth's shadow and the Belt of Venus never faded (skymodel.py)

`skymodel.brightness` applied the solar glow term with a twilight factor that
reaches zero when the Sun is 18 degrees down, but applied the Earth-shadow
darkening and the Belt of Venus brightening with no such factor. Two hours
after sunset, with the Sun 22 degrees down, the model still drew a shadow edge
and a bright rim above it near 60 degrees altitude, with a pink tint from the
matching term in `colour`.

This is wrong for a physical reason, not just a cosmetic one: the shadow and
the belt are visible only because there is sunlit air to cast a shadow on.
Past the end of astronomical twilight the whole sky is inside the shadow.
Both terms now carry the same twilight factor as the glow.

**Effect on published results: none that is measurable.** Both terms act only
in the anti-solar sky, weighted by `clip((theta - 90) / 60, 0, 1)`. The
published video faces northwest, toward the Sun's side, where that weight
reaches at most 0.185 across the frame. Recomputing the video's on-screen
counts with and without the fix moves them by 0 to 0.3 percent. Pointed east
the error would have been obvious, which is luck rather than care. The
whole-sky counts never used this module at all: they take sky brightness from
`twilight.py`, at the zenith.

## 4.3 The renderer ignored the Sun's declination (frame.py)

`frame.sun_altaz` and `frame.render` both called `L.sun_dir(0.0)`, hard-coding
an equinox, while `frame.DEC` was set by callers and never read. Any rendered
frame for a date away from an equinox therefore used equinox lighting for both
the sky brightness and the satellite illumination.

**Effect on published results: none.** The video is a September equinox
render, where the true declination is 0.005 degrees. Every seasonal figure in
section 4.1 comes from `peak_minutes` and `whole_sky_count`, which compute
their own solar position and were never affected.

`DEC` now defaults to 0.0 at module level, so the video pipeline is unchanged.

## 4.4 Star counts were about ten percent high

Earlier tables counted stars from the isotropic synthetic sky in `stars.py`,
which spreads the standard whole-sky tabulation evenly over the hemisphere.
Counting real stars from the HYG catalogue at the actual date and latitude
gives about ten percent fewer above the horizon: 2,565 rather than 2,831 at
full dark from Blacksburg at the equinox. `counts_twilight.py` now uses the
catalogue. No satellite number depends on this.

## 4.5 Limitations the interactive version adds

- **Artificial skyglow across the dome.** The Bortle setting is a zenith value
  carried outward with the same geometry as airglow. A real light dome is not
  axisymmetric; it points at whatever town is nearest. Treat the Bortle
  control as indicative.
- **The panorama is a storage format.** The whole sky is rendered in altitude
  and azimuth and reprojected to a correct perspective view in the browser.
  The reprojection was checked against `frame.py` and agrees to better than a
  third of a pixel, but the panorama's own resolution, about 11 pixels per
  degree at the standard setting, sets the sharpness of what you see.
- **Counts shown in the viewer are sampled.** The figure that follows the view
  as you drag comes from a thinned sample of the visible satellites, scaled
  back up. It carries sampling noise at small numbers. The whole-sky figures
  beside the picture are exact.

# Revision 5, 21 August 2026: the orbital-plane spread, and how precise these numbers actually are

Public questions after the Scientific American piece pushed on the one part of
the constellation that is not taken from SpaceX's filing: how widely the
orbital planes are spread in right ascension. Checking it properly turned up a
result that qualifies Revision 4, and a second that qualifies almost every
number in this repository. Both are recorded here because both weaken claims I
have made in public.

## 5.1 The plane spread is the largest unforced assumption here

SpaceX filed a node tolerance of +/- 30 degrees. This repository has always
used +/- 10, which is the "relaxed" case in Boley et al. That value was
inherited from the paper rather than derived from the filing, and it was never
justified on its own terms. It should have been checked before now.

Whole sky, 37.2 N, dark site, each model at its own peak, averaged over five
independent realisations of the plane layout:

| RAAN spread | equinox unmitigated | equinox mitigated | solstice unmitigated | solstice mitigated |
|---|---|---|---|---|
| +/- 5 deg | 35,900 | 490 | 65,700 | 15,300 |
| **+/- 10 deg (used here)** | **38,000** | **1,200** | **63,000** | **14,000** |
| +/- 20 deg | 36,800 | 3,500 | 52,900 | 10,700 |
| **+/- 30 deg (filed)** | **34,400** | **5,600** | **41,500** | **8,300** |

Reproduce with `raan_sensitivity.py` and `raan_sensitivity.py --dec`.

Two things follow, and the second is the important one.

**At an equinox the spread barely touches the unmitigated case and dominates
the mitigated one.** Across the full filed range the unmitigated count moves by
a factor of 1.1 and the mitigated count by a factor of about 12. The reason is
where each population sits relative to the naked-eye threshold, the same
asymmetry documented in the brightness-error section above. Tightening the ring
concentrates the satellites into less sky; for the bright population that trades
area against density and roughly cancels, and for the faint population it does
not, because only the satellites in a favourably lit patch clear the threshold
at all.

**The seasonal swing reported in Revision 4 is itself partly a consequence of
this choice.** At the +/- 10 degrees used here the mitigated case runs from
about 1,200 at an equinox to about 14,000 at the December solstice, a factor of
twelve. At the filed +/- 30 degrees it runs from about 5,600 to about 8,300, a
factor of 1.5. A tight ring holds every satellite near one phase-angle
geometry, which then swings hard with the Sun's declination. A wide ring spreads
them across many phase angles at once, so some subset is always favourably lit
and the seasonal variation is damped.

Revision 4 is not withdrawn. The seasonal effect is real at the configuration
modelled, and the April-to-August disappearance is driven by eclipse geometry
rather than phase angle and survives the wider spread. But the specific claim
that the optimistic case near the December solstice is "about ten times its
equinox value" is a statement about +/- 10 degrees, not about the filing, and I
have repeated it in public without that qualification.

The honest summary of the mitigated column is that across the filed range of
plane spreads and across the year it runs from roughly 500 to roughly 15,000,
and it has no single value. That is a wider uncertainty than this repository has
previously admitted, and it does not narrow the gap between the two models so
much as make the optimistic one harder to pin down. One published AI1 magnitude
would still collapse it.

## 5.2 Single-run figures were quoted far too precisely

The filed configuration has roughly a hundred orbital planes, and each draws
its node from the spread at random. A hundred draws is not many, so the
sampling itself moves the answer.

Over five realisations at the value used here, the September equinox mitigated
peak is 1,186 with a standard deviation of 349, a range of 835 to 1,766 across
the five. The figure 1,405 quoted throughout this repository is one realisation
sitting near the top of that range. The unmitigated peak is far steadier, 2%,
and the December solstice mitigated peak is steady too, 3%, because at the
solstice most of the constellation clears the threshold and the details of
plane placement stop mattering.

So: **the mitigated equinox figure is good to about one significant figure, not
four.** It should be read as "of order a thousand." Every four-digit mitigated
equinox number in this repository, in the video overlay, and in what I have
posted publicly carries that scatter and did not say so. The unmitigated
figures and the solstice figures are not affected in the same way.

This is a defect in how the results were reported rather than in the physics,
but it is the kind of defect that matters most in a piece of work whose entire
argument is the size of the gap between two columns.

## 5.3 Elevation: the ring is low, but not only low

The commonest objection to these results is that a sun-synchronous ring is seen
nearly edge-on from the ground, so the satellites sit on the horizon and leave
the sky overhead alone. The first half is right.

Whole sky, 37.2 N, dark site, each model at its own peak:

| | equinox, no mitigation | equinox, optimistic | solstice, no mitigation | solstice, optimistic |
|---|---|---|---|---|
| median elevation | 16.1 deg | 40.0 deg | 19.2 deg | 40.6 deg |
| above 30 deg | 18.6% (7,020) | 84.5% (1,185) | 26.3% (16,369) | 77.9% (10,705) |
| above 60 deg | 1.6% (620) | 7.8% (109) | 4.2% (2,605) | 17.2% (2,366) |
| highest | 83.3 deg | 69.6 deg | 89.6 deg | 89.3 deg |

Reproduce with `elevation.py`.

They do pile up low, and the median is only about 15 to 20 degrees. But the
distribution has a long tail, roughly a fifth to a quarter are more than 30
degrees up, and near the December solstice the ring reaches the zenith. This is
also why `pano.py` renders to 90 degrees rather than the 80 used earlier: at the
solstice there is no hole at the top of the sky to leave out.

The counter-intuitive column is the optimistic one. **The better the
mitigation, the higher the survivors sit.** A faint satellite only clears the
naked-eye threshold when it is close, and close means overhead, since both
range and atmospheric extinction punish the low ones. So the optimistic case is
almost entirely a high-sky population, median 40 degrees, with essentially
nothing below 10. If mitigation works, what remains is not a glow around the
horizon that you can look away from. It is directly above you, and there is
less of it.

# Revision 6, 4 December 2026: array orientation

A third calculation, beside the two reference cases and changing neither:
flat-plate solar arrays under four attitude laws, with visible count against
orbit-average power. Model, validation and results are in ORIENTATION.md. No
number above this line changes.

New assumptions it introduces, all stated there with their provenance:

- array area 600 m2 as one flat plate, black back, diffuse albedo of the cell
  side swept over 0.02 to 0.20, 5% specular with a 1 degree lobe;
- everything that is not the array front taken to be the mitigated reference
  case, whatever the array attitude;
- "night side" means the Sun more than 6 degrees below the horizon;
- solar magnitude -26.74 in the plate model, against -26.77 in `lsm.py`.
- glints aimed on purpose (ORIENTATION.md section 6): the array normal set to
  bisect the directions to the Sun and to one observer, at the instant
  computed, with no limit on slew rate or pointing accuracy.

The array optics are not validated. The Starlink Gen2 Mini photometry tests
the geometry of hiding an array, not how bright an exposed one is.

# Revision 7, 4 December 2026: the August 2026 AI1 design

SpaceX has shown two sets of AI1 dimensions. The video on its
[Starmind page](https://www.spacex.com/spacexsi/starmind) gives one; the text of
the same page gives a larger one. Reporting dates the first to the presentation
of June 2026 and the second to a revision of August 2026 (for example
[optimusk.blog](https://optimusk.blog/blog/starmind-satellite-specs/)). SpaceX's
page carries no dates. This repository used the first set through Revision 6.
It now uses the second.

| | June design (video) | August design (page text) |
|---|---|---|
| wingspan | 70 m | 75 m |
| deployed height | 20 m | 30 m |
| radiator | 110 m2 | 160 m2 |
| solar array | 150 kW | 210 kW |
| array area at the stated 250 W/m2 | 600 m2 | 840 m2 |
| total used for the mitigated case | 710 m2 | 1,000 m2 |
| ratio to Gen2 Mini (116.03 m2) | 6.12 | 8.62 |
| mitigated case brighter than the Mini by | 1.97 mag | 2.34 mag |

`assets/Starmind-AI1-satellite.png` is the June design.

## 7.1 What changed

The mitigated case is 0.37 magnitude brighter at every geometry
(`lsm.AI1_AREA`, and the same constant in `docs/physics.js`). The flat-plate
array in ORIENTATION.md is 840 m2 where it was 600.

Blacksburg, dark sky, whole sky, each case at its own peak:

| mitigated case | Revisions 3 to 6 | now |
|---|---|---|
| September equinox, the realization used throughout | 1,401 | 3,576 |
| the same, mean and standard deviation over five realizations | 1,186, 349 | 3,288, 486 |
| December solstice | 13,745 | 18,779 |
| the same, over five realizations | 14,000, 3% | 19,170, 563 |
| visible at the equinox, minutes after sunset | 62 to 106 | 58 to 118 |
| zero at this latitude | 13 April to 30 August | 25 April to 16 August |
| plane spread of +/- 30 degrees, equinox and solstice | 5,600 and 8,300 | 7,900 and 11,000 |
| median elevation, equinox and solstice | 40.0 and 40.6 deg | 35.9 and 38.0 deg |
| at sunset with a flat V < 6 (`counts.py`) | 11,518 | 16,083 |
| the same, per 0.1 mag of systematic error | 1,255, 10.9% | 1,538, 9.6% |

The 0.37 magnitude is itself a brightness error of the kind `sensitivity.py`
measures, and the result is what that script said it would be: the mitigated
count is steep in magnitude because its satellites sit at the naked-eye limit.

## 7.2 What did not change

- The unmitigated case. zeta = 0.2 x 800 m2 is Boley, Lawler & Rein's, and the
  case is theirs. With 0.2 x 1,000 m2 it would rise by 4 to 7% at the September
  equinox and 1 to 2% at the December solstice (flat V < 6, 30 to 90 minutes
  after sunset). Not applied.
- The constellation, the sky model, the star counts.
- The geometry in ORIENTATION.md section 4: power under each attitude law, and
  who sees the sunlit face of an array.
- `validate_web.py`: the browser version matches the Python in all 25 cases.

## 7.3 Claims that this reverses or weakens

**"At the equinox the mitigated case stays below the stars."** In the README,
the FAQ, the evening figure, and in what I have said in public. With the August
design the equinox peak of about 3,600 compares with 2,376 stars at that moment
and 2,565 in full darkness, and it is above the star count from 64 to 89
minutes after sunset. With the scatter between realizations it is fairer to say
the two are comparable. From the September equinox to the March equinox the
optimistic case is level with the stars or above them.

**"Good to about one significant figure" (5.2).** The scatter between
realizations at the equinox is now 15% of the mean where it was 29%. More of
the population clears the threshold, so plane placement matters less. Two
significant figures at most.

**The plane spread (5.1).** Across the filed range of spreads the mitigated
equinox count now moves by a factor of 3.0, where it was 12. The solstice is
5.8 times the equinox at +/- 10 degrees, where it was 12, and 1.4 times at
+/- 30. The summary range of "roughly 500 to roughly 15,000" becomes roughly
2,600 to roughly 21,000 between an equinox and the December solstice.

**Boley et al.'s conventions.** The README and FAQ said that under their
conventions (above 10 degrees, V < 5, Sun at least 6 degrees down) the
mitigated case is zero at every epoch. `counts_twilight.py` did not print that
even with the June design: it gave 725 at 38 minutes, falling to zero by 60.
The V = 5.37 quoted as the brightest mitigated satellite was the brightest at
the 68-minute peak, not at every epoch. With the August design the script
gives 1,759 at 38 minutes, 15 at 68 and zero from 75. The text now says what
the script prints.

## 7.4 What predates this revision

The video (its overlay reads 334 in view and 1,405 over the whole sky for the
mitigated case), the news coverage listed in the README, and my posts before
this date were all computed with the June design. They are not withdrawn. They
answer the question for a 710 m2 spacecraft.

## 7.5 The radiator and the body as surfaces of their own

`surfaces.py`, reported in ORIENTATION.md section 7. A sensitivity; it feeds
nothing else and changes neither reference case. Its assumptions:

- attitude from SpaceX's drawings and video stills: arrays facing the Sun,
  wingspan along the orbit, radiator at right angles to the wingspan and
  edge-on to the Sun. The renderings are credited "Animated by Grok", so the
  surface finishes in them are not evidence;
- radiator 160 m2 per face, flat, diffuse, albedo 0.1, 0.5 or 0.9;
- lit by the sunlit Earth (a uniform diffuse sphere of albedo 0.30, no
  atmosphere), and by the Sun at sin(eps) of full sunlight on one face if the
  radiator is turned eps off edge-on. eps is 0, 2 or 5 degrees, the same for
  every satellite, half of them turned each way;
- the body as a diffuse sphere of albedo times cross-section 1 or 5 m2;
- no mirror-like finish, and no shadowing between radiator and arrays.

## 7.6 Smaller things found on the way

- `figure_evening.py` still counted stars from the synthetic sky of `stars.py`
  (2,831 once dark), which section 4.4 retired for the table. It now counts
  the real stars, as the table does (about 2,600). Only the dashed star curve
  moved. With the mitigated curve now crossing it, the two had to agree.
- ORIENTATION.md said no satellite in the count run had a mirror term brighter
  than V = -4. With the larger array one geometry reaches -4.0: Sun-pointing
  arrays within about a degree of the point opposite the Sun, low in the east
  in bright twilight at the December solstice.
- Earthshine on the array backs matters more than it did. Under terminator
  tracking a back of albedo 0.20 nearly doubles the September count, where it
  added about a quarter with the June design. The mitigated count is steep in
  brightness, and this is the same effect.

# Revision 8, 5 December 2026: the other 500,000

Everything above models the sun-synchronous groups of Table 1 (groups 2, 4
and 6), 500,000 satellites. This revision adds groups 1, 3 and 5, the shells
near 30 degrees inclination, and makes the whole filing the default in the
interactive version. Nothing about the sun-synchronous half changes: its
layout, its counts and every table above are as they were.

## 8.1 How the shells are built (`lsm.build_i30`)

| group | altitude | inclination | shells | planes per shell | satellites per plane | maximum |
|---|---|---|---|---|---|---|
| 1 | 550-568 km | 26-32 | 10 | 30 | 333 | 99,900 |
| 3 | 686-718 km | 30 | 25 | 30 | 333 | 249,750 |
| 5 | 946-978 km | 30 | 25 | 30 | 333 | 249,750 |

From the filing:
- altitudes;
- inclinations;
- shells, planes and satellites per plane.

Assumptions, not from the filing:
- **How the cap is shared.** The group maximums add to 1,198,120 and the
  total is capped at 1,000,000. Every group is taken in proportion: 499,716 for
  the sun-synchronous half, 500,284 for the shells. Both are rounded to 500,000.
  The layout has 278 satellites per plane; each half is scaled to stand for
  exactly 500,000, so the halves add to 1,000,000. SpaceX could fill the groups
  in any other proportion under the cap.
- **Group 1's inclinations.** The filing gives the range 26 to 32 degrees.
  They are spread evenly over the ten shells, lowest shell least inclined.
- **Node placement.** The 30 planes of a shell are evenly spaced in node. Each
  shell's starting node is random. These orbits are not sun-synchronous: J2
  turns their nodes through every local time in weeks, at a rate that differs
  by altitude, so the shells' relative phase at any epoch is arbitrary.
- **Positions within a plane.** Spaced and jittered as in `build_sso`.
- **The satellite.** The same AI1 design and the same two brightness cases as
  the ring. The filing does not say the shells carry a different spacecraft.

Sampling: five layouts (seeds) agree to about 1% in both cases, at every
time tested. The ring's mitigated count varies 15% between layouts (section
5.2). The shells have 1,800 planes; the ring has 108.

## 8.2 What it changes

Blacksburg, dark site, whole sky, each case at its peak:

| | ring alone | whole filing |
|---|---|---|
| September equinox, unmitigated | 37,798 | 53,081 |
| September equinox, mitigated | 3,572 | 6,960 |
| December solstice, unmitigated | 62,272 | 78,172 |
| December solstice, mitigated | 18,779 | 21,779 |
| June solstice, unmitigated | 759 | 15,651 |
| June solstice, mitigated | 0 | 4,529 |
| mitigated case visible, equinox | 58 to 118 min | 50 to 162 min |
| months with no mitigated satellite | late April to mid-August | none |
| Boley conventions (above 10 deg, V < 5), mitigated, 68 min, equinox | 0 | 1,425 |

The ring's figures here are the README's, unchanged.

- **Latitude.** The shells matter from the equator to about 40 degrees. They
  add little at 45, a few thousand unmitigated at 51.5 and nothing mitigated,
  and nothing at 60. No shell orbit passes beyond 32 degrees of latitude. The
  README has the table (`counts_full.py peaks`).
- **Brightness per satellite.** In the mitigated case the shells' visible
  satellites are front-lit: median phase angle 41 to 49 degrees at
  Blacksburg's equinox peak, against 113 to 122 for the ring. Brightest 3.2
  against 5.0. The Lambertian case depends far less on phase angle, so the
  shells add about 40% to the unmitigated count there, and roughly double the
  mitigated one.
- **Season.** The shells are lit from in front in every season. They fill the
  evenings that the ring's eclipse season and phase angles leave empty.

## 8.3 Claims that this weakens

- **"The counts are a floor because the 30 degree shells are left out."** That
  holds for the ring tables. They remain the published reference and are
  labeled as the ring alone. It no longer describes the interactive version,
  which shows the whole filing by default.
- **The quiet season.** "The mitigated case falls to zero between about 25
  April and 16 August" (README) is true of the ring alone, not of the filing.
- **"Six times its equinox value at the solstice."** For the whole filing the
  mitigated peak rises about threefold from the equinox to the December
  solstice at Blacksburg (6,960 to 21,779). The ring alone, at this spread,
  rises about fivefold.

## 8.4 The interactive version

- **Data file.** `docs/data.js` carries the shells as variant `i30`, appended
  after everything else, so no earlier offset moves. Its jitter LSB is 2e-6
  rad, a reconstruction error of 1e-6 rad, or 7 m. The bytes before it are
  the earlier export's, kept verbatim: a re-export here differed from them in
  28 bytes, last-bit differences in the plane vectors, so the published ring
  is the same layout to the bit. The file grows from 2.9 to 4.4 MB.
- **The satellites menu.** It gains 1,000,000, the default. 500,000 or fewer
  is the ring alone, as before, and links made before this revision carry
  n=500000, so they open on the ring with the numbers they showed. The plane
  spread applies to the ring only.
- **Counts.** The counts table gives the whole sky and the view. A line under
  it splits the whole-sky count between the ring and the shells.
- **Validation.** `validate_web.py` adds nine full-filing cases, 34 in all. It
  checks the total and the shells' share against the Python. The largest
  disagreement is 1 satellite, a tie at the limit.
- **Speed.** Under Node an instant takes about 60% longer than the ring alone (18 ms against 11 ms). The
  night curve and the year strip at Blacksburg finish in about 4 seconds in
  desktop Chromium and in an emulated iPhone 13.

- **Clicking a case.** The two rows of the counts table and the two curve
  labels under the night chart switch between the cases, as the buttons do.

# Revision 9, 6 December 2026: Earth's shadow fades by the end of civil twilight

The anti-solar sky (`skymodel.brightness`, `colour`; `physics.skyAt` and the
sky shader in the app) darkens below the top of Earth's shadow and brightens
in a pink band, the Belt of Venus, just above it. Section 4.2 made both fade
with the same factor as the glow toward the Sun, which reaches zero with the
Sun 18 degrees down. That left them too strong for too long. The shadow's top
rises about 2 degrees for every degree the Sun sinks, so with the Sun 9 to 13
degrees down the model drew a pink arch 20 to 30 degrees up in the east. In
photographs the shadow's edge spreads and is lost against the darkening sky
by the end of civil twilight. Both terms now fade linearly from full strength
at sunset to zero with the Sun 6 degrees down (`shadow_fade`). The 6 degrees
is a judgment from photographs and descriptions, like the rest of the shape of
this model; only the zenith brightness is tied to measurements.

**Effect on published results: none.** The whole-sky counts take the sky
brightness at the zenith from `twilight.py` and never used this model;
`validate_web.py` still agrees on all 34 cases. What changes is the picture,
and the "in this view" counts when looking away from the Sun. Blacksburg,
December 21, looking east at 25 degrees up with a 100-degree field, 70 minutes
after sunset: satellites 8,152 before and 8,148 after, stars 192 and 182 (a
little fewer, because the region under the shadow's top is no longer darker
than the rest of the sky). Videos rendered facing northwest, toward the Sun's
side, change by less than 0.3 percent, as in section 4.2.

# Revision 10, 6 December 2026: glints on by default, and arrays tilted toward the ground

**Defaults.** The app now opens with glints on: a 1 degree pointing error and
the 1 degree lobe ("slightly wavy"). Until now they were off. Nothing published
gives a Starlink array's pointing error or the width of its mirror reflection;
1 degree is typical of sun-tracking arrays, and the 1 degree lobe dims a flash
by 3.6 magnitudes from a perfect flat mirror, the same shortfall as the one
measured Starlink mirror surface, the V1.5 chassis on the beam (Mallama & Cole
2024: about -5 at 1,000 km, against -8.6 for a perfect mirror of its 3.64 m2
nadir face). ORIENTATION.md, section 6, gives the sources. Links made before
this revision with glints off carry no g= and now open with them on; links
written from now on carry g=-1 when they are off.

**A tilted attitude.** Jangid et al. (2026) offset the array normal 20 degrees
from the Sun toward nadir, as common practice. The app has it as a choice
("Arrays aimed"): each satellite's nominal normal is the Sun's direction turned
20 degrees toward its own nadir, and the pointing error is taken about that
normal. ORIENTATION.md, section 6, tabulates the flashes at Blacksburg and at
52 N for both attitudes: the tilt moves glints into the equinox nights and
makes December's brighter and more frequent, and gives none at the June
solstice in the north.

**Effect on published results: none.** Glints are drawn on top of the
satellites; the counts in the table, the night curve and the year strip are
the two diffuse models', as before. `validate_web.py` does not involve glints.
An instant with glints on takes about 20% longer under Node (40 ms against
34 ms for the full filing).

# Revision 11, 6 December 2026: smoother play at a million satellites

The page now does its heavy arithmetic in a background thread (`docs/worker.js`,
running the same `physics.js`): the night curve, the year strip, and each
instant while the sky plays. Between instants the drawing moves every satellite
along its own velocity, so the sky stays smooth while the next instant is
computed. Where a background thread cannot start (a page opened from a file),
the page does the same work itself, in small pieces.

**Effect on published results: none.** The counts, the night curve and the year
strip are identical, digit for digit, with and without the background thread
(five places and dates compared, including the full filing and glints with the
tilt), and `validate_web.py` still finds 0 mismatches against the Python.
Measured in a headless browser: the page was busy 2,753 ms of its first 3
seconds while the charts were computed, now 258 ms; while playing at 10x, 1,887
ms of page arithmetic per 4 seconds, now 68 ms.

# Revision 12, 12 December 2026: the mitigated case measured on Starlink V3 as well

Mallama, Cole, McNaught & Harrington (2026, "The Brightness of Starlink Version 3
Satellites", arXiv:2612.15623) published 118 magnitudes of the first Starlink V3
satellites. The mitigated case can now be scaled from them instead of from Gen2
Mini. **Gen2 Mini (2023) stays the default, and nothing published before this
revision changes**: every table above, the README's and the FAQ's are as they
were, and so is everything the page shows unless V3 is chosen. The new results
are given here beside the old ones.

## 12.1 Why V3

SpaceX has said that AI1 uses scaled-up Starlink V3 solar technology (the Starmind
interview of 9 July 2026, at about 2:05 to 2:40, where Musk confirms that much of it
was developed for V3), and its June 2026 prospectus (p. 84) says the AI compute
satellites will be capable of optimization for brightness mitigation. That makes V3
the more relevant measurement. It does not make it a prediction: SpaceX has not said
that AI1 will have V3's optical properties or its attitude control, and AI1 is
nearly four times V3's area, in another shape.

## 12.2 The two empirical models

| | Gen2 Mini (2023) | Starlink V3 (2026) |
|---|---|---|
| source | Mallama et al. 2023, arXiv:2306.06657, Fig. 5 | Mallama et al. 2026, arXiv:2612.15623, Fig. 5 |
| phase function V_1000 | 2.630 + 0.1065 phi - 0.0005167 phi^2 | 5.68 + 0.0336 phi - 2.41e-4 phi^2 |
| area | 116.03 m2 | 274.22 m2 (two 20.2 x 6.36 m arrays, 6.4 x 2.7 m bus) |
| scaled to AI1's 1,000 m2 | 2.34 mag brighter | 1.40 mag brighter |
| phase angles measured | about 25 to 127 deg (read from their Fig. 5) | 11 to 138 deg |
| observations | mitigation mode, on station | 118, mitigation mode (verified by SpaceX), at 323 to 353 km |

AI1 is the August 2026 design (Revision 7): 840 m2 of array (210 kW at 250 W/m2)
and a 160 m2 radiator.

**Two Gen2 Mini means, kept apart.** The 2026 paper compares V3 with "our most
current and robust 1000-km mean magnitude for V2 internet satellites", 7.35, from the
authors' website. The 2023 paper's mitigated mean is 7.87 +/- 0.09 (its Table 2; Revision 3
calls it the mean "over all observations", but it is the mean of the mitigated
ones, and 5.52 is the mean of all). The page uses neither mean: it uses the 2023
fitted phase function, unchanged. Scaled to 1,000 m2:

| | mean at 1,000 km | scaled to AI1 |
|---|---|---|
| Gen2 Mini, 2026 website mean | 7.35 | 5.01 |
| Gen2 Mini, 2023 paper, mitigated | 7.87 | 5.53 |
| V3, 2026 paper, all 118 | 6.42 | 5.02 |

So on the authors' current means, brightness scales with area from Mini to V3, as
their paper says. Per unit area the two phase functions differ all the same
(AI1 scaled, at 1,000 km):

| phase angle | Gen2 Mini | V3 | V3 minus Mini |
|---|---|---|---|
| 20 deg | 2.21 | 4.85 | +2.64 |
| 40 | 3.72 | 5.23 | +1.51 |
| 60 | 4.82 | 5.42 | +0.60 |
| 80 | 5.50 | 5.42 | -0.08 |
| 100 | 5.77 | 5.23 | -0.55 |
| 120 | 5.63 | 4.84 | -0.79 |
| 138 | 5.15 | 4.32 | -0.83 |

V3 is much fainter with the Sun behind the observer and somewhat brighter side-lit
and back-lit. The coefficients are the paper's; a least-squares fit to its
appendix (phase angles computed from each observation's elevation, azimuth, height
and the Sun's position) gives 5.689, 0.03368, -2.41e-4, mean 6.42 and standard
deviation 0.52 at 1,000 km, as the paper reports. The residuals about the fit
have a standard deviation of 0.42 mag.

**The Gen2 Mini sample** (their Fig. 5). About 60 magnitudes from 25 to 126
degrees, six of them below 60 degrees and one below 38. The steep brightening of
its fit toward small phase angles rests on those six points; the one at 25
degrees is a magnitude fainter than the fit there.

**The V3 sample.** 26 satellites from one launch, in 30.5 degree orbits, seen from
36 deg N and 32 deg S, so never overhead: median elevation 34 degrees. Phase angles:
9 below 30 deg, 9 from 30 to 60, 18 from 60 to 90, 46 from 90 to 120, 36 above 120.
The low-phase end of the fit rests on few points. A single measurement is good to
0.4 mag (video) or 0.2 (visual).

## 12.3 Through the year

37.2 deg N, dark site, whole sky, each case at its own evening peak, as
`seasonal.py` computes it (`python3 seasonal.py 37.2 full v3`; `ring v3` for the
ring). The Gen2 Mini columns are the README's, digit for digit; the
unmitigated case does not depend on the choice. Computed with the page's
`physics.js`, which `validate_web.py` holds to the Python; the whole-filing V3
column matches `seasonal.py` run directly. "Beyond"
is how many of the mitigated satellites at that peak are at phase angles outside
the model's measurements, where its parabola is extrapolated.

The whole filing:

| date | Gen2 Mini | V3 | V3 / Mini | V3 beyond its measured range | Gen2 Mini visible | V3 visible |
|---|---|---|---|---|---|---|
| Jan | 19,422 | 29,675 | 1.53 | 5,530 (19%) | 50 to 172 min | 60 to 198 min |
| Feb | 13,442 | 23,346 | 1.74 | 3,788 (16%) | 48 to 164 min | 58 to 174 min |
| Mar equinox | 6,928 | 16,062 | 2.32 | 4,672 (29%) | 50 to 164 min | 56 to 164 min |
| Apr 20 | 3,959 | 7,500 | 1.89 | 3,885 (52%) | 48 to 174 min | 64 to 166 min |
| May 21 | 4,255 | 2,726 | 0.64 | 59 (2%) | 54 to 196 min | 72 to 182 min |
| Jun solstice | 4,529 | 2,607 | 0.58 | 23 (1%) | 56 to 210 min | 76 to 194 min |
| Jul 22 | 4,250 | 2,740 | 0.64 | 60 (2%) | 54 to 196 min | 72 to 182 min |
| Aug 22 | 3,995 | 7,660 | 1.92 | 3,974 (52%) | 48 to 174 min | 62 to 166 min |
| Sep equinox | 6,983 | 16,168 | 2.32 | 4,682 (29%) | 50 to 162 min | 56 to 164 min |
| Oct | 13,909 | 23,881 | 1.72 | 4,097 (17%) | 48 to 164 min | 58 to 176 min |
| Nov | 19,709 | 29,849 | 1.51 | 5,491 (18%) | 50 to 172 min | 60 to 198 min |
| Dec solstice | 21,779 | 29,983 | 1.38 | 4,510 (15%) | 52 to 182 min | 62 to 208 min |

The ring alone (500,000, +/- 10 deg spread):

| date | Gen2 Mini | V3 | V3 / Mini | V3 beyond its measured range | Gen2 Mini visible | V3 visible |
|---|---|---|---|---|---|---|
| Jan | 16,438 | 24,494 | 1.49 | 4,287 (18%) | 50 to 172 min | 60 to 198 min |
| Feb | 10,309 | 19,555 | 1.90 | 3,379 (17%) | 48 to 144 min | 58 to 174 min |
| Mar equinox | 3,514 | 13,190 | 3.75 | 4,668 (35%) | 58 to 116 min | 56 to 148 min |
| Apr 20 | 144 | 4,743 | 32.72 | 3,836 (81%) | 74 to 92 min | 64 to 120 min |
| May 21 | 0 | 104 | - | 104 (100%) | none | 82 to 98 min |
| Jun solstice | 0 | 0 | - | - | none | none |
| Jul 22 | 0 | 176 | - | 176 (100%) | none | 80 to 98 min |
| Aug 22 | 195 | 4,936 | 25.19 | 3,598 (73%) | 72 to 92 min | 62 to 120 min |
| Sep equinox | 3,576 | 13,279 | 3.71 | 4,678 (35%) | 58 to 116 min | 56 to 148 min |
| Oct | 10,806 | 20,041 | 1.85 | 3,622 (18%) | 48 to 146 min | 58 to 176 min |
| Nov | 16,690 | 24,625 | 1.48 | 4,192 (17%) | 50 to 172 min | 60 to 198 min |
| Dec solstice | 18,779 | 24,591 | 1.31 | 2,877 (12%) | 52 to 182 min | 62 to 208 min |

- **The season matters differently.** With V3 the mitigated peak is higher from
  August to April, by 1.4 to 2.3 times, and lower from May to July, by about
  0.6 times. Its swing through the year is wider: 2,607 to 29,983 for the whole
  filing (11.5 to 1), against 3,959 to 21,779 (5.5 to 1) with Gen2 Mini. It is
  also visible later into the night in winter and for less of it in summer.
- **Why.** In May to July the satellites visible at the peak are the shells',
  front-lit (Revision 8): 41% of the Gen2 Mini count is below its lowest measured
  phase angle, where its fit is brightest, and V3 is more than 2 magnitudes fainter
  there per unit area. From August to April most of V3's count is the ring's,
  side- and back-lit, where V3 is brighter.
- **Extrapolation.** With V3 almost none of the shells' summer count is
  extrapolated (1 to 2%, below 11 degrees), but from August to April 15 to 52% of
  the whole-filing count, and most of the ring's in April and August, is beyond
  138 degrees, where both parabolas keep brightening. Counting only satellites
  inside each model's measured range, V3 is still above Gen2 Mini at the March
  equinox: 11,390 against 5,496.
- **How much the extrapolation matters.** Holding each fit at its end value
  outside its measured range, instead of extrapolating, lowers the whole-filing
  peaks by 0 to 11% in most months and by about a fifth for V3 in April and
  August (V3: 6% in January, 11% in March, 23% in April, 20% in August, 4% in
  December, none in May to July; Gen2 Mini: 4%, 9%, 4%, 5%, 5%, none). The
  comparison stands: March 14,233 against 6,291, June 2,607 against 4,529,
  December 28,764 against 20,698. For the ring alone it removes Gen2
  Mini's few satellites of April and August and V3's of May and July. The page and the tables
  extrapolate, as every published Gen2 Mini number does.
- **The ring's quiet season** (README) nearly survives with V3: 104 and
  176 satellites on 21 May and 22 July, none on 21 June, all of them beyond 138
  degrees.

## 12.4 What neither model is

Neither is a prediction of AI1's brightness, and the page says so where the choice
is made. Each is one satellite's measured mitigation, scaled by area to a
spacecraft of another size and shape, with its arrays held to the Sun. AI1's
coatings, its attitude in twilight and its radiator are not known. Both samples
are small and both fits are parabolas, extrapolated outside the measurements.

## 12.5 The interactive version

- **The choice.** Under "Brightness model", "Optimistic mitigation scales the
  measured brightness of: Gen2 Mini (2023) | Starlink V3 (2026)". Gen2 Mini is
  the default. Choosing one also shows the optimistic case. A link carries the choice (`e=mini23` or `e=v3`); links made
  before this revision have no `e` and open with Gen2 Mini, as they were made.
- **Shown on the sky.** The counts chip on the sky, which appears in screen
  recordings, reads "in this view · optimistic mitigation, as Starlink V3 (2026)"
  (or Gen2 Mini, or "no mitigation"). The counts table names the model under
  "Optimistic mitigation", and the night curve and year strip label the line
  "(Gen2 Mini)" or "(V3)".
- **Recomputed.** The counts, the night curve, the evening, morning and overnight
  buttons, and the year strip with its peaks and lows all follow the choice.
- **Extrapolation.** Under the counts, when the optimistic case is shown: how
  many of the visible mitigated satellites are at phase angles outside the
  model's measured range.
- **Validation.** `validate_web.py` checks V3 too (whole sky, drawn, ring
  azimuth, shells) on all 34 cases: 0 mismatches, and the no-mitigation count
  is the same with either choice. In a headless browser the default (Gen2 Mini)
  gives the same counts, in view and whole sky, and the same year-strip peaks
  and lows as the released page, at three places and dates.

# Revision 13, 13 December 2026: today's Starlink beside it, and brighter than magnitude 7

Two additions, both for comparison. Nothing published changes: the Starmind
counts are computed exactly as before, the bytes of `docs/data.js` before the
new variant are as they were, and the default page gives the released numbers.

## 13.1 Today's Starlink

`starlink_today.py` turns the CelesTrak element set for the Starlink group into
`starlink_shells.csv`, and `lsm.build_starlink` turns that into a constellation
in the same form as the Starmind shells (variant "sl" in `docs/data.js`).

- **What is in it.** All 11,154 satellites in the element set (epochs 19
  November to 13 December 2026, nearly all 12 December), counting those still
  raising their orbits or coming down, since they are up there and can be seen.

  | inclination | satellites | main shell |
  |---|---|---|
  | 30.5 deg | 51 | 345 km (the first V3s) |
  | 43 deg | 3,596 | 480 km |
  | 53 deg | 5,017 | 465 km |
  | 70 deg | 976 | 475 km |
  | 97 deg | 1,514 | 465 km |

  The other 2,042 are elsewhere: 878 near 350 km at 43, 53 and 70 degrees, the
  rest spread from 170 to 530 km.
- **How it is built.** Each inclination is cut into 10 km altitude bands, and
  each band is a shell. Shells at 30.5 to 70 degrees drift through every local
  time in weeks, so their planes are spread evenly in node with a random start,
  about 20 satellites to a plane, as for the Starmind shells near 30 degrees
  (Revision 8). The 97 degree satellites are sun-synchronous (97.28 degrees at
  465 km, where exact is 97.27), so their planes keep their local times: each
  band is split by the local time of the ascending node, in half-hour bins from
  the elements. Their nodes sit mostly at 05:00 to 10:00 and 17:00 to 22:00.
- **Brightness.** Every satellite gets the Gen2 Mini measurements (Mallama et
  al. 2023) at the Mini's own size, with no scaling. The Mini is the type SpaceX
  has launched since 2023: 7,282 of the 11,154 were launched in 2024 to 2026 and
  2,092 before 2023 (from the international designators). The older V1.0 and
  V1.5 satellites and the 51 V3s are drawn as Minis too; the V3s are brighter
  (Revision 12), and the authors' mean for V1.0 is about 1.5 magnitudes brighter
  than for V2.
- **What it is not.** The app has no longitude or clock time, so like the
  Starmind sky this stands for a latitude, date and sun time, not tonight's
  passes over a place.
- **Precision.** The counts are small, so the layout matters: eight random
  layouts at 37.2 deg N give 17 +/- 4 visible at the December evening peak, 19
  +/- 2 in June and 18 +/- 3 at the September equinox. Read them as "about 20".

Evening peaks, whole sky, dark site, each at its own peak (the year strip):

| | 37.2 deg N: today's Starlink | Starmind, optimistic (Gen2 Mini) | Starmind, no mitigation | 51.5 deg N: today's Starlink | Starmind, optimistic |
|---|---|---|---|---|---|
| March equinox | 21 | 6,928 | 52,880 | 25 | 3,982 |
| June solstice | 18 | 4,529 | 15,651 | 18 | 0 |
| September equinox | 21 | 6,983 | 53,100 | 25 | 4,073 |
| December solstice | 21 | 21,779 | 78,172 | 20 | 17,692 |

At 37.2 deg N the optimistic Starmind sky has 200 to 1,100 times as many
visible satellites as today's Starlink at the evening peak; with no mitigation,
about 3,700 times in December. At 51.5 deg N from April to August it has none,
while today's Starlink still shows about 20. It is geometry: what counts is
whether the satellites pass overhead while the sky is dark. On 21 June at
51.5 deg N, three hours after sunset (Sun 14 degrees down, limit 6.2):

| | above the horizon | sunlit | elevation | range | brightest | visible |
|---|---|---|---|---|---|---|
| Starmind ring | 6,906 | 6,906 | 1 deg | 3,500 km | 8.6 | 0 |
| Starmind shells | 9,494 | 602 | 2 deg | 3,500 km | 8.2 | 0 |
| today's Starlink | 420 | 257 | 9 deg, to 36 | 700 to 2,300 km | 4.4 | 14 |

(Elevation and range are medians of the sunlit ones; for Starlink, the 10th to
90th percentile of range.)

- **The ring is overhead at the wrong hour.** A dawn-dusk orbit passes over an
  observer near 6 am and 6 pm sun time. In a London June that is daylight:
  sunset is after 8 pm. By dark the Earth has turned the observer away from
  the ring, which is then within a few degrees of the horizon and 3,000 km or
  more away. On 21 December sunset is before 4 pm, the ring passes high in a
  dark sky (a tenth of its sunlit satellites above 46 degrees, a tenth within
  1,100 km), and 8,541 are visible 90 minutes after sunset.
- **The shells do not come that far north.** At 26 to 32 degrees inclination
  they stay south of latitude 32, so from London the nearest is some 20
  degrees of latitude away: about 6 degrees above the horizon at 700 km, 12 at
  978 km, at best. Most are in Earth's shadow. Starlink's own 30.5 degree
  satellites are as low from there.
- **Starlink passes overhead and stays lit.** Its 53 degree shell turns at
  almost London's latitude, so satellites pass high and near. In June the Sun
  is never more than 15 degrees below London's horizon, which puts the top of
  Earth's shadow overhead at about 225 km; satellites at 465 km are sunlit all
  night.

This is the optimistic case only: with no mitigation about 1,200 Starmind
satellites are visible there at the June peak. One layout, one date
(`lsm.build_full`, `lsm.build_starlink`). Where the shells do pass overhead, to
about 40 degrees latitude, they behave as Starlink's drifting shells do: at
37.2 deg N in June all 4,529 of the optimistic count are the shells'.

## 13.2 Brighter than magnitude 7

(Superseded by Revision 14, section 14.1: the limit scales with altitude, and
the column now applies that.)

The International Astronomical Union recommends that satellites be no brighter
than magnitude 7 for the protection of astronomical research (IAU 2024; Mallama
et al. 2026 give the limit for altitudes up to 550 km). The counts table now has
a column for it: satellites above the horizon, sunlit, brighter than V = 7,
whatever the sky's brightness, since a telescope records them where the eye
cannot. The app shows a dash while the Sun is up. At 37.2 deg N on 21
December, 90 minutes after sunset: today's Starlink 26, Starmind 34,380
(optimistic) and 80,096 (no mitigation). The limit is stated for satellites up to 550 km; most of
the Starmind satellites are higher, and the column applies 7 to all of them.

## 13.3 The charts

The night curve and the year strip draw today's Starlink, and the measured
model not chosen as a thin dotted line beside the one chosen (Revision 12), so
the spread between Gen2 Mini and V3 is in view without switching.

## 13.4 The interactive version

- **Three cases on the sky.** "Satellites on the sky: Today's Starlink | No
  mitigation | Optimistic mitigation". Which Starmind case shows first is still
  chosen at random; today's Starlink is never the first. Links keep the choice
  (`m=sl`). Glints are drawn for the Starmind arrays only.
- **Counts table.** A row for today's Starlink and a column for brighter than 7.
- **Data.** Variant "sl", 11,151 satellites in 174 shells standing for 11,154,
  appended to `docs/data.js` by `export_web_data.py --append-starlink`, which
  leaves every byte before it as it was (checked); the file grows by 67 kB.
- **Validation.** `validate_web.py` now also checks today's Starlink (whole sky
  and drawn), the counts brighter than 7 for all three, and that the measured
  model counted alongside equals its own evaluation: 34 cases, 0 mismatches.

# Revision 14, 14 December 2026: the IAU limit scales with altitude, and three corrections

Prompted by an independent physical model of the spacecraft posted on X, which
drew the IAU limit at 7.3 for 725 km, and by reading the IAU's own documents.
The visible counts, the curves and the year strip do not change. One column
does.

## 14.1 The IAU limit, as the IAU states it

Sources: IAU Centre for the Protection of the Dark and Quiet Sky from Satellite
Constellation Interference (CPS) and 40 co-authors, 2024, "Call to Protect the
Dark and Quiet Sky from Harmful Interference by Satellite Constellations",
arXiv:2412.08244, Box 1; and the CPS's Consolidated Recommendations.

- For LEO satellites in operational orbit: V fainter than 7.0 up to 550 km, and
  fainter than 7.0 + 2.5 log10(altitude / 550 km) above. Separately, satellites
  "should never be visible to the naked eye".
- The altitude term is there because a higher satellite, though fainter,
  crosses a telescope's field more slowly.
- The limit comes from Rubin Observatory: trails faint enough that their
  cross-talk in its camera can be calibrated, "assumed to satisfy most other
  telescopes' constraints". The table gives a tolerance of 0.25 mag.
- Mallama & Cole (2025, arXiv:2507.00107) call these the research limit and
  the aesthetic reference (magnitude 6), and compare each constellation's mean
  observed magnitude with them.

For the Starmind shells the limit is 7.03 at 565 km, 7.30 at 725 km and 7.65 at
1,002 km. Revision 13's column used 7.0 for every satellite and said so; that
counted fewer than the IAU's rule does. The column is now "over the IAU limit"
(`physics.js` `overIau`, `sky_view.bright_count`, `sky_view.iau_limit`). 37.2
deg N, dark site, whole sky:

| | today's Starlink | no mitigation | optimistic (Gen2 Mini) | optimistic (V3) |
|---|---|---|---|---|
| 21 Dec, 90 min: flat 7.0 (Revision 13) | 26 | 80,096 | 34,380 | - |
| 21 Dec, 90 min: IAU limit | 26 | 81,739 | 44,433 | 52,452 |
| 20 Mar, 80 min: IAU limit | 27 | 57,870 | 24,487 | 36,506 |
| 21 Jun, 90 min: IAU limit | 29 | 19,037 | 8,293 | 11,490 |

**How it is applied is this repository's choice.** The IAU gives the limit
without a viewing geometry or a statistic. Here each satellite above the
horizon is counted at its apparent magnitude at one moment; a satellite low in
the sky is farther and fainter than the same one overhead. Mallama & Cole
compare means of observed magnitudes. The limit is also stated for operational
orbits, and about 2,000 of the Starlink satellites drawn are between shells.
The CPS table gives a radiant intensity as equivalent, 44 x (550 km / r) watts
per steradian; that expression does not follow from the magnitude formula
beside it, as far as can be seen here, and only the magnitude formula is used.

## 14.2 Today's Starlink is probably drawn too faint

Every Starlink is drawn with the 2023 Gen2 Mini phase function (Revision 13).
Later and larger samples are brighter on average, at 1,000 km:

| Gen2 Mini | mean at 1,000 km | magnitudes |
|---|---|---|
| Mallama et al. 2023, mitigated (the fit used here) | 7.87 | about 60 |
| Mallama & Cole 2025, at 550 km | 7.22 | 3,869 |
| Mallama & Cole 2025, at 450 and 485 km | 7.15 | 534, 570 |
| the authors' 2026 mean for V2 (Mallama et al. 2026) | 7.35 | not given |

So the Minis now flying average 0.5 to 0.7 magnitudes brighter than the 2023
fit's sample. The newer papers give means, not a phase function, so the model
is left as it is. As a sensitivity, the whole fit shifted brighter, 37.2 deg N,
March, June and December evenings:

| | visible | over the IAU limit |
|---|---|---|
| as in the app | 17 to 21 | 26 to 27 |
| shifted 0.52 (mean 7.35) | 26 to 27 | 38 to 50 |
| shifted 0.72 (mean 7.15) | 28 to 32 | 55 to 59 |

Read today's Starlink as "about 20, more likely about 30". The same samples
bear on the Gen2 Mini basis of the optimistic Starmind case, which is the
published default and is not changed: on these means it is optimistic by about
half a magnitude before any question of scaling. The V3 option (Revision 12)
does not rest on the 2023 sample.

## 14.3 Array attitude: "cannot" was too strong

Revision 3 says of the Gen2 Mini's attitude mitigation: "AI1 cannot do the
second. Its arrays are power-constrained face-on". It can, at a cost. An array
tilted by an angle t from the Sun keeps cos t of its power: 99.8% at 4
degrees, 97.8% at 12, 86.6% at 30. ORIENTATION.md (Revision 6) already found
that tilting each array only as far as needed hides its sunlit face from the
dark ground for 5% of orbit-average power at the equinoxes and 17% at the
solstices. What stays true is that AI1 lives on the terminator, so the
maneuver is permanent, not occasional.

That independent model, calibrated to the V3 photometry and not published
beyond its charts, puts the median apparent magnitude of sunlit satellites at 6.2 for what it calls the current
design, 7.1 with the bus pitched 12 degrees and 8.9 at 30 degrees: fainter than
anything this repository shows, since its optimistic case is a measured
Starlink scaled by area and nothing more aggressive. Those are that model's
results, not checked here. Two things to keep in mind when reading them: a
median under the limit leaves a bright tail over it (the model's 10th to 90th
percentile at 12 degrees runs from about magnitude 4 to 9), and the counts
here are of that tail.

## 14.4 What the IAU asks of operators

The CPS's recommendations ask operators to "provide public radiometric
visibility model based on materials reflectivity, bidirectional reflectance
distribution function", validated "through ground-based measurement of in-orbit
apparent brightness". That is the published magnitude and phase function this
repository has said would collapse its range (Revision 3); the page's notes now
cite it.

# Revision 15, 17 December 2026: China's CTC-1 and CTC-2 filings beside it

A second comparison beside today's Starlink. Nothing published changes: the
Starmind and Starlink counts are computed as before, the bytes of
`docs/data.js` before the new variant are as they were, and the page gives the
live site's numbers for every existing case (checked at three places and dates).

## 15.1 The filings

CTC-1 (CHN2025-79441, a coordination request) and CTC-2 (CHN2025-79398, advance
publication), both received by the ITU on 24 December 2025 from China's
Institute of Radio Spectrum Utilization and Technological Innovation. Each
package in the ITU's public "as received" database holds an Access database
whose `orbit` table lists every plane (satellites, perigee and apogee,
inclination, longitude of the ascending node, a sun-synchronous flag and local
time) and whose `phase` table gives every satellite's phase in its plane.
`ctc_filings.py` turns them into `ctc_planes.csv`; `lsm.build_ctc` builds the
constellation from that.

Each filing: 3,660 planes, 96,714 satellites.

| altitude | planes | satellites |
|---|---|---|
| 300 to 400 km | 272 | 9,344 |
| 400 to 600 km | 554 | 17,894 |
| 600 to 800 km | 507 | 15,984 |
| 800 to 1,000 km | 481 | 15,566 |
| 1,000 to 1,300 km | 482 | 15,906 |
| 1,300 to 2,000 km | 304 | 9,120 |
| 2,000 to 10,000 km | 500 | 6,000 |
| 10,000 to 21,500 km | 560 | 6,900 |

Inclinations run from about 20 to 100 degrees, most at 40, 60, 80, 90 and 100;
30 satellites to a plane is typical. 520 planes (18,418 satellites) are
sun-synchronous at 300 to 1,500 km: 235 planes at 10:30, 72 at 13:30 and 169 at
06:00 or 18:00, the rest at other times.

## 15.2 How they are built

- **The two filings are one design.** CTC-2 matches CTC-1 plane for plane and
  phase for phase, except for the local time of one sun-synchronous plane.
  Flown as filed, the satellites of one would sit on those of the other, so
  CTC-2's are placed half a spacing further along each plane: 193,420
  satellites in all. Duplicate filings are a common way to secure spectrum;
  these may be alternatives, in which case the counts here are double.
- **Planes as filed.** Altitude, inclination, satellites per plane and the
  spacing of the satellites in each plane are the filings'. The filings start
  every plane at phase 0, a nominal value; taken literally it lined satellites
  of neighboring planes up (every fourth of a 120-satellite plane beside one of
  the 30-satellite planes stacked with it at the same local time, which looked
  like every fourth satellite in a string being brighter). Since the same day
  each plane starts at a random phase, the same for a plane of CTC-1 and its
  CTC-2 twin. The counts moved by 0.5 to 4%; the table below is after it. Planes that are not
  sun-synchronous drift through all local times, so each shell keeps its filed
  node spacing with a random start, as for the Starmind shells near 30 degrees
  (Revision 8).
- **Sun-synchronous planes keep their local time.** The filings give it with
  type "D", read here as the local time of the descending node, so 10:30 is the
  usual 10:30 descending orbit of Earth-observation satellites.
- **Left out:** the two Molniya planes in each filing (600 by 39,700 km, 4
  satellites), since the propagation here is for circular orbits. Seven other
  planes are 10 to 20 km from circular and are taken at their mean altitude.

## 15.3 Brightness

The filings say nothing about the satellites' size, shape or surfaces, and no
operator has said anything about darkening them. They are drawn as bright as
the Chinese constellation satellites measured so far, at their own size (no
scaling):

- **Shape:** the phase function measured on Qianfan, a straight line of
  0.01047 magnitudes per degree of phase angle (Mallama, Cole, Dorreman,
  Harrington & James 2024, arXiv:2409.20432, their equation 2, from about 65
  magnitudes at phase angles of 40 to 140 degrees). A Lambertian sphere, the
  shape of the no-mitigation case, was considered: it is 2.3 magnitudes fainter
  at 120 than at 30 degrees, against 0.9 measured, and its level would depend
  on an unknown phase angle at which to anchor the mean.
- **Level:** the mean magnitude at 1,000 km from Mallama & Cole (2025,
  arXiv:2507.00107, Table 1), taken at a phase angle of 90 degrees: Qianfan
  5.24 (1,161 magnitudes) or Guowang 4.21 (455). The choice of 90 degrees moves
  the level by 0.1 magnitude per 10 degrees.
- **Caveats.** Both means were measured while the satellites were raising their
  orbits (Qianfan at 955 km on average, Guowang at 1,053), and Mallama et al.
  (2025, arXiv:2505.07194) model Qianfan as an Earth-facing diffuse panel. How
  a satellite holds its attitude in operation can change its brightness by
  magnitudes. The CTC satellites themselves are unknown.

## 15.4 What it shows

Evening peaks, whole sky, dark site, each case at its own peak:

| latitude | date | today's Starlink | CTC, as Qianfan | CTC, as Guowang | Starmind, optimistic | Starmind, no mitigation |
|---|---|---|---|---|---|---|
| 51.5 N | Mar 20 | 25 | 1,194 | 2,961 | 3,982 | 40,625 |
| 51.5 N | Jun 21 | 18 | 1,654 | 3,196 | 0 | 1,239 |
| 51.5 N | Dec 21 | 20 | 1,744 | 3,550 | 17,692 | 60,849 |
| 37.2 N | Mar 20 | 21 | 1,092 | 2,628 | 6,928 | 52,880 |
| 37.2 N | Jun 21 | 18 | 1,113 | 2,267 | 4,529 | 15,651 |
| 37.2 N | Dec 21 | 21 | 1,754 | 3,441 | 21,779 | 78,172 |
| 25.8 N | Mar 20 | 14 | 870 | 2,197 | 13,010 | 57,903 |
| 25.8 N | Jun 21 | 17 | 865 | 1,918 | 10,589 | 28,334 |
| 25.8 N | Dec 21 | 15 | 1,336 | 3,078 | 22,956 | 83,006 |

- **Year-round and everywhere.** With planes at every inclination up to 100
  degrees and altitudes to 21,500 km, the CTC filings fill the evening sky in
  every season and at every latitude tested, about 1,000 to 3,500 at a time.
  At 51.5 deg N in June they show 1,700 to 3,200 where the optimistic Starmind
  case shows none.
- **Over the IAU limit** (Revision 14), 37.2 deg N, 21 December, 90 minutes
  after sunset: 4,342 as Qianfan, 9,145 as Guowang.
- About 13,000 of each filing's satellites are above 2,000 km; at those ranges they are
  too faint to see and add little to any count.

## 15.5 The interactive version

- **Which constellations are on the sky is its own choice,** separate from the
  brightness models (same day, after the first version mixed the two in one
  selector): checkboxes for SpaceX's Starmind filing, China's CTC filings and
  today's Starlink, any combination. **Starmind and CTC together are the
  default** for a fresh visit. The Starmind brightness model (no mitigation or
  optimistic, still chosen at random on a first visit) and the CTC brightness
  (Qianfan, the default, or Guowang) are chosen separately. The counts table
  keeps one row per constellation and case and highlights those shown; the
  ratio to the stars, the count in view on the sky and the line under the table
  add up what is shown. Each row of the table says in small print what its
  brightness rests on ("measured: Gen2 Mini (2023)" for today's Starlink,
  "measured: Qianfan (2025)" or Guowang for CTC, "model: Lambertian sphere" for
  Starmind with no mitigation, "measured: ..., scaled up" for the optimistic
  case). Links carry `s=` (for example `s=sm.ctc`), `m=` (the
  Starmind case) and `c=`; links made before this carry no `s=` and open as they
  were made, with only the case their `m=` names.
- **Data.** Variant "ctc", 193,420 satellites in 682 groups, appended to
  `docs/data.js` by `export_web_data.py --append` with every earlier byte as it
  was (checked); the file grows from 4.5 to 5.8 MB.
- **Validation.** `validate_web.py` adds the CTC counts as Qianfan (whole sky,
  drawn, over the IAU limit) and as Guowang (whole sky): 34 cases, 0
  mismatches.

# Revision 16, 21 December 2026: today's Starlink by satellite type

Today's Starlink was drawn with every satellite on the Gen2 Mini's measured
curve. It is now drawn by type, the default from version 2026-12-21b. The
Starmind and CTC counts do not change; with "by satellite type" unticked (link
`st=0`) the Starlink counts are as before, and links made before this carry
`lat=` but no `st=` and open that way. Today's Starlink is also on the sky by
default from this version, beside Starmind and the CTC filings (links carry
`s=` and open as made).

## 16.1 Types

`starlink_types.py` reads CelesTrak's elements of 20 December 2026 and GCAT's
satellite catalog (J. McDowell, planet4589.org). The GCAT bus names the type:
"Starlink V2M" Mini, "V2MO" optimized Mini, "V2MD" direct-to-cell, "Starlink"
first generation, split by launch date into Original (before 7 August 2020),
VisorSat (to 1 September 2021) and v1.5. Each satellite is assigned to the
`starlink_shells.csv` rows of its inclination group and 10 km altitude band;
18 shells with no satellite matched take their group's mix, and the 30.5
degree group (absent from the 20 December elements) is drawn as Minis.
Fleet: Original 0.8%, VisorSat 4.2%, v1.5 24.3%, Mini 23.4%, optimized Mini
41.7%, direct-to-cell 5.6%. Output `starlink_types.csv`; the per-shell shares
are in `docs/physics.js` (`SL_TYPES_CUM`).

## 16.2 Brightness

Mallama et al. (2023, arXiv:2306.06657) Table 3, means at 1000 km: Mini 7.87,
Original 6.08, VisorSat 7.00, v1.5 6.34. The first-generation types are drawn
on the Mini's phase curve brightened by the difference (1.79, 0.87, 1.53
magnitudes); the Minis and optimized Minis on the curve itself. (Until version
2026-12-21i the direct-to-cell satellites were on it too, and this section said
that no measurements of them were published. That was wrong: see Revision 19,
which also updates the "by type" row below.)
Each satellite also has a fixed offset drawn from a normal distribution of
0.59 magnitudes, the scatter of the paper's Figure 5 points (digitized, 58 of
about 77) about its fit: near the limit of visibility the satellites seen are
the ones that happen to be brighter than the mean. Types and offsets are
assigned by a deterministic hash of each satellite's index, so a link always
shows the same sky.

## 16.3 Effect

Evening peak of today's Starlink, whole sky, 37.2 degrees N, dark site
(Bortle 1), 21st of each month of 2026:

| | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| all as Minis | 18 | 21 | 22 | 19 | 11 | 18 | 11 | 19 | 21 | 22 | 17 | 21 |
| by type | 36 | 43 | 46 | 32 | 26 | 32 | 26 | 33 | 45 | 45 | 37 | 34 |

Most of the increase is the first-generation offsets; the scatter alone moves
a peak by a few satellites either way. The satellites over the IAU limit rise
by about the same factor (at the December peak, 36 to 60).

## 16.4 Caution

These are fleet means. The 2023 sample of first-generation satellites was
small and older, and some are now being lowered for reentry, when they may
not fly in their dimming attitude. A first-generation offset of a magnitude
or more is uncertain; the option to draw every satellite as a Mini stays.

- **Validation.** `validate_web.py` compares the default Python and browser
  counts with the option off: 0 mismatches.

# Revision 17, 21 December 2026: clock times

The sky depends only on latitude and sun time (local apparent solar time), so
nothing computed changes. A longitude, if given, now turns sun time into clock
time: UTC = sun time - longitude/15 - equation of time (the Sun's mean
longitude minus its right ascension, from the same low-precision solar
formulas), shown in the place's time zone through the browser's time-zone
database, which applies each zone's daylight saving for the date. The presets
carry their zones; for your own place the browser's zone is used if its offset
is within 2.5 hours of longitude/15, otherwise whole hours from the longitude
("UTC+n", without daylight saving). A fresh visit opens at 37.2 N, 80.4 W in
US Eastern time; links made before carry `lat=` but no `lon=` and open in sun
time, as made. Links carry `lon=` and `tz=`. Sunset and sunrise are for the
Sun's center on a level horizon without refraction, about four minutes earlier
and later than an almanac's (checked: Blacksburg, London, Sydney, Santiago and
Mumbai at both solstices, with and without daylight saving). With a longitude
the Moon is placed for it instead of for longitude 0.

# Revision 18, 21 December 2026: pointing a phone at the sky

Nothing computed changes. On phones and tablets, "Point at the sky" fills the
screen with the sky and turns the view with the device, from the browser's
device-orientation angles: R = Rz(alpha) Rx(beta) Ry(gamma) takes the device's
axes to east, north and up, the camera looks out of the back, and the screen's
own axes turn with its orientation. On iPhones alpha starts from an arbitrary
heading and the compass heading sets it, taken while the phone is within 50
degrees of flat; on Android the absolute event is used. North is magnetic, and
phone compasses are often 5 to 15 degrees off, so a sideways drag turns the
view to line it up. After dark it jumps to the present moment at the place's
longitude; in daylight it keeps the evening chosen and says so on the sky.

The in-view counts (the table and the caption on the sky) skip the horizon's
hills for points higher than 1.6 degrees, which the hills never reach (their
highest point is 1.37 degrees): the counts are the same to the satellite, in
about a third of the time, and on a phone the moving sky no longer drops a
frame each time they are refreshed.

# Revision 19, 21 December 2026: direct-to-cell Starlinks have their own curve

A correction to Revision 16, which drew the direct-to-cell satellites (5.6% of
the fleet) as ordinary Minis and said that no measurements of them were
published. Two papers have them. Mallama et al. (2024, arXiv:2407.03092) found
them 4.9 times brighter than the other Minis at a common distance, before SpaceX
began dimming them. Mallama, Cole, Respler & Harrington (2025, arXiv:2502.03651),
from 551 observations of July to December 2024, found them 2.0 times brighter
after it. The app now uses the second.

- **Curve.** Table 1, "DTC Late": V at 1,000 km = 3.365 + 0.06376 phi
  - 1.716e-4 phi^2 - 1.139e-6 phi^3, phi the phase angle in degrees, measured
  from about 19 to 155 degrees and extrapolated outside.
- **Scatter.** The observations in the paper's Figure 3 lie in two groups: most
  near the Minis, and a smaller one near magnitude 4, which the authors suggest
  are satellites out of their dimming attitude while they hold their low orbits.
  About one in eight is two or more magnitudes brighter than the curve. A normal
  distribution would miss that, so each satellite's offset is one of 20 equally
  likely values, the 2.5th to 97.5th percentiles of the points about the curve.
  466 points could be read off the figure, where some of the 551 overlap; their
  mean and standard deviation, 6.39 and 1.36, compare with 6.47 and 1.32 in the
  paper. In the app a satellite keeps its offset; a real one would change with
  its attitude.
- **Shares.** `SL_DTC` in `docs/physics.js`, from `starlink_types.csv` as before.
- **Effect.** Evening peak of today's Starlink by type, whole sky, 37.2 degrees
  N, dark site, 21st of each month of 2026:

| | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Revision 16 | 36 | 43 | 46 | 32 | 26 | 32 | 26 | 33 | 45 | 45 | 37 | 34 |
| now | 36 | 45 | 48 | 37 | 27 | 34 | 27 | 38 | 47 | 47 | 37 | 36 |

  The Starmind and CTC counts do not change, nor does today's Starlink with "by
  satellite type" off, which every count published before 21 December used. Links
  with `st=1` made earlier on 21 December open with the corrected brightness.
- **Validation.** `validate_web.py`: 0 mismatches (option off, as before).

# Revision 20, 23 December 2026: 10 minutes of watching, the Moon left out, more in view than in the whole sky

No existing number changes.

## How many in 10 minutes

Under the Starlink row the counts table now also says how many different
satellites are visible at some moment of the 10 minutes that start at the time
shown (`slSeen` in `docs/physics.js`): the whole-sky test of the count at one
moment, repeated every 10 seconds, with the satellites, the observer, the
twilight and the Moon all moving on. A sentence above the sky gives it beside the
same count for Starmind, optimistic and with no mitigation (`seenCount`).

- **Why.** Near the edge of visibility a Starlink is bright enough for only 1 to
  1.6 minutes on average, so a count of 0 or 1 at one moment does not mean an empty
  sky. Different Starlinks at 37.2 degrees N on 21 December, by type:

| sky, start (after sunset) | at one moment | 5 min | 10 min | 15 min | 20 min |
|---|---|---|---|---|---|
| Bortle 1, no Moon, 75 min | 37 | 131 | 229 | 325 | 415 |
| Bortle 4, no Moon, 75 min | 25 | 99 | 177 | 250 | 313 |
| Bortle 4, no Moon, 120 min | 3.2 | 15 | 22 | 28 | 32 |
| Bortle 4, that night's Moon, 75 min | 1.2 | 5.8 | 10 | 14 | 17 |
| Bortle 4, that night's Moon, 54 min | 0.3 | 1.7 | 3.7 | 7.3 | 11 |

- **Why 10 minutes.** No standard watching time was found. Advice on dark
  adaptation starts at about 10 minutes, and that is several times longer than one
  Starlink stays visible. The number grows nearly in proportion to the time, so
  one duration is enough.
- **Averaged.** The Starlink number is the mean over six arrangements of the
  satellites, each half an hour of orbital motion from the last, since at small
  counts one arrangement differs from another by a few satellites (1 to 6 in the
  last row).
- **Limits.** It counts the whole sky, which nobody watches at once, so expect to
  notice fewer. It is a statistical sky, not tonight's passes.
- **Step.** Every 10 seconds finds 222 Starlinks where every 5 seconds finds 223
  (30 seconds: 217).
- **Starmind.** The whole filing at 37.2 degrees N, optimistic (V3) / no mitigation,
  every satellite every 10 seconds, one arrangement:

| date, start (after sunset), sky | at one moment | in 10 minutes |
|---|---|---|
| 21 Dec, 75 min, Bortle 1, no Moon | 15,898 / 77,555 | 77,202 / 147,234 |
| 21 Dec, 200 min, Bortle 1, no Moon | 391 / 22,126 | 1,362 / 59,697 |
| 21 Jun, 90 min, Bortle 4, no Moon | 139 / 14,023 | 2,559 / 32,457 |
| 21 Dec, 54 min, Bortle 4, that night's Moon | 0 / 40,636 | 0 / 110,779 |

  Its satellites are higher and stay in sight longer, so 10 minutes holds 2 to 10
  times the count at one moment (the most near the edge of visibility), where
  Starlink's holds 6 to 10 times. The app counts a sample of about 100,000 of the
  satellites (`thinSub`) every 20 seconds: in these four cases within 3% of the
  full count (2,629 for 2,559 at worst). Where fewer than 200 of the sample show,
  it is the mean over eight arrangements. Numbers are shown to two figures.
- **Validation.** `validate_web.py` compares the Starlink count with
  `sky_view.seen_count` in every case ("by satellite type" off, no Moon) and the
  Starmind counts in three (every 60 seconds, both models; the thinned sample
  within 3% of the full one): 0 mismatches. `python3 validate_web.py i/n` runs
  every n-th case, so the parts can run side by side.

## When the Moon is left out

The Moon stays off by default, so that the default numbers are those published
before it was added on 21 December 2026. Near full Moon they are then far from what anyone sees: on 21
December 2026 (94% lit) at Bortle 4, about 69 Starlinks in 10 minutes without the
Moon and about 4 with it. So with the Moon off, the Sun below the horizon, the
Moon above it, and its light enough to take 0.1 magnitude or more from the
limiting magnitude at the zenith, the caption on the sky reads "Moon 94% lit, 35
degrees up in the E, not included" with a link that turns the Moon on, and the
sentence above the sky says the same. The caption is on the sky itself so that a
screenshot or recording carries it.

## More in view than in the whole sky

The whole-sky counts test each satellite against the sky at the zenith (plus the
Moon's light at the satellite), the convention of the published tables; the
picture and the in-view counts test it against the sky at its own position. In
twilight and moonlight parts of the sky are darker than the zenith, so the
in-view count can exceed the whole-sky count: on 21 December, 54 minutes after
sunset with the Moon, optimistic Starmind is 0 in the whole sky and 51 in a view
to the east. The counts are unchanged. When a row that is shown has more in view
than in the whole sky, a line under the table now says why; and when the
whole-sky count is 0 but satellites are drawn, the page no longer says that none
is visible.

# Revision 21, 24 December 2026: a tidier page

Nothing computed changes; `docs/physics.js` is untouched. The page was checked
against ten common interface rules (less text, nothing that jumps as it loads,
targets a thumb can hit, and so on) and changed where it fell short.

- **Nothing jumps while loading.** The sentence above the sky, the tags under the
  rows and the number columns keep their space from the start, with two gray bars
  where the sentence will be. Chromium's layout-shift score on load went from
  0.037 to about 0.015 on a desktop and to 0.004 on a phone.
- **Less text beside the controls.** Each explanation is one line with a link to
  its note, 125 words where there were 311. What was cut is in the notes; the
  remark on the plane spread, which was only beside its control, is now a note.
- **Said once.** The 10-minute Starlink count is in the sentence above the sky
  only, not also under the Starlink row (Revision 20).
- **More settings** now holds the trial glints and "Today's Starlink by satellite
  type". Both work as before and links carry them as before.
- **Phones.** The IAU column is under "More about these numbers" as one line; the
  links that jump to a peak, a solstice or an extreme of the year are buttons 36
  pixels high; and the notes are folded under "Notes and sources", opening when
  a link to one of them is followed or the page is opened at one. The page is
  about 4 screens long where it was 17. On a desktop the column and the notes are
  where they were.
- **The optimistic case is drawn first.** A fresh visit chose between the two
  Starmind cases at random, so that neither looked like the forecast. Since the
  sentence above the sky now gives both numbers whichever is drawn (Revision 20),
  every visit opens on the optimistic one, and two people at the same address see
  the same sky. It is still not a forecast: it assumes that the mitigation carries
  over to a satellite about nine times larger. Links carry their case (`m=`) and
  open as made.
- **Color by group.** A button on the sky tints the satellites with the table's
  colors (green Starlink, magenta CTC, blue or orange Starmind), with the caption
  as the key, so that a still picture shows which is which. Off by default; a link
  carries it (`cl=1`). The tint has the luminance of the white it replaces before
  the tone curve, and 92 to 94% of it on the screen (measured on one view for blue,
  magenta and green). No count depends on it.
- **No getting stuck zoomed in.** On a phone, zooming the page itself (rather than
  the sky) could fill the screen with the sky, which kept every pinch for its own
  field of view, so nothing could zoom the page back out short of a reload. While
  the page is zoomed the sky now leaves touches to the browser. Double taps no
  longer zoom, menus and number fields use 16-pixel type on touch screens (iOS
  zooms in to smaller ones and stays there), and a "Zoom out" button shows on the
  sky when its field of view is under 60 degrees.
