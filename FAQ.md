# FAQ

Common questions about the twilight simulation and the two brightness models.

Quotations attributed to SpaceX below are from "Brightness Mitigation Best
Practices for Satellite Operators," SpaceX, at
https://starlink.com/public-files/BrightnessMitigationBestPracticesSatelliteOperators.pdf

## Doesn't SpaceX plan to mitigate this?

Yes, and the blue column already assumes they do. It is built from the
measured on-orbit photometry of a Starlink satellite that is *currently
flying in its brightness mitigation mode*. It is not a guess about what
mitigation might achieve. It is what mitigation has already achieved on real
hardware, scaled up for the larger spacecraft.

So the blue column is not the optimistic-because-hopeful case. It is the
optimistic-because-measured case. The open question is whether that
performance transfers to a satellite roughly nine times larger with a
different shape.

## Which Starlink is it measured on?

Starlink V3 (Mallama et al. 2026), unless you choose Gen2 Mini (Mallama et al.
2023) under "Starmind, optimistic" in the panel. Gen2 Mini was the default until December
2026, and every number published before December 12, 2026 uses it; links made
before then still open with it. SpaceX has said AI1 uses
scaled-up V3 solar technology, which makes V3 the more relevant measurement, but
not that AI1 will have V3's optics or attitude control. Scaled to AI1's area the
two have nearly the same mean brightness; V3 is fainter front-lit and brighter
side-lit, so the seasons come out differently. The sky, the table and the charts
name the one shown, and a shared link keeps it. Details: Revision 12 of
ASSUMPTIONS.md.

## How does this compare with Starlink now?

"Today's Starlink" is on the sky by default (its checkbox in the counts table). It
shows the 11,154 Starlink satellites in orbit in December 2026, each drawn with
the measured brightness of its type: the older first-generation satellites and the
direct-to-cell ones brighter than the Gen2 Mini, with each satellite's own scatter about the measured curve.
From a dark site at mid-northern latitudes about 25 to 50 are visible across
the whole sky at the evening peak, depending on the month. The Starmind
filing's optimistic case is a few thousand to about twenty thousand at the same
moment, depending on the season. Unticking "by satellite type" draws every one
as a Mini, as the app did until December 21, 2026 (about 10 to 20).
ASSUMPTIONS.md Revisions 13, 14, 16 and 19.

## The app says 0 Starlinks, but I went out and saw some. Why?

The table counts one moment, and each Starlink is bright enough to see for only a
minute or two. The line under the Starlink row gives the number of different ones
visible at some point in the next 10 minutes, across the whole sky. It can be
several when the count at the moment is 0. Nobody watches the whole sky at once,
so expect to notice fewer. It stands for a typical sky at that place, date and
time, not tonight's actual passes. ASSUMPTIONS.md Revision 20.

## Why does the app say the Moon is not included?

The Moon's light is off unless you turn it on, so that the numbers match those
published before the Moon was added. Near full Moon that matters a great deal: on
December 21, 2026 from a suburban sky at 37 degrees N, about 69 Starlinks show in
10 minutes without the Moon and about 4 with it. So when the Moon is up at night
and bright enough to matter, the sky and the sentence above it say that its light
is left out, with a link that turns it on.

## The table shows 0 in the whole sky but some in this view. How?

The whole-sky count tests every satellite against the brightness of the sky
overhead, the convention of the published tables. The picture and the in-view
count test each satellite against the sky where it is. In twilight and moonlight
parts of the sky are darker than overhead, and satellites there can show while
the whole-sky count is 0. The table says so when it happens.

## What about China's constellations?

They are on the sky by default, with Starmind and today's Starlink; switch any off with
its checkbox in the counts table. The CTC constellation is CTC-1 and
CTC-2, filed with the ITU in December 2025, 193,420 satellites, with every
orbit as filed. Nothing is published about how bright they would be, so they
are drawn like the Chinese satellites measured so far (Qianfan or Guowang). At
mid-northern latitudes that is about 1,000 to 3,500 visible at the evening
peak, in every season. ASSUMPTIONS.md Revision 15.

## Musk said the radiator is knife-edge to the Sun. Doesn't that solve it?

Reference is the video you can find at the SpaceX Starmind site: https://www.spacex.com/spacexsi/starmind

[![Proposed Starmind AI1 satellite](assets/Starmind-AI1-satellite.png)](https://www.spacex.com/spacexsi/starmind)

*The June 2026 design, from that video. The page's text now gives the August
2026 design: 75 m wingspan, 30 m deployed height, a 160 m2 radiator and a
210 kW array. The numbers in this repository use the August design.*

It's a good design choice. The
same description has the solar arrays held face-on to the Sun, and the
arrays are the large area. A radiator presenting its edge contributes very
little reflecting surface either way. The array orientation is what drives
the brightness, and pointing arrays at the Sun is what a data center in
orbit has to do to make power.

How exactly the edge is held matters. ORIENTATION.md, section 7, treats the
radiator as a surface of its own. Held exactly edge-on to the Sun it is lit only
by the Earth and adds at most about 10% to the mitigated count. Turned 2
degrees off edge-on, with a gray or white finish, it adds thousands. The finish
and the pointing accuracy are not published.



## Why not use Starlink V3 data? Isn't that what AI1 is based on?

Because there isn't any. V3 has flown once, on a suborbital path with a
perigee around 43 km. It reentered in roughly 20 minutes and was never
cataloged, so nobody has measured its brightness on orbit. Gen2 Mini is the
most recent SpaceX hardware that has actually flown in a stable orbit and
been photometrically characterized, which is why it is the anchor.

## Are these visible to the naked eye, or only in a long exposure?

Naked eye. The threshold is V = 6, the conventional limit for unaided
vision at a dark site, and atmospheric extinction is applied. Nothing here
is a stacked or long-exposure astrophotograph.

This is also the standard SpaceX sets for itself. Its brightness mitigation
document states the goal as making its satellites "invisible to the naked
eye when they are on station serving users." The metric used here is theirs,
not one invented for this simulation.

## Wouldn't a long exposure show far more of them?

Fewer than you would expect, and this is the opposite of most people's
intuition about cameras.

A star holds still. A satellite does not: at the rates in these frames a
typical visible one crosses the sky at about 0.2 degrees per second, so in a
30 second exposure it draws a streak roughly 5 degrees long. The light that
would have piled up in one spot is smeared along that streak instead, and any
given pixel is only illuminated for the time the satellite takes to cross it,
about 30 milliseconds. Opening the shutter longer makes the trail longer. It
does not make it brighter.

So a 30 second frame goes several magnitudes deeper on stars and hardly any
deeper on satellites. Matched filtering along a known trail recovers some of
the loss, but nothing like the depth a static point source gets. The practical
consequence is that a photograph of this sky would show a *lower* ratio of
satellites to stars than the naked eye sees, not a higher one.

This is why the counts here are naked-eye counts and why that is the harder
test rather than the softer one. It is also why the renders show points rather
than trails: they are instantaneous, which is what an eye integrating over
roughly a tenth of a second sees, not what a camera records.

## Isn't this only a twilight problem?

It is a *late* twilight problem, which is not the same thing.

The headline table applies V < 6 at every epoch, and that is a dark-sky
threshold. Correcting for how bright the twilight sky actually is
(`twilight.py`), nothing is visible in either case for roughly the first 25
minutes after sunset. The unmitigated count then climbs to a peak near 68
minutes and is still around 18,000 two hours out, reaching zero at about
3 hours 20 minutes. At an equinox the mitigated count peaks at about 3,600,
about level with the stars visible at the same moment, and is gone by two
hours.

So the effect does not land at sunset, when nobody could see it anyway. It
lands in the window when the sky is dark enough to observe.

Note the words "at an equinox". That turns out to matter a great deal, and
not in the direction I first assumed. See the next question.

## Does the time of year matter?

More than anything else in this analysis, and I had this wrong until August.

Every number quoted above is for an equinox, which is close to the quietest
point of the year for the mitigated case. Whole sky from Blacksburg, each
model at its own peak:

| date | unmitigated | mitigated | stars | mitigated visible for |
|---|---|---|---|---|
| Mar equinox | 37,568 | 3,514 | 2,527 | 58 min |
| Jun solstice | 759 | 0 | 917 | not at all |
| Sep equinox | 37,803 | 3,576 | 2,376 | 58 min |
| Dec solstice | 62,272 | **18,779** | 2,602 | **130 min** |

*Mitigated equinox figures in this table are single-realisation values and carry about 15% scatter from the random placement of orbital planes; read them to two significant figures at most. See section 5.2 and Revision 7 of ASSUMPTIONS.md.*

Between about 25 April and 16 August the mitigated case is never visible at
all from this latitude, because those satellites spend the night in Earth's
shadow. From September through March it matches or exceeds the star count, by
roughly seven to one near the December solstice, and is visible for about two
hours rather than one.

The mechanism is phase angle. A dawn-dusk orbit is fixed relative to the
day-night line but not relative to the Sun's declination, so the
Sun-satellite-observer angle swings through the year. Near a solstice the
satellites are nearly front-lit, at phase angles around 11 degrees, where the
measured Gen2 Mini phase function is 3.64 magnitudes; near an equinox they are
side-lit at 94 degrees or more, where it is 8.03. That is a factor of about 58
in reflected light, and it falls almost entirely on the mitigated column
because the idealized Lambertian sphere has a much weaker phase dependence.

**This corrects something I said publicly.** I described the optimistic case
as staying below the star count. With the June 2026 design of AI1 it did at an
equinox. With the August design, used here since December 2026, it is about
level with the stars even then. It is not a floor, and
its own seasonal range is larger than the gap between the two models on the
date the video shows. Run `seasonal.py` to reproduce the table.

## It's a ring seen edge-on. Won't they all sit on the horizon?

Partly. They do pile up low: from 37 N at an equinox the median visible
satellite is about 16 degrees above the horizon, which is roughly a fist and a
half at arm's length.

But the tail is long. Nearly a fifth are more than 30 degrees up, and near the
December solstice a quarter are, and the ring reaches the zenith. "On the
horizon" describes where most of them are, not where they stop.

The optimistic column runs the other way, which surprises most people. Its
median is 36 to 38 degrees and none of it is below 10. A faint satellite
only clears the naked-eye limit when it is close, and close means overhead,
since range and atmospheric extinction both punish the low ones. **The better
the mitigation, the higher in the sky the survivors sit.** If mitigation works,
what remains is not a band near the horizon you can turn away from.

Run `elevation.py` for the full distribution.

## Can I hold my phone up to the sky and see them where they would be?

Yes. On a phone or tablet, "Point at the sky" under the sky fills the screen with it and turns the view as you
move the phone, from its motion sensors and compass (iPhones ask for permission first). After dark it jumps to the
present moment, so the stars match; in daylight it shows the evening chosen and says so. The compass can be off by 5 to 15 degrees; drag sideways to line the view up with a star
you know. The satellites show where they would be thick and how they would move at that hour, not individual
passes to wait for.

## What single assumption here is most likely to be wrong?

The spread of the orbital planes in node. Everything else about the
constellation comes from SpaceX's filing; that one is inherited from Boley et
al.'s "relaxed" case at +/- 10 degrees, while SpaceX filed +/- 30.

It barely touches the unmitigated column and it moves the mitigated column by
about a factor of three at an equinox. It also damps the seasonal swing: at
+/- 10 the optimistic case is roughly six times larger at the December
solstice than at an equinox, and at the filed +/- 30 it is only about 1.4 times
larger. Run `raan_sensitivity.py`, and see section 5.1 of ASSUMPTIONS.md for
what that does to claims made in earlier versions of this repository.

## Why do they go dark at all? I thought sun-synchronous orbits stay lit.

Only above about 1,391 km. Sun-synchronous precession tracks Earth's pole,
not the ecliptic, and Earth's axial tilt swings the shadow cone through the
orbit plane over the year. The filed altitudes, 565 to 1,002 km, are all
below that threshold, so these satellites do pass through eclipse.

SpaceX describes the same effect in its own brightness mitigation document:
satellites at 1,200 km "are visible at midnight to observatories like the
Vera Rubin Observatory," while SpaceX's own lower satellites are not. The
zero in the last row of the table is that physics, not a modeling choice.

## Doesn't the terminator maneuver cost SpaceX power? Why would AI1 skip it?

It costs 25%. SpaceX states in the same document that pointing the arrays
away from the Sun at the terminator "results in a 25% reduction in available
power for the satellite," and that the second-generation satellite was
specifically designed to accommodate it.

That is a real commitment and worth crediting. But Gen2 is a communications
satellite, and giving up a quarter of its power costs it some link capacity.
AI1 is a data center. Power *is* the product, and the compute it sells is
what that power buys. Whether the same trade is affordable when it comes
directly out of the revenue-generating function has not been addressed
publicly. This is the single largest unknown behind the gap in the table.

## What about satellites that are not in their normal operating attitude?

Neither model accounts for them, and both are floors because of it. SpaceX's
own document lists four phases where its satellites are expected to be
brighter than their on-station brightness: the first orbits after launch,
orbit raise (where they explicitly "aren't able to perform solar array
off-pointing"), station-keeping and collision-avoidance burns, and deorbit.

For a constellation of 500,000 satellites with finite service lifetimes, a
meaningful number are in one of those phases at any given moment. Add the
roughly 1% on-orbit failure rate seen in Starlink, where an uncontrolled
satellite tumbles and can glint off 800 m2 of surface, and the real sky is
brighter than either column here.

## How far apart are the satellites from each other?

Three answers, because it depends what you mean.

**Along a single orbit**, roughly 10 km. Each plane holds about 4,200 to
4,800 satellites spread evenly around a circumference of about 44,000 km.
This number is solid: it follows directly from the filed counts and the
orbit size.

**Nearest neighbour in 3D**, a median of about 7 km. Treat this one as
indicative rather than precise. The satellites here are given random
phasing within each plane, because SpaceX has not published its phasing
scheme. A real constellation is phased deliberately to control close
approaches, so the low tail of this distribution is an artifact of the
model and should not be read as a conjunction analysis.

**How far apart they look**, about 0.8 degrees for two neighbours in the
same train passing overhead. That is the 10 km along-track gap divided by
the roughly 750 km range, so a little wider than the full Moon, which is
0.52 degrees across.

That figure shrinks toward the horizon, because the same 10 km is seen from
farther away:

| elevation | range | apparent separation |
|---|---|---|
| 90 deg | 750 km | 0.76 deg |
| 45 deg | 1,010 km | 0.57 deg |
| 30 deg | 1,316 km | 0.44 deg |
| 10 deg | 2,262 km | 0.25 deg |
| 0 deg | 3,183 km | 0.18 deg |

This is why the rings read as continuous bands low in the sky and resolve
into separate points higher up. It is geometry, not a rendering effect.

Averaged a different way, over all satellites visible anywhere above the
horizon at sunset, the density works out to 3.2 per square degree under the
no-mitigation model and 0.78 under the mitigated one.

Run `spacing.py` to reproduce these.

## What about light pollution? Most people cannot see 1,612 stars anyway.

True, and it does not work the way you might expect. Raising the sky
background removes faint stars and faint satellites together, so the
question is which loses more.

| limiting magnitude | site | stars | no-mitigation | mitigated |
|---|---|---|---|---|
| V < 6 | dark rural | 1,612 | 66,316 | 16,082 |
| V < 5 | outer suburb | 515 | 59,035 | 5,395 |
| V < 4 | suburban | 165 | 46,270 | 1,052 |
| V < 3 | inner city | 59 | 33,663 | 0 |

Light pollution separates the two models rather than equalising them. The
mitigated satellites are faint, so city light erases them completely. The
unmitigated ones are bright enough to punch through.

The same holds with the twilight correction applied. At the unmitigated peak,
68 minutes after sunset, counting only satellites above 10 degrees:

| site | naked-eye limit | unmitigated | mitigated | stars | ratio |
|---|---|---|---|---|---|
| pristine, Bortle 1 | 5.89 | 27,567 | 2,092 | 1,394 | 20:1 |
| rural, Bortle 3 | 5.64 | 26,784 | 792 | 1,052 | 25:1 |
| rural/suburban, Bortle 4 | 5.46 | 26,036 | 435 | 872 | 30:1 |
| suburban, Bortle 5 | 5.06 | 24,557 | 27 | 553 | 44:1 |
| city, Bortle 8 | 3.49 | 13,995 | 0 | 94 | 149:1 |

The ratio is unmitigated satellites to stars.

Stars fall away faster than bright satellites do, so the satellites become a
larger share of what is left, not a smaller one. Kyba et al. (2023, Science
379, 265) find skyglow rising about 9.6% per year, equivalent to the naked-eye
limit falling 0.044 magnitudes per year, which pushes this the same way over
time. Run `counts_twilight.py 4` for a Bortle 4 site.

## The filing says 1,000,000 satellites. Why simulate 500,000?

Until December 2026 this repository simulated only the sun-synchronous
groups, roughly half the filed cap. That half makes the ring, and every table
published before then, including those quoted in the press, is for it alone.

The other half sits in shells near 30 degrees inclination. It is now modeled
as well, and the interactive version shows all 1,000,000 by default (choose
500,000 for the ring alone). The shells add most at low and mid latitudes.
At Blacksburg's equinox peak they take the unmitigated count from about
38,000 to 53,000 and the mitigated count from about 3,600 to 7,000. They also
keep satellites in the summer sky, when the ring is nearly gone. From 50
degrees north and beyond they add little. See "The full filing" in the README
and Revision 8 in ASSUMPTIONS.md.

## Aren't there already thousands of satellites? What's different?

Scale. There are currently something on the order of 10,000 active
satellites in total. This is a single proposed constellation roughly fifty
times that number, concentrated in dawn-dusk orbits, which are exactly the
orbits that stay sunlit while the ground below is dark.

## With 500,000 satellites, doesn't a small brightness error get multiplied?

Yes, and the amplification is very uneven. It lands almost entirely on the
optimistic model.

Shifting every satellite by a systematic error in magnitude and recounting
at sunset:

| systematic error | unmitigated | optimistic mitigated |
|---|---|---|
| 0.5 mag brighter | 68,283 | 24,396 |
| 0.1 mag brighter | 66,771 | 18,042 |
| as modeled | 66,316 | 16,083 |
| 0.1 mag fainter | 65,848 | 14,746 |
| 0.5 mag fainter | 63,656 | 9,832 |
| 1.0 mag fainter | 59,035 | 5,396 |

Locally that is about 445 satellites per 0.1 mag in the unmitigated case,
0.7% of its count, against about 1,540 per 0.1 mag in the mitigated case,
9.6% of its count. The December 2026 move from the June to the August design
of AI1 is a case in point: 0.37 magnitude brighter, and the mitigated equinox
peak went from about 1,400 to about 3,600.

The reason is where each population sits relative to the naked-eye
threshold. Unmitigated, the satellites are far brighter than V = 6, so
moving the threshold slightly barely changes how many clear it. Mitigated,
they sit right at the limit, so a small error sweeps a large fraction
across it.

The practical consequence is that the missing number matters most precisely
where the outcome is most favourable. An AI1 magnitude good to a tenth of a
magnitude would be worth far more than one good to half a magnitude, and
either would be worth more than the range in this table.

Run `sensitivity.py` to reproduce it.

## What limiting magnitude do you actually use?

It depends which script you run, and this matters more than it sounds.

`counts.py` uses a flat V < 6 at every epoch. That is the conventional
dark-sky naked-eye limit, and it is only appropriate once the sky is dark. It
is roughly right 90 minutes after sunset, where the proper limit is 6.49, and
badly wrong at sunset, where the sky is far too bright for anything near V = 6
to be seen.

`counts_twilight.py` recomputes the limit at every step from the solar
elevation, using an empirical zenith sky-brightness fit anchored to the
Paranal twilight photometry of Patat et al. (2006), then the Schaefer
naked-eye limiting-magnitude relation. It optionally adds artificial skyglow
by Bortle class.

It also reports counts under the stricter conventions of Boley, Lawler & Rein:
satellites above 10 degrees elevation rather than merely above the horizon,
V < 5 rather than V < 6, and counts shown only once the Sun is 6 degrees or
more below the horizon. Those are the numbers to compare against their paper.
Under their conventions the unmitigated count at the 68-minute peak is about
24,000 and the mitigated count is 15, zero from 75 minutes on; the brightest
mitigated satellite at the peak is V = 5.00. Earlier in twilight, where a flat
V < 5 is deeper than the sky allows, the mitigated count under those
conventions is about 1,800 at 38 minutes.

## Isn't the simulation just tuned to look alarming?

The counts are the claim, and they are reproducible from the code with
numpy alone. Both brightness models come from published papers and are
implemented unchanged. The renderer's exposure and glow settings are a
presentation choice with no physical meaning, which is why the renderer is
not included and the count script is.

## Was this made with AI?

The imagery is not generative AI. Every satellite in the video is at a
position computed from an orbit propagator, and its brightness comes from
a published photometric model. Nothing in it was drawn, imagined, or
inpainted by an image model.

AI was used as a coding and writing assistant. See the declaration at the
end of the README for the specifics.

## Are you against this being built?

No. The point of showing two models rather than one is that the outcome is
not determined yet. The gap between the columns is a design decision that
has not been made public. If the mitigation transfers, this is a manageable
twilight effect. That is a good outcome and it is worth knowing whether it
is the one we are getting.

## What single number would settle this?

An expected visual magnitude for AI1 with its phase function, at a stated
range and attitude. One published curve collapses the entire range in this
simulation. Everything else here is an attempt to bracket a quantity that
SpaceX already knows and has not released.

## Why Blacksburg, Virginia?

It is where I am, and at 37 degrees north it is a fairly typical
mid-latitude site. Counts increase toward higher latitudes, where
dawn-dusk orbits spend more time sunlit relative to the observer, and
decrease toward the equator.
