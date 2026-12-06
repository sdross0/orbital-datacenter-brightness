# Array orientation against brightness

Draft, 4 December 2026. This note adds a third calculation beside the README's
two reference cases and changes neither.

Revised the same day for SpaceX's August 2026 design of AI1: an 840 m2 array and
a 160 m2 radiator, where the first draft used 600 and 110 (ASSUMPTIONS.md,
Revision 7). Section 4 is geometry and did not change. The counts, the flare
magnitudes and the radiator part of section 7 are new.

The question, asked on X by @wcxsgj and prompted by Scott Manley: **how much sky
do you get back for how much power given up?**

## Summary

A solar array is a flat plate, and a flat plate has a dark side. Tilt the array
far enough toward the zenith and nobody on the night side of the Earth can see
its sunlit face. Three results follow, in decreasing order of confidence.

1. **Geometry, no optical constants.** Tilting each array only as far as needed,
   only where needed, hides the sunlit face from all ground where the Sun is more
   than 6 degrees down. The cost is 5% of orbit-average power at the equinoxes
   and 17% at the solstices, 13% averaged over the year. Terminator tracking over
   the whole night side, the maneuver SpaceX describes for Starlink Gen2, hides
   it too and costs about 33% on these orbits. A single fixed tilt needs 45
   degrees at the equinox (30% of power). At the December solstice 60 degrees
   (50% of power) still leaves about 3,000 sunlit faces in view from Blacksburg,
   none of them bright enough to count.
2. **Counts, with an array albedo that is not validated.** Once the sunlit face
   is hidden, the count is whatever the rest of the spacecraft gives. In this
   model that is the mitigated reference case by construction: about 3,600 at
   the September equinox and 18,779 at the December solstice, from Blacksburg
   under a dark sky. Orientation cannot go below that here. With Sun-pointing
   arrays the count is 3,600 to 5,500 at the equinox and 28,000 to 33,000 at the
   solstice, for an array diffuse albedo of 0.02 to 0.20.
3. **Glints.** In none of the four attitude laws does the mirror reflection of
   the Sun reach the ground. Over the night side it would take only a few
   degrees of tilt the other way, toward the ground, at almost no cost in power,
   and the flare would be bright: about magnitude -9 to -10.5 for a perfectly
   flat array, about -6 for one wavy by a degree (section 6). Done on purpose,
   an hour after a December sunset about 16,000 satellites above Blacksburg
   could each aim a flash at it while keeping 90% of their power.
4. **The radiator and the body, as a sensitivity.** Held exactly edge-on to the
   Sun, as SpaceX shows it, the 160 m2 radiator is lit only by the Earth and
   never reaches naked-eye brightness by itself. Two degrees off edge-on with a
   gray finish, it alone puts more satellites above the naked-eye limit than
   the whole mitigated reference case. A body with a few square meters of matte
   surface does the same (section 7).

The array optics could not be validated against the Starlink photometry, for a
reason given in section 3. Read the counts in item 2 as a range.

![Satellites visible against power kept, Blacksburg](assets/orientation_headline.png)

*Regenerate with `python3 orientation.py counts` and `python3 orientation_fig.py`.
All three sites are in section 5.*

## 1. Setup

The same 500,000 sun-synchronous satellites and the same count as the README's
season table: whole sky, above the horizon, the zenith naked-eye limit from `twilight.py`,
scanned every 10 minutes for 4 hours after sunset, each case at its own peak.
`python3 orientation.py check` runs the two reference cases through this code
and reproduces the published 37,803, 3,576, 62,272 and 18,779 exactly.

Sites: Blacksburg (37.2 N, dark sky), Leiden (52.2 N, Bortle 7), and 65 N (dark
sky). Dates: 22 September and 21 December 2026.

One realization of the constellation, as everywhere in this repository. The
mitigated equinox count scatters by about 15% between realizations
(ASSUMPTIONS.md 5.2 and Revision 7), and so does everything here that sits on
it.

## 2. Model

**The plate** (`plate.py`). One flat plate of 840 m2 per satellite: the 210 kW
array of SpaceX's August 2026 design at its stated 250 W/m2, which is the
1,000 m2 in `lsm.py` less 160 m2 of radiator. Light reaching an observer at
distance d, as a fraction of direct sunlight:

- diffuse: rho A (n.s)(n.o) / (pi d^2), only when the Sun and the observer are
  on the same side of the plate. rho is the diffuse albedo of the cell side,
  swept over 0.02, 0.05, 0.10, 0.20. The back is black in the main runs
  (section 7 relaxes that).
- specular: R A (n.s) / (Omega d^2) times a Gaussian in the angle from the
  mirror direction, with Omega = Omega_sun + 2 pi sigma^2. R is 0.05 at normal
  incidence with Schlick's Fresnel rise toward grazing, and sigma is 1 degree.

V = -26.74 - 2.5 log10(f), plus extinction of 0.15 mag per airmass as in `lsm.py`.

**Everything that is not the array front.** Bus, radiators, array backs and
edges are not modeled as plates. Their light is taken to be the mitigated
reference case, `lsm.observe_empirical`: the measured brightness of Starlink Gen2
Mini with its arrays turned away, scaled to AI1's area. It is added to the plate
in the columns marked "with the rest of the spacecraft". This assumes that light
does not depend on how the array is turned.

**Four attitude laws.** The array normal starts at the Sun and is tilted toward
the local zenith. A brute-force search over all directions at the same power
found no better direction than toward the zenith in any of 18 test geometries.

| | law | |
|---|---|---|
| 1 | Sun-pointing | normal to the Sun, full power |
| 2 | Fixed | sunward orbit normal tilted a fixed 10, 20, 30, 45 or 60 degrees toward the zenith |
| 3 | Terminator tracking | array edge-on to the Earth's limb, so the whole Earth is behind the plate; flown over the night side only, or around the whole orbit |
| 4 | Optimized | tilted by the smallest angle that hides the sunlit face from all ground in view with the Sun more than 6 degrees down, and by no more than a floor on instantaneous power allows (90%, 75%, 50%, none) |

**Power** is the orbit average of n.s over the sunlit part of the orbit,
relative to a Sun-pointing array. Eclipse is the same for every law and drops out.

## 3. Validation, and what it could not test

The brief asked that the plate model first reproduce the Mallama et al. (2023)
photometry of Starlink Gen2 Mini in both its modes. It can only be partly done.
`python3 validate_plate.py` prints the numbers below.

**Mitigated mode** (on station, 480 km; 1000-km magnitude 7.87, a phase function
fitted from 25 to 126 degrees). SpaceX states that in this mode the arrays are
edge-on to the Earth's limb. A plate at that attitude shows its sunlit side to
the ground in none of 260,855 sampled geometries, so the arrays contribute
nothing and the measurement is of the chassis. A nadir-facing chassis plate of
11.07 m2 with a fitted diffuse albedo of 0.03 and a 5 degree forward lobe matches
the phase function to 0.27 mag rms from 55 to 126 degrees, where all but 7 of
their roughly 65 points lie. Below 55 degrees the plate is too faint, by 0.9 mag
at 51 degrees and 2.4 mag at 29.

**"Unmitigated"** (1000-km magnitude 5.08, sd 1.70). The paper describes these
as observations from early mission phases including orbit raising, at 320 to 480
km. It gives no phase function and the attitude is not published. Three
plausible attitudes need an array albedo of 0.015, 0.018 or 0.051 to match the
mean. That brackets the value but does not test the model.

So the Starlink data confirm the geometry (a plate turned edge-on to the limb
disappears) and say little about how bright an array front is. The albedo sweep
of 0.02 to 0.20 stands in for that. For scale, the unmitigated reference case
uses albedo times area of 160 m2 on a sphere. The plate here has 17 to 168 m2,
and shows it to only part of the night side.

## 4. Geometry: power, and who sees the sunlit face

No albedo or reflectance enters this section. `python3 orientation.py power`.

Orbit-average power, percent of a Sun-pointing array:

| attitude | Sep equinox | Dec solstice | lowest instantaneous, Sep / Dec |
|---|---|---|---|
| 1 Sun-pointing | 100 | 100 | 100 / 100 |
| 2 Fixed 10 deg | 96.8 | 90.2 | |
| 2 Fixed 20 deg | 92.4 | 86.9 | |
| 2 Fixed 30 deg | 85.1 | 81.0 | 72 / 47 |
| 2 Fixed 45 deg | 69.5 | 67.6 | 52 / 23 |
| 2 Fixed 60 deg | 49.2 | 49.6 | |
| 3 Terminator tracking, night side | 67.6 | 66.7 | 19 / 0 |
| 3 Terminator tracking, whole orbit | 45.4 | 48.4 | |
| 4 Optimized, at least 90% | 97.6 | 96.7 | 90 / 90 |
| 4 Optimized, at least 75% | 95.8 | 92.4 | 75 / 75 |
| 4 Optimized, at least 50% | 95.2 | 86.9 | 50 / 50 |
| 4 Optimized, no floor | 95.2 | 82.9 | 45 / 0 |

Through the year the optimized law with no floor runs from 95.1% at the
equinoxes to 82.9% at the December solstice, mean 87.0%. Terminator tracking
over the night side stays near 66% all year. SpaceX quotes a 25% loss for
Starlink Gen2, which flies a different orbit.

The averages hide deep dips. With no floor, an optimized array at the December
solstice is below half power for 17% of the sunlit orbit and below a tenth for
3%. A data center may care more about that than about the average.

Satellites that are sunlit, above the horizon, and showing the sunlit face of
the array to Blacksburg, at the worst moment of the evening with the Sun at
least 6 degrees down. About 70,000 are sunlit and up at that moment.

| attitude | Sep equinox | Dec solstice |
|---|---|---|
| 1 Sun-pointing | 17,687 | 50,854 |
| 2 Fixed 10 deg | 7,250 | 45,776 |
| 2 Fixed 20 deg | 4,058 | 41,763 |
| 2 Fixed 30 deg | 400 | 34,799 |
| 2 Fixed 45 deg | 0 | 21,271 |
| 2 Fixed 60 deg | 0 | 3,119 |
| 3 Terminator tracking, either | 0 | 0 |
| 4 Optimized, at least 90% | 4,006 | 38,157 |
| 4 Optimized, at least 75% | 439 | 29,304 |
| 4 Optimized, at least 50% | 0 | 19,836 |
| 4 Optimized, no floor | 0 | 0 |

Even Sun-pointing arrays show mostly their backs at the equinox: 17,687 of
70,305. At the solstice the orbit planes lean over the night side and three
quarters show their fronts. This is the same seasonal effect as in the README,
seen from the array's side. Leiden and 65 N behave the same way (printed by the
script).

## 5. Counts

`python3 orientation.py counts` writes every number to `orientation_results.csv`.

![All three sites, both dates](assets/orientation.png)

Blacksburg, dark sky. "Array front alone" and "with the rest of the spacecraft"
both give the range over array albedo 0.02 to 0.20. Median V is of the
satellites counted, at albedo 0.05 with the rest of the spacecraft.

**September equinox.** Reference cases: unmitigated 37,803, mitigated 3,576.

| attitude | power | array front alone | with the rest of the spacecraft | median V |
|---|---|---|---|---|
| 1 Sun-pointing | 100% | 1,894 to 5,400 | 3,576 to 5,468 | 6.1 |
| 2 Fixed 10 deg | 97% | 92 to 1,565 | 3,576 | 6.1 |
| 2 Fixed 20 deg | 92% | 0 to 404 | 3,576 | 6.1 |
| 2 Fixed 30, 45, 60 deg | 85%, 70%, 49% | 0 | 3,576 | 6.1 |
| 3 Terminator tracking, night side | 68% | 0 | 3,576 | 6.1 |
| 3 Terminator tracking, whole orbit | 45% | 0 | 3,576 | 6.1 |
| 4 Optimized, at least 90% | 98% | 40 to 1,035 | 3,576 | 6.1 |
| 4 Optimized, at least 75% | 96% | 0 | 3,576 | 6.1 |
| 4 Optimized, at least 50%, or no floor | 95% | 0 | 3,576 | 6.1 |

Where the array front alone is not zero but the total is still 3,576, the fronts
are seen early in twilight and are fewer than the rest of the spacecraft gives
at its own peak, 80 minutes after sunset. That holds even for Sun-pointing
arrays of albedo 0.02 and 0.05: their fronts peak at 50 to 60 minutes, at a
median magnitude of 2 to 4, and the total at its 80-minute peak is the mitigated
reference alone.

**December solstice.** Reference cases: unmitigated 62,272, mitigated 18,779.

| attitude | power | array front alone | with the rest of the spacecraft | median V |
|---|---|---|---|---|
| 1 Sun-pointing | 100% | 25,489 to 32,536 | 28,059 to 33,095 | 2.9 |
| 2 Fixed 10 deg | 90% | 18,394 to 27,064 | 24,294 to 29,018 | 4.1 |
| 2 Fixed 20 deg | 87% | 13,577 to 21,613 | 21,958 to 25,302 | 4.5 |
| 2 Fixed 30 deg | 81% | 8,431 to 15,639 | 20,257 to 22,383 | 4.9 |
| 2 Fixed 45 deg | 68% | 1,082 to 5,670 | 18,886 to 19,083 | 5.6 |
| 2 Fixed 60 deg | 50% | 0 | 18,779 | 5.6 |
| 3 Terminator tracking, night side | 67% | 0 | 18,779 | 5.6 |
| 3 Terminator tracking, whole orbit | 48% | 0 | 18,779 | 5.6 |
| 4 Optimized, at least 90% | 97% | 18,148 to 23,790 | 23,306 to 25,348 | 3.8 |
| 4 Optimized, at least 75% | 92% | 11,845 to 18,289 | 20,894 to 22,712 | 4.6 |
| 4 Optimized, at least 50% | 87% | 4,675 to 9,463 | 19,215 to 20,162 | 5.5 |
| 4 Optimized, no floor | 83% | 0 | 18,779 | 5.6 |

**The other sites**, with the rest of the spacecraft, albedo 0.02 to 0.20:

| | Leiden Sep | Leiden Dec | 65 N Sep | 65 N Dec |
|---|---|---|---|---|
| unmitigated reference | 24,115 | 45,164 | 34,326 | 46,704 |
| 1 Sun-pointing | 1,469 to 7,259 | 15,233 to 29,906 | 5,064 to 8,501 | 24,353 to 33,691 |
| 2 Fixed 30 deg | 0 | 5,892 to 14,682 | 5,064 | 16,521 to 19,710 |
| 2 Fixed 45 deg | 0 | 4,310 to 6,439 | 5,064 | 14,320 to 16,266 |
| 4 Optimized, at least 90% | 0 to 1,213 | 10,335 to 19,303 | 5,064 | 17,037 to 19,122 |
| 4 Optimized, at least 75% | 0 | 7,336 to 14,503 | 5,064 | 15,605 to 17,200 |
| 4 Optimized, at least 50% | 0 | 4,887 to 8,758 | 5,064 | 14,159 to 14,817 |
| 4 Optimized, no floor | 0 | 4,146 | 5,064 | 13,728 |
| 3 Terminator tracking | 0 | 4,146 | 5,064 | 13,728 |
| mitigated reference | 0 | 4,146 | 5,064 | 13,728 |

At 65 N in December the unmitigated peak falls at the end of the 4-hour scan, so
the true peak may be later and higher.

**How to read this.** The plate with Sun-pointing arrays lands between the two
reference cases, at or just above the mitigated one at the equinox and a
quarter to a third of the way up at the solstice. That is not a verdict on either reference. The unmitigated case
stands for a spacecraft that scatters diffusely in every direction with albedo
times area of 160 m2. The plate has a dark side, a smaller albedo times area,
and nothing else on the spacecraft brighter than the Starlink measurement
allows. If AI1's radiators, bus or array backs are brighter than a scaled
Starlink, every number in the right-hand columns moves up and orientation of the
arrays cannot bring it back.

## 6. Glints

The brief's check, `python3 plate.py`: f = R A / (Omega_sun L^2), m = -26.74 -
2.5 log10 f, Omega_sun = 6.80e-5 sr.

| | magnitude |
|---|---|
| Iridium, R A = 1.6 m2, 780 km (observed -8 to -9.5) | -8.2 |
| AI1, 1,000 m2, R = 0.05, 600 km, perfectly flat | -12.5 |
| the same, 840 m2 | -12.3 |
| the same, 1,000 m2, 1 degree lobe (wavy panels) | -8.9 |
| the same, 5 degree lobe | -5.4 |

**How often.** In the four attitude laws, never. A Sun-pointing array sends
the mirror ray back toward the Sun. Tilting the normal toward the zenith by an
angle theta raises the mirror ray to an elevation of e + 2 theta, where e is the
Sun's elevation at the satellite, so it leaves upward. Across every case, site
and date in the count run, one geometry gave a specular term as bright as
V = -4, and only just: Sun-pointing arrays at the December solstice from
Blacksburg, 30 minutes after sunset, when a few satellites at 585 km pass
within about a degree of the point opposite the Sun, 6 degrees up in the east.
There the 1 degree lobe of the back-reflection reaches the observer. With the
600 m2 array of the first draft the same satellites reached -3.6.

The mirror ray reaches the ground only if the array normal is tipped from the
Sun toward the ground by more than (e + dip)/2, where dip is the depression of
the limb, 24 degrees at 600 km. With the Sun on the satellite's horizon that is
12 degrees. Over the night side, where the Sun is below the satellite's
horizontal (much of the orbit near the solstices), it is only a few degrees, and
the glint lands on night ground:

| altitude | Sun at the satellite | tilt toward the ground | power | Sun at the ground | satellite seen at | V, flat | V, 1 deg lobe | V, 5 deg lobe |
|---|---|---|---|---|---|---|---|---|
| 600 km | 15 deg below | 10 deg | 98% | 6.3 deg down | 26 deg up | -10.5 | -6.9 | -3.4 |
| 600 km | 20 deg below | 4 deg | 100% | 7.0 deg down | 15 deg up | -9.6 | -5.9 | -2.5 |
| 1000 km | 20 deg below | 9 deg | 99% | 6.3 deg down | 24 deg up | -9.4 | -5.8 | -2.3 |
| 1000 km | 25 deg below | 5 deg | 100% | 8.6 deg down | 19 deg up | -9.0 | -5.4 | -1.9 |

840 m2, R = 0.05 with Fresnel's rise, extinction included. The smallest tilt in
one-degree steps, in the plane of the Earth's center, the satellite and the Sun.

So a night-side flare costs almost no power. It needs only a small error in the
"wrong" direction: tipped toward the ground instead of toward the zenith, which
costs the same power and sends the ray up. No attitude law here does that, and
there is no power reason to. Ways it could happen anyway, none modeled: pointing
error or jitter of a few degrees, slews between attitudes, flexing of a large
array, orbit raising and deorbit, and dead satellites tumbling, which stay up
for years at these altitudes. For a perfectly flat array the flare spot is the
Sun's image, 10 to 20 km across at these ranges, and passes in a second or two.
How often real arrays leave the attitudes above is what sets the rate, and
nothing published says.

**On purpose.** Scott Manley's point: an operator could also aim the glints
at the ground. Here every sunlit satellite above the observer's horizon turns its
array so the mirror ray lands on the observer (the normal bisects the
directions to the Sun and to the observer), and keeps cos of the angle between
the normal and the Sun as its share of power at that moment. Blacksburg, at
the evening times of the count run:

| date | after sunset | Sun at the ground | sunlit and up | could aim, keeping 90% of power | median V, flat / 1 deg / 5 deg lobe | could aim, keeping 50% | median V, flat / 1 deg / 5 deg lobe |
|---|---|---|---|---|---|---|---|
| Sep equinox | 40 min | 8.0 deg down | 69,403 | 399 | -10.9 / -7.2 / -3.8 | 39,421 | -8.7 / -5.0 / -1.6 |
| Sep equinox | 60 min | 11.9 deg down | 64,001 | 0 | | 30,610 | -8.5 / -4.8 / -1.4 |
| Sep equinox | 90 min | 17.7 deg down | 49,709 | 0 | | 17,435 | -7.9 / -4.2 / -0.7 |
| Dec solstice | 40 min | 7.1 deg down | 67,122 | 21,548 | -9.0 / -5.3 / -1.9 | 65,715 | -8.8 / -5.1 / -1.7 |
| Dec solstice | 60 min | 10.8 deg down | 68,454 | 15,660 | -9.5 / -5.8 / -2.4 | 62,160 | -8.9 / -5.3 / -1.8 |
| Dec solstice | 90 min | 16.4 deg down | 67,504 | 6,996 | -10.1 / -6.5 / -3.0 | 50,664 | -9.0 / -5.3 / -1.9 |

840 m2, R = 0.05 with Fresnel's rise, extinction included; `python3
orientation.py aim`, which writes `orientation_aim.csv` (also how many are
brighter than -6). Keeping 90% of the power means the observer lies within 52
degrees of the Sun's direction as seen from the satellite, so only satellites
in the sky opposite the Sun qualify. Where the sun-synchronous planes put the
satellites decides it: an hour after sunset at the September equinox none of
the 500,000 is in that part of Blacksburg's sky, sunlit or not; at the
December solstice about 19,800 are, 15,700 of them sunlit. Each satellite
can put its flash on one spot at a time, the Sun's image, 10 to 20 km across,
for a second or two; the counts are how many could each be pointed at one
observer at that moment, not how many flashes one would see. Nothing here says anyone would do it.

**What the glint settings should be.** Nothing published gives a Starlink
array's pointing error or the width of its mirror reflection. What there is:

- SpaceX's laboratory reflectance of the V1.5 array, measured at 1 degree
  resolution, has a mirror peak that the fit in [Fankhauser, Tyson & Askari
  (2023)](https://arxiv.org/abs/2305.11123) leaves out, because "there is no
  orientation where light is specularly reflected by the solar array onto
  observers": the same finding as above.
- The one measured mirror flash of a Starlink is from the chassis, not the
  arrays. [Mallama & Cole (2024)](https://arxiv.org/abs/2405.13091) put a V1.5
  right on the beam at about -5 at 1,000 km, from SpaceX's reflectance and their
  own observations (airline pilots reported -4 to -5). A perfect flat mirror the
  size of the chassis's nadir face, 3.64 m2, would be -8.6. The surface
  delivers about 4% of a perfect mirror on the beam: the 3.6 magnitudes the
  1 degree lobe costs in the table above (-12.5 flat, -8.9 wavy). It is the only
  measured anchor for the lobe, if that surface reflects nearly everything.
- Sun-tracking arrays are generally held to 0.5 to 2 degrees.
- Fankhauser et al. also find the V1.5's brightness at low phase angles (the sky
  opposite the Sun) is dominated by backscatter from the arrays, and SpaceX
  off-points the arrays of the second generation to reduce brightness. The
  direction of that off-pointing is not given there.

So the app opens with glints on, a 1 degree pointing error and the 1 degree
lobe (since December 6, 2026). The flat and 5 degree choices remain.

**A deliberate tilt toward the ground.** [Jangid et al.
(2026)](https://arxiv.org/abs/2610.31772), the Rubin study of orbital data
centers, offset the array normal "by 20 degrees from the Sun toward nadir",
which they call common practice: the array is oversized and pointed off at
first, leaving margin for its loss of efficiency with age. That is the
direction this section calls wrong, and by more than the 12 degrees or less
needed to put the mirror ray on the ground. Their reflectance has no mirror
peak, and they still find near-specular reflections of magnitude 2 to 4 and
more than 229,000 streaks a year brighter than magnitude 2 in Rubin's images.
Their array is twice ours: 104.96 m2 per 25 kW scaled to 400 kW, about
1,680 m2 against 840 m2, which would make each flash 0.75 magnitude brighter.
Their shells near 30 degrees are ours (30 planes of 333 per shell, as filed);
their sun-synchronous shells are single planes. The app has it as a choice
("Arrays aimed: 20 degrees toward the ground"): each array's normal is the
Sun's direction turned 20 degrees toward its own nadir, and the pointing error
is taken about that.

Flashing at one moment, whole sky, the full filing, 1 degree error, 1 degree
lobe, every 10 minutes from sunset to sunrise (15 at 52 N); mean over the
night, the largest, the mean brighter than -4, and the brightest:

| | date | aimed at the Sun: mean / peak / brighter than -4 / brightest | 20 degrees toward the ground |
|---|---|---|---|
| Blacksburg, 37.2 N | Mar 20 | 0.0 / 1 / 0.0 / -1.6 | 3.3 / 59 / 2.3 / -7.7 |
| | Jun 21 | 10.9 / 73 / 1.1 / -5.4 | 0 |
| | Sep 22 | 0.0 / 1 / 0.0 / -1.3 | 3.5 / 58 / 2.2 / -7.6 |
| | Dec 21 | 8.6 / 130 / 1.0 / -5.8 | 23.1 / 210 / 7.0 / -8.0 |
| 52 N | Mar 20 | 0 | 5.4 / 78 / 3.6 / -7.6 |
| | Jun 21 | 0 | 0 |
| | Sep 22 | 0 | 5.4 / 78 / 3.5 / -7.9 |
| | Dec 21 | 17.7 / 207 / 1.6 / -5.3 | 27.0 / 156 / 8.6 / -8.2 |

The tilt does not make flashes routine everywhere. It moves them: at the
equinoxes, where Sun-pointing arrays send nearly nothing to the ground, the
tilted ones flash all night, a few at a time with tens at the peaks, mostly
in the half of the sky opposite the Sun; at the December solstice they flash
1.5 to 2.7 times as often, with the brightest 2 to 3 magnitudes brighter; at
the June solstice, none at either
latitude, against a few at Blacksburg for Sun-pointing arrays. With flat
arrays the tilted case gives under one flash at a time on average, at -10 to
-11. Each flash is still one satellite's mirror ray crossing the observer, a
second or two for a flat array. These are instantaneous counts, not flashes
per night.

![One solar array at three angles](assets/orientation_angles.png)

*`python3 orientation_angles.py`. The power cost and counts are section 5's,
the flare magnitudes the table above.*

## 7. Sensitivities and limits

**Earthshine on the array backs.** `python3 orientation.py back`. An array
turned away from the ground shows its back, which the sunlit Earth lights
faintly. Blacksburg, counts with the rest of the spacecraft:

| back albedo | terminator tracking, Sep | optimized, no floor, Sep | terminator tracking, Dec | optimized, no floor, Dec |
|---|---|---|---|---|
| black | 3,576 | 3,576 | 18,779 | 18,779 |
| 0.05 | 3,933 | 3,576 | 19,057 | 18,779 |
| 0.20 | 6,767 | 3,576 | 21,270 | 18,779 |
| 0.50 | 10,025 | 3,576 | 24,193 | 18,779 |

Under terminator tracking a dark back adds 10% in September and 1% in
December. A lighter one adds much more: at albedo 0.20 the September count
nearly doubles. Under the optimized law the back adds nothing. The
likely reason is that an array edge-on to the limb has its back facing down
across the sunlit edge of the Earth, while the smaller optimized tilt keeps the
back turned toward the dark side. The mitigated reference already
contains whatever Starlink's dark backs contribute, so the lower rows count some
of that twice. Uniform Earth albedo 0.30, no atmosphere.

**The radiator and the body.** `python3 surfaces.py`, which writes
`orientation_surfaces.csv`. Everywhere else in this note the radiator and the
body are inside "the rest of the spacecraft". Here each is a surface of its
own.

SpaceX's drawings and video stills
([spacex.com/spacexsi/starmind](https://www.spacex.com/spacexsi/starmind)) show
the arrays facing the Sun, the wingspan along the orbit, and the radiator at
right angles to the wingspan, edge-on to the Sun. The August design gives it
160 m2 a side. Held exactly so, it gets no direct sunlight. It is lit by the
sunlit Earth, and by the Sun only as far as it is turned off edge-on: at 2
degrees one face gets 3.5% of full sunlight, at 5 degrees 8.7%. The angle
stands for pointing error and for a panel that is not flat. The finish is
taken as diffuse, with the albedo swept from dark to white.

Blacksburg, dark sky, each case at its own evening peak. Satellites visible
with the radiator added to the mitigated reference case, which gives 3,576 in
September and 18,779 in December with nothing added:

| radiator albedo | Sep, edge-on | Sep, 2 deg off | Sep, 5 deg off | Dec, edge-on | Dec, 2 deg off | Dec, 5 deg off |
|---|---|---|---|---|---|---|
| 0.1, dark | 3,604 | 6,195 | 9,347 | 18,827 | 23,296 | 28,344 |
| 0.5, gray | 3,757 | 13,443 | 18,416 | 19,004 | 33,117 | 37,530 |
| 0.9, white | 3,944 | 16,975 | 20,706 | 19,194 | 36,415 | 39,381 |

The radiator alone, with the magnitude of the brightest one in parentheses:

| radiator albedo | Sep, edge-on | Sep, 2 deg off | Sep, 5 deg off | Dec, edge-on | Dec, 2 deg off | Dec, 5 deg off |
|---|---|---|---|---|---|---|
| 0.1, dark | 0 (11.3) | 370 (6.0) | 3,902 (5.0) | 0 (11.4) | 3,565 (5.0) | 12,141 (4.0) |
| 0.5, gray | 0 (9.5) | 8,329 (4.3) | 14,689 (3.3) | 0 (9.6) | 19,860 (3.3) | 26,707 (2.3) |
| 0.9, white | 0 (8.9) | 12,796 (3.6) | 18,277 (2.2) | 0 (9.0) | 24,860 (2.6) | 29,192 (1.6) |

Held exactly edge-on, the radiator does not matter: earthshine on the face in
view, an hour after sunset, is a median 0.2% of direct sunlight in September
and 0.02% in December, no radiator reaches naked-eye brightness, and the count
rises by 1 to 10% in September and under 3% in December. Two degrees off
edge-on is a different result. A gray radiator alone then gives 8,329 in
September, more than twice the mitigated reference case. So the "knife-edge"
attitude does what it is meant to only if it is held to well under a degree
or two, or if the radiator is dark in visible light. Neither the pointing
accuracy nor the finish is published.

The body in SpaceX's stills is a truss a few meters across. As a diffuse
sphere, alone:

| albedo times cross-section | Sep equinox | Dec solstice |
|---|---|---|
| 1 m2 | 151 | 9,861 |
| 5 m2 | 5,414 | 26,172 |

For scale, the whole mitigated reference case is as bright as a diffuse sphere
of 6.5 m2 at a phase angle of 30 degrees, 1.8 m2 at 60, 1.5 m2 at 90 and 4.7 m2
at 120. A few square meters of matte surface on the body would be as bright as
everything the mitigated case assumes for a 1,000 m2 spacecraft.

Three cautions. The mitigated reference is Starlink's whole spacecraft scaled
by area, so it already holds some light from a body and from whatever radiators
Starlink has; the first table counts part of that twice, and the body is given
alone for that reason. Every satellite here is off edge-on by the same angle,
where real ones would be spread around zero. And SpaceX's renderings are
credited "Animated by Grok", so the surface finishes in them are not evidence.
Uniform Earth albedo 0.30, no atmosphere, as above.

**Not modeled.**
- Forward scattering. Fankhauser et al. (2023) find that once Starlink's arrays
  are off-pointed, the dominant brightness is forward scattering from the
  specular chassis, with earthshine adding to it in twilight. Both enter here
  only through the Starlink measurement.
- Light through or around the arrays (SpaceX's "lampshade").
- A mirror-like finish on the radiator, shadowing between the radiator and
  the arrays, and the truss and frames of the body. The radiator and body as
  diffuse surfaces are the sensitivity above; their finish is not published.
- The two wings as separate plates, shadowing between them, and array flexing.
- How fast an array can slew, and whether a data center can accept the dips in
  section 4.

**Choices that move the numbers.**
- Array area 840 m2. The README's mitigated case scales by 1,000 m2 and the
  unmitigated case uses 800 m2.
- "Night" is Sun more than 6 degrees down. Observers in civil twilight can see
  sunlit faces under the optimized law, but in the count run none were bright
  enough against that sky.
- Solar magnitude -26.74 for the plate, as in the brief. `lsm.py` uses -26.77.
  The difference is 0.03 mag.
- One evening, one realization, one scan step of 10 minutes.

## 8. Files

| file | what it is |
|---|---|
| `plate.py` | flat-plate photometry, the four attitude laws, the flare formula |
| `validate_plate.py` | what the Mallama et al. photometry does and does not test |
| `orientation.py` | `check`, `power`, `counts`, `back`, `aim` |
| `orientation_results.csv` | every count in section 5 |
| `orientation_aim.csv` | the aimed glints in section 6 |
| `orientation_fig.py` | the two count figures |
| `orientation_angles.py` | the three-angle schematic in section 6 |
| `surfaces.py` | the radiator and body as surfaces of their own, section 7 |
| `orientation_surfaces.csv` | every count in that sensitivity |

## References

- Mallama et al. 2023, [arXiv:2306.06657](https://arxiv.org/abs/2306.06657).
- Fankhauser, Tyson & Askari 2023, AJ 166, 59, [doi:10.3847/1538-3881/ace047](https://doi.org/10.3847/1538-3881/ace047).
- SpaceX, [Brightness Mitigation Best Practices for Satellite Operators](https://starlink.com/public-files/BrightnessMitigationBestPracticesSatelliteOperators.pdf).
- Boley, Lawler & Rein 2026, [arXiv:2608.02757](https://arxiv.org/abs/2608.02757).
