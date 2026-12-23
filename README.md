# How bright could SpaceX’s proposed orbital data centers be?

Reproducible counts behind the twilight simulation. Two published brightness
models with the same 500,000 satellites, same orbits, and same viewing site. 
Only the brightness model is different.

Shane Ross, Aerospace and Ocean Engineering, Virginia Tech.

**Try your own sky: [sdross0.github.io/orbital-datacenter-brightness](https://sdross0.github.io/orbital-datacenter-brightness/)**

Any latitude, date and time, both brightness models and the real stars, 
computed in your browser.

On November 25, 2026, the FCC approved SpaceX's request for up to 1,000,000 orbital 
data center satellites ("Starmind"). This repository models the sun-synchronous half 
of that filing, 500,000 satellites, and since December 5, 2026 the other half as well, 
500,000 in shells near 30 degrees inclination. The tables below are for the 
sun-synchronous half, as published, unless they say otherwise; the whole filing is in 
[its own section](#the-full-filing-the-other-500000), and the interactive version shows 
it by default.

**Revised 4 December 2026.** The mitigated case now uses the AI1 dimensions on
[SpaceX's Starmind page](https://www.spacex.com/spacexsi/starmind), the August
2026 design of 1,000 m2, in place of the June design of 710 m2. That makes it
0.37 magnitude brighter and raises its counts: about 3,600 at the September
equinox where this file said 1,400, and about 19,000 at the December solstice
where it said 14,000. The unmitigated case is unchanged. The video and the news
coverage below predate the change. See Revision 7 in ASSUMPTIONS.md.

[![Ground-level simulation of the proposed orbital data-center constellation](assets/peak_check.png)](https://youtu.be/YdqN9Zzxl-o)

*Illustrative ground-level rendering from Blacksburg, Virginia. Quantitative results are reported in the table below.*

[Resulting video (4K)](https://youtu.be/YdqN9Zzxl-o)

## In the news

**Reuters**, Gianluca Lo Nostro and Mirko Miorelli, ["A million satellites? What SpaceX's Starmind could mean for Earth and space"](https://www.reuters.com/business/environment/million-satellites-what-spacexs-starmind-could-mean-earth-space-2026-11-27/), November 27, 2026.

**BBC News**, ["Musk just got approval to build data centres in space. Why?"](https://www.youtube.com/watch?v=lg13N1Vp8qg&t=238s), November 26, 2026. The simulation appears at 3:58.

**Wall Street Journal**, Rebecca Cadenhead, ["Could Orbital Data Centers Ruin the Night Sky?"](https://www.wsj.com/science/space-astronomy/could-orbital-data-centers-ruin-the-night-sky-9462bf2d?st=hT3fst&reflink=desktopwebshare_permalink), November 1, 2026

**Scientific American**, Arielle Frommer, ["Orbital data centers could transform our night sky forever"](https://www.scientificamerican.com/article/orbital-data-centers-could-transform-our-night-sky-forever/), August 20, 2026.

**PCMag**, Michael Kan, ["If orbital data centers take off, brace for giant rings in the sky"](https://www.pcmag.com/news/if-orbital-data-centers-take-off-brace-for-giant-rings-in-the-sky), August 10, 2026

Media may use the visualizations with credit: Simulation: Shane Ross, Virginia Tech.

## Brightness result

Instantaneous counts of satellites visible to the unaided eye from Blacksburg,
Virginia (37 N) at the equinox, under a naturally dark sky.

The naked-eye threshold is **not** held fixed. It is computed at each epoch
from the brightness of the twilight sky: an empirical zenith sky-brightness
fit anchored to the Paranal twilight photometry of Patat et al. (2006),
converted to a limiting magnitude by the Schaefer relation. At sunset the sky
is far too bright for anything near sixth magnitude to be seen, and the limit
only reaches its dark-sky value about 90 minutes later.

![Satellites visible to the unaided eye through the evening](assets/evening.png)

*Regenerate with `python3 figure_evening.py`.*

| after sunset | sun el | V limit | unmitigated | mitigated | stars | |
|---|---|---|---|---|---|---|
| 0 min | 0.0 | -6.90 | 0 | 0 | 0 | *sunset* |
| 30 min | -6.0 | -0.64 | 151 | 0 | 0 | *first satellite appears* |
| 45 min | -8.9 | 2.37 | 12,522 | 0 | 13 | |
| 58 min | -11.5 | 4.70 | 31,463 | 68 | 321 | *mitigated case appears* |
| 70 min | -13.9 | 6.02 | **37,798** | 2,502 | 1,539 | *unmitigated peak* |
| 80 min | -15.8 | 6.41 | 36,308 | **3,572** | 2,376 | *mitigated peak* |
| 106 min | -20.8 | 6.48 | 24,639 | 615 | 2,565 | |
| 118 min | -23.1 | 6.48 | 19,244 | 5 | 2,562 | *mitigated case gone* |
| 120 min | -23.5 | 6.48 | 18,569 | 0 | 2,563 | |
| 150 min | -29.0 | 6.48 | 8,899 | 0 | 2,564 | |
| 198 min | -37.3 | 6.48 | 104 | 0 | 2,579 | *unmitigated gone* |

Four things follow.

**Nothing at all is visible for the first half hour.** The sky is simply too
bright. This is not a sunset phenomenon, and the earlier version of this table
was wrong to present it as one.

**The two cases are visible for very different lengths of time.** The
unmitigated case runs from 30 minutes to about 3 hours 20 minutes after sunset,
some two and a half hours of it with more satellites in the sky than stars. The
mitigated case is visible for about an hour, from 58 to 118 minutes.

**They do not even peak at the same time.** The unmitigated case peaks at 70
minutes, the mitigated case at 80, because the second is still being uncovered
by the darkening sky when the first has already begun to be eclipsed.

**At the equinox the mitigated case is about level with the stars.** Its
maximum of about 3,600 compares with 2,565 stars once the sky is fully dark, and
it is above the star count for about 25 minutes, from 64 to 89 minutes after
sunset. Given the scatter in the next paragraph, read that as comparable to the
stars, not as a clear excess. The unmitigated case exceeds the stars by more
than ten to one at peak. This is an equinox result and it does **not** hold
through the year. See the seasonal table below, which is the strongest reason
not to quote a single number for the mitigated case. Until the December 2026
revision this paragraph said the mitigated case stays below the stars at the
equinox. That was for the June design of AI1 and does not hold for the larger
August design.

**Read that 3,600 to two significant figures at most.** The orbital planes draw
their nodes at random from the assumed spread, and there are only about a
hundred of them, so the sampling itself moves the mitigated equinox figure: over
five realizations the mean is 3,288 with a standard deviation of 486, or 15%.
The 3,572 in the table is one realization. The unmitigated column is steady to
about 2% and is not affected in the same way. See `raan_sensitivity.py` and
section 5.2 of ASSUMPTIONS.md.

Under the stricter reporting conventions of Boley, Lawler & Rein (satellites
above 10 degrees elevation, V < 5, counts shown only once the Sun is 6 degrees
down) the unmitigated count at this table's 68-minute peak is about 24,400 and
the mitigated count is 15, falling to zero by 75 minutes; the brightest
mitigated satellite at the peak is V = 5.00. Earlier in twilight a flat V < 5
is a deeper limit than the sky allows, and under it the mitigated count is
about 1,800 at 38 minutes. Those are the figures to compare against their
paper, and `counts_twilight.py` prints both conventions side by side.

The gap between the two cases is the main result. Neither column is a
prediction, and they are not strict mathematical bounds. They are two
reference cases using identical orbits, sky, and observing conditions. An
AI1-specific magnitude and phase function would substantially narrow the
uncertainty.

Reproduce with `python3 counts_twilight.py`. Artificial skyglow makes the
contrast sharper rather than softer, since it erases the faint mitigated
satellites entirely while the bright unmitigated ones survive and the stars
fade fastest of all; `python3 counts_twilight.py 4` runs a Bortle 4 site.

## The season matters more than anything else in this repository

Every table above is for an equinox, which turns out to be close to the
quietest time of year. Running the same calculation month by month, whole sky
from Blacksburg under a dark sky, at each model's own peak:

| date | unmitigated | mitigated | stars | mitigated / stars | mitigated visible |
|---|---|---|---|---|---|
| Jan | 63,523 | 16,438 | 2,192 | 7.5 | 50 to 172 min |
| Feb | 54,458 | 10,309 | 2,495 | 4.1 | 48 to 144 min |
| Mar equinox | 37,568 | 3,514 | 2,527 | 1.4 | 58 to 116 min |
| Apr 20 | 16,965 | 144 | 1,978 | 0.1 | 74 to 92 min |
| May 21 | 2,648 | 0 | 1,160 | 0 | none |
| Jun solstice | 759 | 0 | 917 | 0 | none |
| Jul 22 | 2,883 | 0 | 1,310 | 0 | none |
| Aug 22 | 17,483 | 195 | 1,991 | 0.1 | 72 to 92 min |
| Sep equinox | 37,803 | 3,576 | 2,376 | 1.5 | 58 to 116 min |
| Oct | 55,853 | 10,806 | 2,350 | 4.6 | 48 to 146 min |
| Nov | 63,439 | 16,690 | 2,630 | 6.3 | 50 to 172 min |
| Dec solstice | 62,272 | **18,779** | 2,602 | **7.2** | 52 to 182 min |

Reproduce with `python3 seasonal.py`, or `python3 seasonal.py 55` for another
latitude. Each row is one date; the months are sampled, not averaged. Stars
are counted at the moment of the mitigated peak, or of the unmitigated peak
where the mitigated case is zero.

The mitigated case falls to zero between about **25 April and 16 August** at
this latitude, and it goes quickly: 1,750 on 2 April, 490 on 14 April, 39 on
23 April, nothing by 26 April. It comes back as fast in the second half of
August.

**This corrects a claim made in earlier versions of this file and in the
LinkedIn post.** The statement that the optimistic mitigated case never
approaches the star count is false from the September equinox to the March
equinox. At the equinoxes it is about level with the stars. Near the December solstice it outnumbers them by
about seven to one, and it is visible for about two hours rather than one.

The mechanism is phase angle. A dawn-dusk sun-synchronous orbit fixes the
satellites relative to the day-night line, but not relative to the Sun's
declination, so the Sun-satellite-observer angle swings through the year. Near
a solstice the satellites are front-lit at small phase angles, where the
measured Gen2 Mini phase function is several magnitudes brighter than at the
side-lit angles of an equinox. The idealized Lambertian sphere has a far weaker
phase dependence, which is why the unmitigated column moves by a factor of
about 80 across the year while the mitigated column moves from zero to 18,779.

Two things follow that matter more than the equinox numbers.

**The optimistic case is not a floor.** It is a reference case computed at one
geometry, and its own seasonal range is larger than the gap between the two
models at an equinox. Any single quoted value for it, including the 3,572 in
the table above, is a statement about one date.

**The quiet half of the year is quiet for a reason that will not last.** From
April to August the satellites spend most of the night in Earth's shadow at
this latitude. That is a property of the altitudes in the current filing, not a
general protection: the eclipse threshold for a dawn-dusk sun-synchronous ring
is 1,391 km, and a constellation placed above it would not have a quiet season.

### How much of this swing is the plane spread?

A large part of it, and this qualifies the table above. The satellites here are
spread +/- 10 degrees in node, the "relaxed" case in Boley et al.; SpaceX filed
+/- 30. A tight ring holds every satellite near one phase-angle geometry, which
then swings hard with the Sun's declination. A wide ring spreads them over many
phase angles at once, so some subset is always favourably lit and the season
matters much less. Mitigated peak, whole sky, averaged over five plane
realisations:

| RAAN spread | equinox | December solstice | ratio |
|---|---|---|---|
| +/- 10 deg (used here) | 3,300 | 19,000 | 6 |
| +/- 30 deg (filed) | 7,900 | 11,000 | 1.4 |

So "about six times its equinox value at the solstice" is a statement about the
spread modelled here, not about the filing. The summer disappearance is eclipse
geometry rather than phase angle and survives the wider spread, but the size of
the winter peak does not.

Taking both the spread and the season together, the mitigated peak between an
equinox and the December solstice runs from roughly 2,600 to roughly 21,000,
and it has no single value. Reproduce with
`raan_sensitivity.py`; the full argument is in section 5.1 of ASSUMPTIONS.md.

## The full filing: the other 500,000

Table 1 of the filing puts the other half of the 1,000,000 in shells inclined
near 30 degrees: 60 shells between 550 and 978 km, 30 orbital planes to a shell
(details under [Constellation](#constellation)). They are not sun-synchronous,
so they drift through every time of day and make no ring. Since December 2026
they are modeled too (`lsm.build_i30`), with the same two brightness models
and the same sky. Blacksburg at the equinox, whole sky, as in the first table:

| after sunset | unmitigated, ring | unmitigated, 30 deg | unmitigated, all | mitigated, ring | mitigated, 30 deg | mitigated, all | stars |
|---|---|---|---|---|---|---|---|
| 45 min | 12,522 | 7,656 | 20,178 | 0 | 0 | 0 | 13 |
| 58 min | 31,463 | 13,704 | 45,167 | 68 | 1,241 | 1,309 | 320 |
| 70 min | 37,798 | 15,284 | **53,081** | 2,502 | 3,068 | 5,570 | 1,536 |
| 80 min | 36,308 | 14,907 | 51,215 | 3,572 | 3,388 | **6,960** | 2,375 |
| 106 min | 24,639 | 12,175 | 36,814 | 615 | 1,970 | 2,585 | 2,564 |
| 120 min | 18,569 | 10,627 | 29,196 | 0 | 1,221 | 1,221 | 2,564 |
| 150 min | 8,899 | 7,342 | 16,241 | 0 | 151 | 151 | 2,565 |
| 198 min | 104 | 2,711 | 2,815 | 0 | 0 | 0 | 2,578 |
| 240 min | 0 | 501 | 501 | 0 | 0 | 0 | 2,599 |

The ring columns are the first table's, unchanged. Reproduce with
`python3 counts_full.py`.

Evening peaks by latitude and season, the whole filing, each at its own time,
with the shells' share in brackets:

| latitude | Sep equinox, unmitigated | Sep equinox, mitigated | Dec solstice, unmitigated | Dec solstice, mitigated | Jun solstice, unmitigated | Jun solstice, mitigated |
|---|---|---|---|---|---|---|
| 0 | 61,208 (25,009) | 8,635 (5,859) | 57,354 (24,544) | 7,548 (5,940) | 59,574 (24,532) | 7,677 (5,926) |
| 15 N | 62,349 (25,687) | 10,352 (7,158) | 78,388 (25,869) | 16,241 (7,862) | 42,673 (27,136) | 6,939 (6,939) |
| 28 N | 57,183 (19,510) | 12,233 (8,979) | 82,619 (20,712) | 24,108 (8,670) | 25,569 (21,728) | 9,710 (9,710) |
| 37.2 N | 53,100 (15,297) | 6,983 (3,406) | 78,173 (15,952) | 21,779 (3,000) | 15,651 (14,962) | 4,541 (4,541) |
| 45 N | 47,541 (10,144) | 4,154 (255) | 70,682 (11,347) | 19,099 (0) | 7,421 (7,421) | 851 (851) |
| 51.5 N | 40,894 (4,693) | 4,255 (0) | 60,849 (5,374) | 17,693 (0) | 1,239 (1,239) | 0 |
| 60 N | 35,040 (0) | 4,794 (0) | 49,927 (0) | 15,070 (0) | 0 | 0 |

Reproduce with `python3 counts_full.py peaks` (slow). The southern hemisphere
is close to the mirror image, with the solstices exchanged.

Four things follow.

**The shells matter from the equator to about 40 degrees, and little beyond
45.** No orbit of theirs reaches past 32 degrees of latitude, so from higher
latitudes they are seen low in the south (in the north at southern latitudes),
far away and faint. From 60 degrees they are never seen.

**They are brighter, one for one, in the mitigated case.** The shell
satellites that can be seen are mostly lit from in front: at Blacksburg's
equinox peak the median phase angle of those visible in the mitigated case is
41 to 49 degrees, where the ring's is 113 to 122, lit from the side. The
measured Starlink phase function rewards that by several magnitudes: at Blacksburg at the
equinox the brightest mitigated shell satellite is magnitude 3.2, against 5.0
for the ring. So at low latitudes the shells outnumber the ring in the
mitigated case, two to three to one at the equinox, and under the conventions
of Boley et al. (above 10 degrees, V < 5) the mitigated count at the 68-minute
peak goes from 0 to about 1,400.

**The quiet season goes.** The ring all but vanishes from mid-northern
evenings from late April to mid-August. The shells do not: at Blacksburg the
mitigated peak never falls below about 4,000 in any month, and the June
solstice has 15,651 unmitigated and 4,541 mitigated. Month by month
(`python3 seasonal.py 37.2 full`):

| date | unmitigated | mitigated | stars | mitigated / stars | mitigated visible |
|---|---|---|---|---|---|
| Jan | 79,348 | 19,422 | 2,706 | 7.2 | 50 to 172 min |
| Feb | 69,932 | 13,442 | 2,495 | 5.4 | 48 to 164 min |
| Mar equinox | 52,880 | 6,928 | 2,527 | 2.7 | 50 to 164 min |
| Apr 20 | 31,977 | 3,959 | 1,978 | 2.0 | 48 to 174 min |
| May 21 | 17,489 | 4,255 | 1,160 | 3.7 | 54 to 196 min |
| Jun solstice | 15,651 | 4,529 | 1,629 | 2.8 | 56 to 210 min |
| Jul 22 | 17,724 | 4,250 | 1,310 | 3.2 | 54 to 196 min |
| Aug 22 | 32,506 | 3,995 | 1,991 | 2.0 | 48 to 174 min |
| Sep equinox | 53,100 | 6,983 | 2,376 | 2.9 | 50 to 162 min |
| Oct | 71,319 | 13,909 | 2,350 | 5.9 | 48 to 164 min |
| Nov | 79,258 | 19,709 | 2,630 | 7.5 | 50 to 172 min |
| Dec solstice | 78,172 | **21,779** | 2,602 | **8.4** | 52 to 182 min |

**Measured on V3 instead.** Since 12 December 2026 the mitigated case can be
scaled from Starlink V3 (Mallama et al. 2026, arXiv:2612.15623) instead of Gen2
Mini; the table above, and every other one here, keeps Gen2 Mini. Scaled to
AI1's area the two have nearly the same mean, but V3 is fainter front-lit and
brighter side-lit, so with V3 the mitigated peak here is 1.4 to 2.3 times higher
from August to April and about 0.6 times as high from May to July
(`python3 seasonal.py 37.2 full v3`). Neither is a prediction of AI1. The
month-by-month comparison, the phase angles each was measured over and where
the counts are extrapolated are in Revision 12 of ASSUMPTIONS.md.

**They stay up longer.** At the equinox the mitigated case runs to about 160
minutes after sunset instead of 118, and the unmitigated case to about four and
a half hours instead of three and a third.

The shells' counts are steady: five random layouts agree to about 1% in both
models, against 15% for the ring's mitigated count, because they have 1,800
orbital planes where the ring has about a hundred. How the cap is shared is an
assumption: the filed group maximums add to 1,198,120 against the cap of
1,000,000, and each group is taken in proportion, which puts 500,000 in each
half. SpaceX could fill them differently. See Revision 8 in ASSUMPTIONS.md.

## Compared with today's Starlink

Since December 13, 2026 the app shows today's Starlink as well: the 11,154
satellites in CelesTrak's element set of 12 December 2026, in shells built from
their inclinations and altitudes, each drawn at its own size with the Gen2 Mini
measurements, and since December 21, 2026 shifted by its type (the first-generation
and direct-to-cell satellites brighter, each satellite with its own scatter; ASSUMPTIONS.md
Revisions 16 and 19). At Blacksburg at the evening peak, 27 to 48 of them are visible
across the whole sky, by month (11 to 22 drawn all as Minis, as before December
21), against 4,000 to 22,000 for the optimistic
Starmind case and 16,000 to 79,000 with no mitigation. The counts table also
gives the satellites over the IAU's recommended brightness limit for
astronomical research (magnitude 7.0 up to 550 km, fainter with altitude above
that), whatever the sky's brightness. ASSUMPTIONS.md Revision 13 has the method
and the month-by-month table (`starlink_today.py`, `lsm.build_starlink`).
Revision 14 has the limit as the IAU states it, and a caution: larger and
later samples put the Mini's mean 0.5 to 0.7 magnitudes brighter than the 2023
fit used, so the counts may still be low.

## Compared with China's CTC filings

Since December 17, 2026 the app also shows China's CTC-1 and CTC-2
constellations, filed with the ITU in December 2025: 96,714 satellites each in
3,660 planes from 300 to 21,500 km, taken plane by plane and satellite by
satellite from the filings (`ctc_filings.py`, `lsm.build_ctc`). They are drawn
as bright as the Chinese satellites measured so far, Qianfan or Guowang
(Mallama et al. 2024; Mallama & Cole 2025). At Blacksburg about 1,100 to 1,800
are visible at the evening peak as Qianfan, 2,300 to 3,400 as Guowang, in every
season. Filings are not plans to build, and the two may be alternatives.
The app shows Starmind, the CTC filings and today's Starlink on the same sky by
default (Starlink since December 21, 2026); each constellation can be switched
on or off. ASSUMPTIONS.md Revision 15.

## How high in the sky are they?

The commonest objection to these results is that a sun-synchronous ring is seen
nearly edge-on from the ground, so it hugs the horizon and leaves the sky
overhead alone. The first half is right.

| | equinox, no mitigation | equinox, optimistic | solstice, no mitigation | solstice, optimistic |
|---|---|---|---|---|
| median elevation | 16.1 deg | 35.9 deg | 19.2 deg | 38.0 deg |
| above 30 deg | 18.6% (7,020) | 71.3% (2,552) | 26.3% (16,369) | 70.5% (13,248) |
| above 60 deg | 1.6% (620) | 7.2% (259) | 4.2% (2,605) | 13.3% (2,503) |
| highest | 83.3 deg | 69.6 deg | 89.6 deg | 89.3 deg |

In the unmitigated case they do pile up low, and the median is only 15 to 20
degrees. But the tail is long: roughly a fifth to a quarter sit more than 30
degrees up, and near the
December solstice the ring reaches the zenith.

The counter-intuitive column is the optimistic one. **The better the mitigation,
the higher the survivors sit.** A faint satellite only clears the naked-eye
threshold when it is close, and close means overhead, since range and
extinction both punish the low ones. So the optimistic case is almost entirely a
high-sky population, median 36 to 38 degrees, with nothing below 10. If
mitigation works, what is left is not a glow near the horizon you can turn away
from. Reproduce with `elevation.py`.

### Earlier versions of this table

**Star counts, corrected.** Earlier versions counted stars from the isotropic
synthetic sky in `stars.py`, which spreads the standard whole-sky tabulation
evenly over the hemisphere. That overcounts what is really above the horizon
from Blacksburg at this date by about ten percent, and the dark-sky figure has
moved from 2,831 to 2,565. `counts_twilight.py` now counts real stars from the
HYG catalogue at the actual date and latitude. Only the star column changed;
no satellite number in this repository depends on it.

The first published version applied a flat V < 6 at every epoch and reported
66,300 at sunset. That is a *dark-sky* threshold, and applying it during bright
twilight credits the satellites with a detection limit the sky does not permit.
This improvement was suggested by @Obserfessor on X, and is now implemented.
`counts.py` still reproduces those figures, which remain valid as counts of satellites brighter than V = 6; it was
the phrase "visible to the naked eye" that did not hold at the early epochs.
The correction relocates the result rather than shrinking it.

## The two models

**Boley, Lawler & Rein 2026**, [arXiv:2608.02757](https://arxiv.org/abs/2608.02757),
their equation 2. A Lambertian sphere with zeta = albedo x area = 0.2 x 800 m2.
This is the authors’ idealized unmitigated reference case. It is implemented 
unchanged in `lsm.observe`.

Original model implementation and constellation files:
https://github.com/norabolig/odc_sky_impacts

**Mallama et al. 2023**, [arXiv:2306.06657](https://arxiv.org/abs/2306.06657).
The measured on-orbit phase function of Starlink Gen2 Mini in its brightness
mitigation mode, scaled to the AI1 area by making it 2.34 magnitudes
brighter; AI1 (1,000 m2) compared to the Mini's (116 m2) gives ratio 1,000/116.
Implemented in `lsm.observe_empirical`.

**Mallama, Cole, McNaught & Harrington 2026**,
[arXiv:2612.15623](https://arxiv.org/abs/2612.15623). The same for Starlink V3
(274 m2, so 1.40 magnitudes brighter for AI1), an alternative basis for the
mitigated case since December 12, 2026 (`emp="v3"`). Every table in this file
uses Gen2 Mini unless it says otherwise. See Revision 12 in ASSUMPTIONS.md.

The 1,000 m2 is 840 m2 of solar array (210 kW at 250 W/m2) plus 160 m2 of
radiator, the August 2026 design on
[SpaceX's Starmind page](https://www.spacex.com/spacexsi/starmind). Until the
December 2026 revision this file used the June 2026 design, 600 m2 plus 110 m2,
which gave 1.97 magnitudes. The unmitigated case keeps the 800 m2 of Boley et
al., which is theirs.

Gen2 Mini is used because it is the latest SpaceX design for which published
on-orbit photometry was available when this repository was prepared.

**The second column is an optimistic brightness reference case, not a prediction.** 
It assumes that the measured Gen2 Mini mitigation performance transfers 
directly to a spacecraft roughly nine times larger. [SpaceX states](https://starlink.com/public-files/BrightnessMitigationBestPracticesSatelliteOperators.pdf) that Gen2 
terminator tracking points the solar arrays away from the Sun and reduces 
available power by 25%. Whether AI1 can or will use the same maneuver has 
not been published. Differences in attitude, geometry, materials, and 
projected area could therefore produce a different result.

### What array orientation alone can do

Both cases above fix the attitude and ask how bright the result is. A separate
calculation turns the question around: model the solar arrays as flat plates,
turn them, and ask how much sky comes back for how much power given up.

![Satellites visible against power kept, Blacksburg](assets/orientation_headline.png)

A flat array has a dark side. Tilted only as far as needed, only where needed,
it hides its sunlit face from the whole night side for 5% of orbit-average power
at the equinoxes and 17% at the solstices. Terminator tracking over the whole
night side costs about a third. Once the sunlit face is hidden, what remains is
the rest of the spacecraft, which in this calculation is the mitigated case
above. Orientation of the arrays cannot do better than that, and the array
optics behind the in-between numbers are not validated. Tilted a few degrees
the other way, toward the ground, the same arrays would put mirror flashes of
about magnitude -9.5 on the night side at almost no cost in power, and could be
aimed. The Rubin study of orbital data centers ([Jangid et al.
2026](https://arxiv.org/abs/2610.31772)) assumes arrays tipped 20 degrees that
way as common practice, a margin for aging; the interactive version has it as a
choice, and ORIENTATION.md, section 6, gives what it does to the flashes.

The radiator is treated there too. Held exactly edge-on to the Sun, as SpaceX
shows it, it adds at most about 10% to the mitigated count. Two degrees off
edge-on with a gray or white finish, it adds thousands.

Assumptions, tables, glints and caveats are in [ORIENTATION.md](ORIENTATION.md).
It changes neither of the two cases above.

## Constellation

The constellation is constructed from Table 1 of SpaceX’s May 29, 2026 FCC
supplement. Every table in this file except the full-filing section uses the
sun-synchronous groups alone. The LTAN placement and RAAN spread are additional
modeling assumptions described below.

| altitude (km) | inclination (deg) | planes | node families |
|---|---|---|---|
| 565 - 585 | 97.7 | 10 | 2 |
| 707 - 744 | 97.2 | 22 | 2 |
| 967 - 1002 | 99.4 | 22 | 2 |

500,000 satellites, the sun-synchronous half of the filed 1,000,000 cap.
Dawn-dusk orbits, LTAN 06:00 and 18:00, with a 10 degree RAAN spread, which
is the "relaxed" case in Boley et al.

**The spread is the one number here that is not SpaceX's.** Everything else in
this table comes from the filing; the filed node tolerance is +/- 30 degrees and
this repository uses +/- 10, inherited from Boley et al. rather than derived. It
is the largest unforced assumption in the model and it changes the mitigated
column by a factor of two to three. Run `raan_sensitivity.py` for the sweep.

**The other half** (since December 2026, `lsm.build_i30`): the groups near 30
degrees inclination in the same table.

| altitude (km) | inclination (deg) | shells | planes per shell | satellites per plane, filed |
|---|---|---|---|---|
| 550 - 568 | 26 - 32 | 10 | 30 | 333 |
| 686 - 718 | 30 | 25 | 30 | 333 |
| 946 - 978 | 30 | 25 | 30 | 333 |

599,400 at the filed maximums, scaled to 500,000 (278 per plane). Within a
shell the 30 planes are evenly spaced in node; each shell's starting node is
random, since shells at different altitudes drift at different rates. The
first group's inclinations are spread evenly from 26 to 32 degrees across its
ten shells, lowest shell least inclined, because the filing gives only the
range. These satellites are taken to be the same AI1 design as the ring.

## Running it

Requires Python 3 and NumPy.

```
python3 counts_twilight.py      # the table above
python3 counts_twilight.py 4    # same, for a Bortle 4 site
python3 counts.py               # the earlier flat V < 6 version
python3 seasonal.py             # the same peak, month by month
python3 seasonal.py 55          # any latitude
python3 seasonal.py 37.2 full   # the full filing, ring and shells near 30 degrees
python3 seasonal.py 37.2 full v3  # the same, the mitigated case scaled from Starlink V3
python3 starlink_today.py starlink.json  # today's Starlink shells from a CelesTrak element set
python3 ctc_filings.py csvdir      # China's CTC-1 and CTC-2 planes from the ITU filings
python3 counts_full.py          # the full filing's evening, ring and shells side by side
python3 counts_full.py peaks    # the full filing by latitude and season
python3 raan_sensitivity.py     # how much the plane spread matters
python3 raan_sensitivity.py --dec
python3 elevation.py            # how high in the sky they sit
```

## Interactive version

**[sdross0.github.io/orbital-datacenter-brightness](https://sdross0.github.io/orbital-datacenter-brightness/)**

Any latitude, date and time, both brightness models, the real stars, and the
satellites moving, computed entirely in the browser. Nothing is sent anywhere,
and it works at any latitude, including polar night.

It is a port of the Python in this repository, not a separate model, and it
loads the exact constellation layout `lsm.build_sso` and `lsm.build_i30`
produce rather than generating its own. `validate_web.py` runs the same 34
cases through both and checks every count agrees: whole-sky satellites for both
models, satellites drawn against the local sky, and stars, across seasons,
latitudes, light pollution, both plane spreads, subsampled constellations and
the full filing, with its two halves counted apart. They match to the satellite.

Since 5 December 2026 it shows the full filing, 1,000,000 satellites, by
default. At 500,000 or fewer (the menu in its first line) it shows the
sun-synchronous ring alone, as before, and links made before then still open on
the ring with the numbers they showed.

Since 23 December 2026 a sentence above the sky gives the number of different
satellites visible at some point in 10 minutes of watching, for today's Starlink
and for Starmind in both cases, and the app says when a bright Moon is up but its
light is not included (ASSUMPTIONS.md Revision 20).

The site is the `docs/` folder: four static files, no server. It can be hosted
anywhere that serves plain HTML, or opened locally by double-clicking
`docs/index.html`. To rebuild it after changing the physics:

```
python3 export_web_data.py      # writes docs/data.js from lsm.build_sso and build_i30
python3 validate_web.py         # checks docs/physics.js against the Python
```

The older Streamlit version needs Python running on a server:

```
pip install -r requirements.txt
streamlit run app.py
```

`counts.py` also prints the min and max over ten minutes of orbital phase, so
you can see how stable the counts are: in the 66,300-satellite case it varies
by about 20 satellites over the interval. The epoch-to-epoch changes in the
table above are real, not sampling noise.

## Files

| file | what it is |
|---|---|
| `lsm.py` | photometry, orbit propagation, both brightness models, both halves of the filing |
| `counts.py` | reproduces the table |
| `counts_twilight.py` | the same counts with an epoch-dependent naked-eye limit |
| `seasonal.py` | the same peak month by month, at any latitude, ring or full filing |
| `counts_full.py` | the full filing: the ring and the shells near 30 degrees, side by side |
| `figure_evening.py` | the figure above |
| `solar.py` | solar declination and right ascension, and sunset for a latitude |
| `skymodel.py` | twilight sky brightness over the whole dome |
| `realstars.py`, `hyg_naked_eye.npz` | 8,913 real naked-eye stars, HYG database |
| `frame.py` | composes one ground frame: sky, stars, satellites |
| `twilight.py` | twilight sky brightness and limiting magnitude |
| `stars.py` | naked-eye star counts, from the standard catalogue tabulation |
| `spacing.py` | satellite-to-satellite spacing, three ways |
| `sensitivity.py` | how the counts move under a systematic brightness error |
| `raan_sensitivity.py` | how the counts move with the assumed plane spread |
| `elevation.py` | the distribution of elevation angle, low sky against high |
| `docs/` | the browser version: `index.html`, `app.js`, `physics.js`, `data.js`, and `worker.js`, which runs the physics off the page's thread |
| `export_web_data.py` | writes `docs/data.js`, the exact constellation and star catalog |
| `validate_web.py` | checks the browser physics against the Python, count for count |
| `app.py` | the older Streamlit version, which needs a Python server |
| `pano.py` | the whole dome as one panorama, for the app |
| `viewer.py` | the browser viewer: drag to look around, play the motion |
| `sky_view.py` | the app's bridge to the same physics the video uses |
| `plate.py` | flat-plate photometry and array attitude laws, for ORIENTATION.md |
| `orientation.py` | counts against power for each array attitude |
| `validate_plate.py` | what the Starlink photometry does and does not test in the plate model |
| `orientation_fig.py`, `orientation_results.csv` | the orientation figures and their numbers |
| `orientation_angles.py`, `orientation_aim.csv` | the three-angle schematic, and glints aimed at one observer |
| `surfaces.py`, `orientation_surfaces.csv` | the radiator and body as surfaces of their own, a sensitivity |
| `ORIENTATION.md` | array orientation against brightness: model, results, caveats |
| `ASSUMPTIONS.md` | every assumption, its provenance, and what is not modeled |

The ground renderer **is** included: `skymodel.py`, `realstars.py` and
`frame.py` produce the twilight frames. Every satellite drawn is one that beats
the sky brightness at its own position, so the number shown on a frame and the
dots in it agree by construction. Two parts of the video are left out: the
opening approach sequence, which needs Earth surface textures with their own
licensing, and the on-screen inset and labels, which are presentation rather
than physics.

Two conventions are in play and it is worth being explicit about which is which.
The tables above are **whole sky**, against the zenith limit, which is the right
basis for comparison with Boley et al. The video reports what is inside its own
95 degree frame, against the local sky at each point, which is about a quarter
of the sky and a stricter test. Peak values under each:

| | in the video's view | whole sky |
|---|---|---|
| no mitigation | 18,339 | 37,798 |
| best-case mitigation | 334 | 1,405 |

Neither is a correction of the other. They answer different questions. The
video was rendered with the June design of AI1, so its mitigated row is the one
above; with the August design the whole-sky figure is 3,572, and the video has
not been re-rendered.

## Other simulations
 
Independent renders of the same question, with their assumptions as their
authors describe them. Different models agreeing (or not) is more informative
than any one of them. Corrections and additions are welcome as an issue or
pull request.

- **SAT_LIGHT_SIM** ([papereater.itch.io/sat-light-sim](https://papereater.itch.io/sat-light-sim)), [@gottagitmony](https://x.com/gottagitmony). Interactive geometry model of the AI1 satellite (about 70 m span, white radiators) with a solar-array tilt slider and clusters of 8, including the ~30° inclined shells.
- **SpaceAtlas** ([spaceatlas.tech](https://spaceatlas.tech)), [@ApoStructura](https://x.com/ApoStructura). Physics-based ground view of all 1,000,000 satellites. Solar arrays always face the Sun, radiators edge-on, mirror-like bus; diffuse albedo 0.07 front and 0.05 back, then dimmed a further 2.3 mag for Starlink-style mitigation. Code not yet released. For White Horse Hill, Oxfordshire, on December 9, 2026 with the Sun 11° down, it shows 10,647 visible over the whole sky. This model's optimistic case gives about 4,900 to 5,300 at the same moment for the 500,000 sun-synchronous satellites alone.
- **A Complete History of the Earth's Sky**, [James Guillochon](https://x.com/spallingerrer) ([interactive site](https://earthsky.astrocrash.net), [write-up](https://hub.valency.io/works/W_bp2brkcc)). Reconstructs the sky across Earth's history; a megaconstellation in the year 2100 is one scenario. Satellites reach about magnitude −0.6 at best and about 5 typically, with brief glints to −4 or −5 off mirrored surfaces, which this model does not include.
- **Run The Sim**, [@RunTheSimLab](https://x.com/RunTheSimLab). Video ["Your sky in 2040,"](https://x.com/RunTheSimLab/status/2126588540641575166) 1,000,000 satellites, with about 41,000 bright enough to see if the arrays shine like today's Starlinks.

## Declaration of generative AI and AI-assisted technologies

During the preparation of this work the author used Claude to assist with
writing and refining the simulation code, cross-checking numerical results,
and editing text for clarity. The author reviewed and verified all output,
independently confirmed the numerical results against the published models
they implement, and takes full responsibility for the content.

To be specific about what this does and does not mean, because the
distinction matters for a piece of work whose subject is a picture of the
sky:

- **The imagery is not generative AI.** Every satellite in the video sits at
  a position produced by an orbit propagator, and its brightness comes from
  a published photometric model evaluated at that position. Nothing was
  drawn, imagined, upscaled, or inpainted by an image model.
- **The physics is not mine and is not an AI's.** Both brightness models
  come from manuscripts submitted to arXiv and are implemented unchanged. The
  constellation geometry comes from SpaceX's filing. Where I have made an
  assumption, it is listed in `ASSUMPTIONS.md` with its source.
- **The numbers are checkable.** `counts.py` reproduces every figure quoted,
  from `lsm.py`, using numpy alone. If the code is wrong, the error is
  visible and fixable, and I would rather someone find it than not.

## License

MIT for the code. Please cite the papers above for the models, which are
theirs, not mine.
