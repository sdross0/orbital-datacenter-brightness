/*
 * Physics for the browser version. A line-by-line port of the Python in this
 * repository, not a reimplementation:
 *
 *   lsm.py        orbits, eclipse, both brightness models
 *   solar.py      solar declination, right ascension, sunset
 *   twilight.py   zenith sky brightness and naked-eye limiting magnitude
 *   skymodel.py   sky brightness across the dome
 *   realstars.py  the HYG star catalog
 *
 * JavaScript arithmetic is double precision, the same as numpy, and the
 * constellation is loaded from the exact layout lsm.build_sso and build_i30 produce
 * (export_web_data.py), so the counts here are the counts in the README.
 * validate_web.py checks that.
 *
 * Works in a browser (window.ODC) and in Node (require) so it can be tested
 * against the Python directly.
 */
(function (root) {
  "use strict";

  var DEG = Math.PI / 180;
  var R_E = 6378.137;               // km, equatorial, as Boley et al. use
  var MU = 398600.4418;
  var K_EXT = 0.15;                 // mag per airmass
  var V_SUN = -26.77;
  var ZETA = 0.2 * 800.0;           // m^2, albedo x cross-section
  var BOLEY_K = 2.0 * ZETA / (3.0 * Math.PI * Math.PI);
  // The mitigated case: a measured Starlink phase function at 1,000 km, scaled to AI1's
  // 1,000 m2 by area (lsm.EMPIRICAL). lo..hi: the phase angles (deg) the observations cover;
  // outside them the quadratic is extrapolated.
  //   mini23  Gen2 Mini, Mallama et al. 2023 (arXiv:2306.06657) Fig 5, 116.03 m2. The default,
  //           and the model of every number published before December 2026.
  //   v3      Starlink V3, Mallama, Cole, McNaught & Harrington 2026 (arXiv:2612.15623) Fig 5,
  //           274.22 m2.
  var EMPIRICAL = {
    mini23: { phase: [2.630, 0.1065, -0.0005167], area: 116.03, lo: 25, hi: 127 },
    v3: { phase: [5.68, 0.0336, -2.41e-4], area: 274.22, lo: 11, hi: 138 }
  };
  Object.keys(EMPIRICAL).forEach(function (k) {
    EMPIRICAL[k].dmag = 2.5 * Math.log10(1000.0 / EMPIRICAL[k].area);
  });
  // Today's Starlink (variant "sl", lsm.build_starlink): the Gen2 Mini measurements at the
  // Mini's own size, for every satellite (lsm.EMPIRICAL["sl"])
  EMPIRICAL.sl = { phase: EMPIRICAL.mini23.phase, area: EMPIRICAL.mini23.area, lo: EMPIRICAL.mini23.lo,
                   hi: EMPIRICAL.mini23.hi, dmag: 0.0 };
  // China's CTC filings (variant "ctc", lsm.build_ctc), drawn as the Chinese satellites measured so
  // far, at their own size: Qianfan's measured phase function, 0.01047 mag per degree (Mallama et
  // al. 2024), at the mean 1,000-km magnitude at 90 deg of Qianfan (5.24) or Guowang (4.21)
  // (Mallama & Cole 2025). lsm.EMPIRICAL["ctcq"], ["ctcg"].
  var CTC_SLOPE = 0.01047;
  EMPIRICAL.ctcq = { phase: [5.24 - 90 * CTC_SLOPE, CTC_SLOPE, 0.0], lo: 40, hi: 140, dmag: 0.0 };
  EMPIRICAL.ctcg = { phase: [4.21 - 90 * CTC_SLOPE, CTC_SLOPE, 0.0], lo: 40, hi: 140, dmag: 0.0 };
  // The IAU's recommended brightness limit for astronomical research (IAU CPS 2024,
  // arXiv:2412.08244, Box 1): V fainter than 7.0 for satellites up to 550 km, and than
  // 7.0 + 2.5 log10(altitude / 550 km) above. Counted for each satellite at its apparent
  // magnitude, whatever the sky's brightness (sky_view.bright_count).
  // Today's Starlink by satellite type (option S.slt, opts.slt; starlink_types.py, December 2026).
  // Off by default: every Starlink is drawn as a mitigated Gen2 Mini (Revision 13). With it on,
  // each satellite is one of Gen1 Original, Gen1 VisorSat, Gen1 Post-VisorSat (v1.5), Gen2
  // (Mini and optimized Mini, on the Mini curve) or direct-to-cell (below), by the share of each in
  // its shell (GCAT bus and launch date, CelesTrak elements of 20 December 2026), and brighter
  // than the Mini curve by Mallama et al. (2023, arXiv:2306.06657) Table 3: means at 1,000 km of
  // 6.08, 7.00 and 6.34 against 7.87. On top, each satellite has its own offset from a normal
  // distribution of SL_SIGMA mag, the scatter about the Mini phase curve of Mallama's measured
  // points (Fig. 5, read off the figure: 0.59). SL_TYPES_CUM: per shell (starlink_shells.csv
  // order, one group each), the cumulative shares of Original, VisorSat and Post-VisorSat.
  var SL_DMAG = [7.87 - 6.08, 7.87 - 7.00, 7.87 - 6.34, 0.0], SL_SIGMA = 0.59;
  var SL_TYPES_CUM = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.1801,0,0,0,0,0,0.1801,0,0,0,0,0,0.5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.4286,0,0,0.4545,0,0,0.8824,0,0,0.5556,0,0,0,0,0,0,0,0,0.1111,0,0,0,0,0,0,0,0,0,0,0,0.1952,0,0,1,0,0,0,0,0,0,0.0188,0.1049,0.3805,0.0188,0.1049,0.3805,0.0188,0.1049,0.3805,0.0188,0.1049,0.3805,1,1,1,0.1429,0.2143,1,0,0.3333,0.8333,0.4,0.4,1,0.2,0.4,1,0.2,0.4,0.9333,0.25,0.5833,0.9166,0.0769,0.3846,0.6923,0.1538,0.4615,0.4615,0.1667,0.6667,0.9167,0.3514,0.7838,0.946,0.2464,0.6522,0.971,0.0348,0.1043,0.1792,0.0721,0.5406,0.982,0,0.5188,0.9925,0.0085,0.2051,0.9914,0.0615,0.4923,0.9538,0,0.7759,0.9483,0.1852,0.5185,0.8889,0.1176,0.647,0.8823,0.0455,0.7955,1,0.0526,0.5789,0.7894,0.0092,0.3303,0.9725,0,0.0006,0.2394,0.0045,0.009,0.3081,0.1667,0.1667,1,0.5,0.5,1,0.0769,0.3077,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0.495,0,0,0.495,0,0,0,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0.495,0,0,1,0,0,1,0,0,0.6,0,0,1,0,0,0.4427,0,0,0.495,0,0,0.495,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0.75,0,0.0007,0.1377,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0.0007,0.1377,0,0.0007,0.1377,0,0.0007,0.1377,0,0.0007,0.1377,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,1,1,0,1,1,0,1,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0.0007,0.1377,0,0.0007,0.1377,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,0.1083,0,0,1,0,0,0,0,0,0];
  // Direct-to-cell satellites have a measured curve of their own: Mallama et al. (2025,
  // arXiv:2502.03651) Table 1, "DTC Late", their brightness since SpaceX began dimming them, V at
  // 1,000 km. The points of its Fig. 3 lie in two groups, most near the Minis and about one in eight
  // two or more magnitudes brighter than the curve, so each satellite's offset from the curve is one
  // of 20 equally likely values read from those points (magnitudes, ASSUMPTIONS.md Revision 19),
  // not a normal deviate. SL_DTC: their share of each shell.
  var DTC_PHASE = [3.365, 0.06376, -1.716e-4, -1.139e-6];
  var DTC_RES = [-3, -2.54, -2.01, -1.19, -0.76, -0.46, -0.23, -0.09, 0.11, 0.24, 0.38, 0.46, 0.56, 0.65, 0.73, 0.8, 0.96, 1.13, 1.29, 1.7];
  var SL_DTC = [0,0,0,0,0,0.091,0,0.091,0,0,0,0,0,0,0.982,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.0632,0.0632,0.0632,0.0632,0,0,0,0,0,0,0,0,0,0.0417,0.027,0.0145,0.8182,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  function slIsDtc(gi, id) {
    return SL_DTC[gi] > 0 && (hash32(3 * id + 0x2545F491) + 0.5) / 4294967296 >= 1 - SL_DTC[gi];
  }
  function dtcMag(pd, id) {          // V at 1,000 km, no extinction
    return DTC_PHASE[0] + pd * (DTC_PHASE[1] + pd * (DTC_PHASE[2] + pd * DTC_PHASE[3])) +
      DTC_RES[Math.floor((hash32(3 * id + 0x71C9A2D5) + 0.5) / 4294967296 * DTC_RES.length)];
  }
  function slOffset(gi, id) {
    // brighter than the Mini curve by this many mag: the satellite's type, then its own scatter
    var u = (hash32(3 * id + 0x2545F491) + 0.5) / 4294967296, b = gi * 3, j = 3;
    if (u < SL_TYPES_CUM[b]) j = 0; else if (u < SL_TYPES_CUM[b + 1]) j = 1; else if (u < SL_TYPES_CUM[b + 2]) j = 2;
    return SL_DMAG[j] + SL_SIGMA * gauss2(id + 0x3C6EF372)[0];
  }

  var V_IAU = 7.0, H_IAU = 550.0;
  function iauLimit(altKm) { return V_IAU + 2.5 * Math.log10(Math.max(altKm, H_IAU) / H_IAU); }
  function empirical(key) { return EMPIRICAL[key] || EMPIRICAL.mini23; }
  var NELM_MAX = 7.93;              // limiting_mag as the sky goes to black
  var ALT_MIN_COUNT = -0.005;       // rad, the whole-sky counting convention
  var SIN_ALT_MIN = Math.sin(ALT_MIN_COUNT);

  // Glints (glints.py, ORIENTATION.md section 6): the solar array as a flat
  // mirror facing the Sun, off by a fixed pointing error per satellite.
  var PLATE_V_SUN = -26.74;         // plate.V_SUN
  var OMEGA_SUN = 6.80e-5;          // sr, solid angle of the Sun's disk
  var SUN_RADIUS = 0.2666 * DEG;    // its angular radius
  var GLINT_AREA = 840.0, GLINT_R0 = 0.05;

  // A fixed, repeatable pair of Gaussian numbers for each satellite, so a
  // satellite keeps its pointing error from one frame to the next.
  function hash32(x) {
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
    return (x ^ (x >>> 16)) >>> 0;
  }
  function gauss2(id) {
    var u1 = (hash32(2 * id + 1) + 0.5) / 4294967296, u2 = (hash32(2 * id + 2) + 0.5) / 4294967296;
    var r = Math.sqrt(-2.0 * Math.log(u1));
    return [r * Math.cos(2 * Math.PI * u2), r * Math.sin(2 * Math.PI * u2)];
  }

  // twilight.BORTLE: artificial skyglow at the zenith, mag/arcsec2
  var BORTLE = { 1: null, 2: 22.0, 3: 21.5, 4: 20.8, 5: 19.8, 6: 18.8, 7: 18.2, 8: 17.5 };

  // skymodel.py shape parameters
  var A_SUN = 3.0, THETA0 = 28.0, H_AIRGLOW = 90.0;
  var BELT_MAG = 0.55, SHADOW_MAG = 0.85;

  function mod(x, n) { return ((x % n) + n) % n; }
  function clip(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }

  // Python 3 round(): half to even. Matters for plane subsampling, where
  // per_plane * fraction can land exactly on .5.
  function pyRound(x) {
    var f = Math.floor(x), r = x - f;
    if (r > 0.5) return f + 1;
    if (r < 0.5) return f;
    return (f % 2 === 0) ? f : f + 1;
  }

  // ------------------------------------------------------------- solar.py
  function daysSinceJ2000(year, month, day) {
    var a = Math.floor((14 - month) / 12);
    var y = year + 4800 - a;
    var m = month + 12 * a - 3;
    var jdn = day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4)
      - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
    return jdn - 2451545.0 + 0.5;
  }

  /** Solar declination (deg) and right ascension (hours) for a date. */
  function sun(year, month, day) {
    var d = daysSinceJ2000(year, month, day);
    var Lm = mod(280.460 + 0.9856474 * d, 360.0);
    var g = mod(357.528 + 0.9856003 * d, 360.0) * DEG;
    var lam = (Lm + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * DEG;
    var e = 23.439 * DEG;
    var dec = Math.asin(Math.sin(e) * Math.sin(lam)) / DEG;
    var ra = mod(Math.atan2(Math.cos(e) * Math.sin(lam), Math.cos(lam)) / DEG, 360.0);
    // eot: apparent minus mean solar time, hours (for clock times; nothing here uses it)
    return { dec: dec, ra: ra / 15.0, eot: (mod(Lm - ra + 180.0, 360.0) - 180.0) / 15.0 };
  }

  /**
   * Local solar time of sunset, hours, or a reason there is none.
   * { lst: 18.2 } or { lst: null, kind: "polar_night" | "midnight_sun" }
   */
  function sunset(latDeg, decDeg) {
    var x = -Math.tan(latDeg * DEG) * Math.tan(decDeg * DEG);
    if (x < -1) return { lst: null, kind: "midnight_sun" };
    if (x > 1) return { lst: null, kind: "polar_night" };
    return { lst: 12.0 + Math.acos(x) / DEG / 15.0, kind: "normal" };
  }

  // --------------------------------------------------------------- lsm.py
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  /** Observer position (km) and local east/north/up, for local solar time. */
  function observer(latDeg, lstHr) {
    var lon = (lstHr - 12.0) * 15.0 * DEG;
    var lat = latDeg * DEG;
    var up = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    var east = cross([0, 0, 1], up);
    var en = Math.sqrt(dot(east, east));
    east = [east[0] / en, east[1] / en, east[2] / en];
    var north = cross(up, east);
    return { r: [R_E * up[0], R_E * up[1], R_E * up[2]], up: up, east: east, north: north };
  }

  function sunDir(decDeg) {
    var d = decDeg * DEG;
    return [Math.cos(d), 0.0, Math.sin(d)];
  }

  /** Solar elevation (deg) and azimuth (rad, from north through east). */
  function sunAltAz(latDeg, lstHr, decDeg) {
    var o = observer(latDeg, lstHr), s = sunDir(decDeg);
    return {
      el: Math.asin(clip(dot(s, o.up), -1, 1)) / DEG,
      az: mod(Math.atan2(dot(s, o.east), dot(s, o.north)), 2 * Math.PI)
    };
  }

  /** lsm.airmass: Kasten & Young 1989, as used in Boley et al. */
  function airmassLSM(altRad) {
    var z = clip(90.0 - altRad / DEG, 0.0, 91.5);
    return 1.0 / (Math.cos(z * DEG) + 0.50572 * Math.pow(96.07995 - z, -1.6364));
  }

  // ---------------------------------------------------------- twilight.py
  function skyBrightness(sunElDeg) {
    var x = Math.max(sunElDeg, -18.0);
    var out = (x > -12.0) ? (-1.057 * x + 6.7489)
                          : (-0.0744 * x * x - 2.5768 * x - 0.5845);
    return Math.min(out, 21.75);
  }
  function limitingMag(sqm) {
    return 7.93 - 5.0 * Math.log10(1.0 + Math.pow(10.0, 4.316 - sqm / 5.0));
  }
  function addGlow(sqmNatural, sqmArt) {
    if (sqmArt === null || sqmArt === undefined) return sqmNatural;
    return -2.5 * Math.log10(Math.pow(10, -0.4 * sqmNatural) + Math.pow(10, -0.4 * sqmArt));
  }
  function nelm(sunElDeg, sqmArt) {
    return limitingMag(addGlow(skyBrightness(sunElDeg), sqmArt));
  }

  // ---------------------------------------------------------- skymodel.py
  function airmassSK(altRad) {
    var z = clip(90.0 - Math.max(altRad / DEG, 2.0), 0.0, 88.0);
    return 1.0 / (Math.cos(z * DEG) + 0.50572 * Math.pow(96.07995 - z, -1.6364));
  }
  var RE_GLOW = 6371.0;
  var GLOW_Q = Math.pow(RE_GLOW / (RE_GLOW + H_AIRGLOW), 2);
  function airglow(altRad) {
    var z = Math.PI / 2 - Math.max(altRad, 0.5 * DEG);
    var sz = Math.sin(z);
    var q = GLOW_Q * sz * sz;
    var vanRhijn = 1.0 / Math.sqrt(Math.max(1.0 - q, 1e-6));
    var X = airmassSK(altRad);
    var ratio = vanRhijn * Math.pow(10.0, -0.4 * 0.15 * (X - 1.0));
    return -2.5 * Math.log10(Math.max(ratio, 1e-6));
  }
  function shadowHeight(sunElDeg) { return clip(-2.1 * sunElDeg, 0.0, 90.0); }
  // Earth's shadow and the Belt of Venus are a civil-twilight sight: gone by the time
  // the Sun is 6 degrees down (skymodel.py, ASSUMPTIONS.md 9).
  function shadowFade(sunElDeg) { return clip((sunElDeg + 6.0) / 6.0, 0.0, 1.0); }

  /**
   * Sky brightness, mag/arcsec2, at one point on the dome.
   * altRad: elevation; thetaDeg: angular distance from the Sun.
   * ctx: { S0, twi, h, art } precomputed once per instant by skyContext.
   */
  function skyAt(altRad, thetaDeg, ctx) {
    var ag = airglow(altRad);
    var S = ctx.S0 - A_SUN * ctx.twi * Math.exp(-thetaDeg / THETA0) + ag;
    var anti = clip((thetaDeg - 90.0) / 60.0, 0.0, 1.0);
    if (anti > 0 && ctx.shad > 0) {
      var e = altRad / DEG;
      var inside = clip((ctx.h - e) / 4.0, 0.0, 1.0);
      var u = (e - ctx.h - 4.0) / 5.0;
      var belt = Math.exp(-u * u);
      S += ctx.shad * anti * (SHADOW_MAG * inside - BELT_MAG * belt);
    }
    if (ctx.art !== null) S = addGlow(S, ctx.art + ag);
    return S;
  }
  function skyContext(sunElDeg, sqmArt) {
    return {
      S0: skyBrightness(sunElDeg),
      twi: clip((sunElDeg + 18.0) / 18.0, 0.0, 1.0),
      shad: shadowFade(sunElDeg),
      h: shadowHeight(sunElDeg),
      art: (sqmArt === undefined) ? null : sqmArt,
      sunEl: sunElDeg
    };
  }

  // ------------------------------------------------------------- moon.py
  // The Moon, an option (opts.moon); off, nothing below runs and every number is as before.
  // Where it is: Meeus, Astronomical Algorithms (2nd ed. 1998), chapter 47, the terms of tables
  // 47.A and 47.B down to about 0.001 deg, referred to the J2000 equinox like the star catalog,
  // then topocentric (the Moon is up to a degree lower than its geocentric place). The app has no
  // longitude: the Moon is placed for the chosen local solar time at longitude 0 (UT = local
  // time), which puts it within about 0.5 deg per hour of time-zone offset of where a given site
  // sees it (the Moon moves about 0.5 deg an hour against the stars).
  var MOON_R = 1737.4, AU_KM = 149597870.7, MOON_D0 = 384400.0;
  // D, M, M', F, longitude (1e-6 deg), distance (1e-3 km)
  var MOON_LR = [
    [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
    [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
    [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
    [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
    [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
    [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
    [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
    [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
    [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403],
    [0, 1, -2, 0, -2689, -7003], [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056],
    [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884], [0, 1, 2, 0, -2120, 5751],
    [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
    [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0],
    [3, 0, -1, 0, -892, 3258], [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897],
    [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354], [2, 1, -2, 0, 691, 0],
    [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
    [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0],
    [0, 0, 2, -2, -381, -4421], [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0],
    [4, 0, -3, 0, 330, 0], [2, -1, 2, 0, 327, 0], [0, 2, 1, 0, -323, 1165],
    [1, 1, -1, 0, 299, 0], [2, 0, 3, 0, 294, 0], [2, 0, -1, -2, 0, 8752]];
  // D, M, M', F, latitude (1e-6 deg)
  var MOON_B = [
    [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
    [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
    [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
    [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
    [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
    [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
    [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107],
    [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833], [0, 0, 1, -3, 777], [4, 0, -2, 1, 671],
    [2, 0, 0, -3, 607], [2, 0, 2, -1, 596], [2, -1, 1, -1, 491], [2, 0, -2, 1, -451],
    [0, 0, 3, -1, 439], [2, 0, 2, 1, 422], [2, 0, -3, -1, 421], [2, 1, -1, 1, -366],
    [2, 1, 0, 1, -351], [4, 0, 0, 1, 331], [2, -1, 1, 1, 315], [2, -2, 0, -1, 302],
    [0, 0, 1, 3, -283], [2, 1, 1, -1, -229], [1, 1, 0, -1, 223], [1, 1, 0, 1, 223],
    [0, 1, -2, -1, -220], [2, 1, -1, -1, -220], [1, 0, 1, 1, -185], [2, -1, -2, -1, 181],
    [0, 1, 2, 1, -177], [4, 0, -2, -1, 176], [4, -1, -1, -1, 166], [1, 0, 1, -1, -164],
    [4, 0, 1, -1, 132], [1, 0, -1, -1, -119], [4, -1, 0, -1, 115], [2, -2, 0, 1, 107]];

  /** Geocentric Moon at Julian date jd: RA (h) and Dec (deg), J2000 equinox, distance (km). */
  function moonGeo(jd) {
    var T = (jd - 2451545.0) / 36525.0;
    var Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T;
    var D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T;
    var M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T;
    var Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
    var F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T;
    var E = 1.0 - 0.002516 * T - 0.0000074 * T * T;
    var A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.290 * T, A3 = 313.45 + 481266.484 * T;
    var sl = 0, sr = 0, sb = 0, i, r, e, arg;
    for (i = 0; i < MOON_LR.length; i++) {
      r = MOON_LR[i]; e = Math.abs(r[1]) === 1 ? E : (Math.abs(r[1]) === 2 ? E * E : 1);
      arg = (r[0] * D + r[1] * M + r[2] * Mp + r[3] * F) * DEG;
      sl += r[4] * e * Math.sin(arg); sr += r[5] * e * Math.cos(arg);
    }
    for (i = 0; i < MOON_B.length; i++) {
      r = MOON_B[i]; e = Math.abs(r[1]) === 1 ? E : (Math.abs(r[1]) === 2 ? E * E : 1);
      sb += r[4] * e * Math.sin((r[0] * D + r[1] * M + r[2] * Mp + r[3] * F) * DEG);
    }
    sl += 3958 * Math.sin(A1 * DEG) + 1962 * Math.sin((Lp - F) * DEG) + 318 * Math.sin(A2 * DEG);
    sb += -2235 * Math.sin(Lp * DEG) + 382 * Math.sin(A3 * DEG) + 175 * Math.sin((A1 - F) * DEG) +
      175 * Math.sin((A1 + F) * DEG) + 127 * Math.sin((Lp - Mp) * DEG) - 115 * Math.sin((Lp + Mp) * DEG);
    // of date, then back to the J2000 equinox by the general precession in longitude
    var lam = (Lp + sl / 1e6 - 1.396971 * T) * DEG, bet = sb / 1e6 * DEG;
    var dist = 385000.56 + sr / 1000.0, eps = 23.4392911 * DEG;
    var x = Math.cos(bet) * Math.cos(lam), y = Math.cos(bet) * Math.sin(lam), z = Math.sin(bet);
    var ye = y * Math.cos(eps) - z * Math.sin(eps), ze = y * Math.sin(eps) + z * Math.cos(eps);
    return { ra: mod(Math.atan2(ye, x) / DEG, 360.0) / 15.0, dec: Math.asin(clip(ze, -1, 1)) / DEG, dist: dist };
  }
  /**
   * The Moon's orientation at Julian date jd (TDB): its north pole and the directions of
   * selenographic longitude 0 and 90 E on its equator, as unit vectors in J2000 equatorial
   * coordinates. IAU rotation model (Archinal et al. 2011, the WGCCRE 2009 report, Table 2),
   * which carries the physical librations; the optical ones come from where the Moon is.
   * For drawing only.
   */
  function moonAxes(jd) {
    var d = jd - 2451545.0, T = d / 36525.0;
    function E(a, b) { return (a + b * d) * DEG; }
    var E1 = E(125.045, -0.0529921), E2 = E(250.089, -0.1059842), E3 = E(260.008, 13.0120009),
        E4 = E(176.625, 13.3407154), E5 = E(357.529, 0.9856003), E6 = E(311.589, 26.4057084),
        E7 = E(134.963, 13.0649930), E8 = E(276.617, 0.3287146), E9 = E(34.226, 1.7484877),
        E10 = E(15.134, -0.1589763), E11 = E(119.743, 0.0036096), E12 = E(239.961, 0.1643573),
        E13 = E(25.053, 12.9590088), sn = Math.sin, cs = Math.cos;
    var a0 = (269.9949 + 0.0031 * T - 3.8787 * sn(E1) - 0.1204 * sn(E2) + 0.0700 * sn(E3) - 0.0172 * sn(E4) +
              0.0072 * sn(E6) - 0.0052 * sn(E10) + 0.0043 * sn(E13)) * DEG;
    var d0 = (66.5392 + 0.0130 * T + 1.5419 * cs(E1) + 0.0239 * cs(E2) - 0.0278 * cs(E3) + 0.0068 * cs(E4) -
              0.0029 * cs(E6) + 0.0009 * cs(E7) + 0.0008 * cs(E10) - 0.0009 * cs(E13)) * DEG;
    var W = (38.3213 + 13.17635815 * d - 1.4e-12 * d * d + 3.5610 * sn(E1) + 0.1208 * sn(E2) - 0.0642 * sn(E3) +
             0.0158 * sn(E4) + 0.0252 * sn(E5) - 0.0066 * sn(E6) - 0.0047 * sn(E7) - 0.0046 * sn(E8) +
             0.0028 * sn(E9) + 0.0052 * sn(E10) + 0.0040 * sn(E11) + 0.0019 * sn(E12) - 0.0044 * sn(E13)) * DEG;
    var pole = [cs(d0) * cs(a0), cs(d0) * sn(a0), sn(d0)];
    var node = [-sn(a0), cs(a0), 0];                  // the lunar equator's ascending node on the Earth's
    var q = cross(pole, node);                        // 90 deg past the node, along the lunar equator
    var x0 = [cs(W) * node[0] + sn(W) * q[0], cs(W) * node[1] + sn(W) * q[1], cs(W) * node[2] + sn(W) * q[2]];
    return { pole: pole, lon0: x0, lon90: cross(pole, x0) };
  }

  /** Julian date of a local solar time (hours, may run past 24) on a date, at longitude 0. */
  function julianDate(year, month, day, lst) {
    return 2451544.0 + daysSinceJ2000(year, month, day) + lst / 24.0;
  }

  /**
   * The Moon for the observer at one instant: m = { y, m, d, ra } (date and the Sun's RA, hours,
   * as sun() gives it). Topocentric, in east/north/up (enu) and in evaluate's frame (frame);
   * alt (deg), az (rad), phase angle (deg; 0 = full), lit fraction, waxing, distance (km), angular
   * radius (rad), magnitude V above the atmosphere, and kfac, the moonlight that reaches the
   * atmosphere for Krisciunas & Schaefer's model (0 with the Moon down).
   */
  function moonState(lat, lst, dec, m) {
    // lst is apparent solar time; the instant is UT = lst - the equation of time (longitude 0).
    // The series run on terrestrial time, about 69 s ahead of UT in 2026.
    var jd = julianDate(m.y, m.m, m.d, lst), raS = 0;
    for (var it = 0; it < 2; it++) {
      var dj = jd - 2451545.0, gs = mod(357.528 + 0.9856003 * dj, 360.0) * DEG;
      var L0 = mod(280.460 + 0.9856474 * dj, 360.0);
      var ls = (L0 + 1.915 * Math.sin(gs) + 0.020 * Math.sin(2 * gs)) * DEG, ep = 23.4392911 * DEG;
      var raD = mod(Math.atan2(Math.cos(ep) * Math.sin(ls), Math.cos(ls)) / DEG, 360.0);
      var eot = mod(L0 - raD + 180.0, 360.0) - 180.0;          // deg, apparent minus mean
      jd = julianDate(m.y, m.m, m.d, lst) - eot / 15.0 / 24.0 - (m.lon || 0) / 15.0 / 24.0;   // m.lon: east, degrees
      raS = mod(raD - 1.396971 * dj / 36525.0, 360.0) / 15.0;  // the Sun's RA, J2000 equinox
    }
    var g = moonGeo(jd + 69.0 / 86400.0);
    // placed from the Sun: the Sun's hour angle is the app's (lst - 12 h), and the Moon is
    // (RA Moon - RA Sun) east of it
    var ha = (lst - 12.0 - (g.ra - raS)) * 15.0 * DEG, dd = g.dec * DEG, la = lat * DEG;
    var sd = Math.sin(dd), cd = Math.cos(dd), ch = Math.cos(ha), sl = Math.sin(la), cl = Math.cos(la);
    var gE = -cd * Math.sin(ha), gN = sd * cl - cd * sl * ch, gU = sd * sl + cd * cl * ch;
    var pE = gE * g.dist, pN = gN * g.dist, pU = gU * g.dist - R_E;
    var rr = Math.sqrt(pE * pE + pN * pN + pU * pU);
    var enu = [pE / rr, pN / rr, pU / rr];
    var o = observer(lat, lst), frame = [0, 0, 0];
    for (var k = 0; k < 3; k++) frame[k] = enu[0] * o.east[k] + enu[1] * o.north[k] + enu[2] * o.up[k];
    var sa = sunAltAz(lat, lst, dec), se = sa.el * DEG;
    var sENU = [Math.cos(se) * Math.sin(sa.az), Math.cos(se) * Math.cos(sa.az), Math.sin(se)];
    var psi = Math.acos(clip(enu[0] * sENU[0] + enu[1] * sENU[1] + enu[2] * sENU[2], -1, 1));
    var ph = Math.atan2(AU_KM * Math.sin(psi), rr - AU_KM * Math.cos(psi)) / DEG;
    var alt = Math.asin(clip(enu[2], -1, 1));
    // Krisciunas & Schaefer 1991 eq. 20 (with the distance), dimmed by the air above the
    // observer along the line to the Moon (the airmass every other source here uses)
    var mx = 0.026 * ph + 4e-9 * ph * ph * ph * ph, dist2 = (MOON_D0 / rr) * (MOON_D0 / rr);
    var Istar = Math.pow(10, -0.4 * (3.84 + mx)) * dist2;
    var kfac = alt > 0 ? Istar * Math.pow(10, -0.4 * K_EXT * airmassLSM(alt)) : 0;
    return { jd: jd, ra: g.ra, dec: g.dec, enu: enu, frame: frame, alt: alt / DEG,
             az: mod(Math.atan2(enu[0], enu[1]), 2 * Math.PI), phase: ph,
             frac: (1 + Math.cos(ph * DEG)) / 2, waxing: mod(g.ra - raS, 24.0) < 12.0,
             dist: rr, radius: Math.asin(MOON_R / rr), sunENU: sENU,
             // the sidereal time that places the Moon (hours): J2000 equatorial to east/north/up
             st: mod(lst - 12.0 + raS, 24.0), jdTT: jd + 69.0 / 86400.0,
             mag: -12.73 + mx + 5.0 * Math.log10(rr / MOON_D0), kfac: kfac };
  }

  /** The sky brightness moonlight adds, mag/arcsec2, in a direction cosRho from the Moon at
   *  elevation sin(alt) = sinAlt (Krisciunas & Schaefer 1991, eqs. 15-21, in V, extinction
   *  K_EXT). Infinity with the Moon down. Closer than 10 deg to the Moon the paper also gives a
   *  steeper form, 6.2e7/rho^2. It is not used: with the stronger aerosol term below it only
   *  adds a bright core within 2 deg of the Moon, which a Henyey-Greenstein aerosol phase
   *  function (as in Winkler 2022, MNRAS, g = 0.8) does not have: that rises only about twofold
   *  from 10 deg to the Moon's edge.
   *  Their aerosol (Mie) term, fitted on Mauna Kea, is multiplied by MOON_MIE = 10: ten times
   *  the aerosol glow was found at Timau (Priyatikanto et al., MNRAS, arXiv:2211.08918: fitted 9.82) and
   *  adopted for Paranal (Noll et al. 2012, A&A 543, A92), and is what most sites see. */
  var MOON_MIE = 10.0;
  function moonSky(mo, cosRho, sinAlt) {
    if (!(mo.kfac > 0)) return Infinity;
    var rho = Math.max(Math.acos(clip(cosRho, -1, 1)) / DEG, 0.25), c = Math.cos(rho * DEG);
    var f = 229086.765 * (1.06 + c * c) + MOON_MIE * Math.pow(10, 6.15 - rho / 40.0);
    var s = Math.max(sinAlt, 0), X = 1.0 / Math.sqrt(1.0 - 0.96 * (1.0 - s * s));
    var B = mo.kfac * f * (1.0 - Math.pow(10, -0.4 * K_EXT * X));
    return (20.7233 - Math.log(B / 34.08)) / 0.92104;
  }

  // ------------------------------------------------------ data and layout
  function decodeBase64(b64) {
    if (typeof Buffer !== "undefined" && typeof window === "undefined") {
      var b = Buffer.from(b64, "base64");
      return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    }
    var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }

  /** Build one constellation variant from the exported layout. */
  function loadConstellation(manifest, buf, spreadKey) {
    var v = manifest.variants[spreadKey];
    var LSB = v.lsb || manifest.lsb, groups = [], total = 0;
    for (var gi = 0; gi < v.groups.length; gi++) {
      var G = v.groups[gi], np = G.n_planes, per = G.per;
      var planes = new Float64Array(buf, G.planes_offset, np * 9);
      var jit = new Int16Array(buf, G.jitter_offset, np * per);
      var c0 = new Float64Array(np * per), s0 = new Float64Array(np * per);
      for (var p = 0; p < np; p++) {
        var off = planes[p * 9 + 8];
        for (var k = 0; k < per; k++) {
          var th = 2 * Math.PI * k / per + off + jit[p * per + k] * LSB;
          c0[p * per + k] = Math.cos(th);
          s0[p * per + k] = Math.sin(th);
        }
      }
      groups.push({ nPlanes: np, per: per, planes: planes, c0: c0, s0: s0 });
      total += np * per;
    }
    // n_real: today's Starlink stands for the satellites in the catalog, not 500,000
    return { spread: Number(spreadKey), groups: groups, total: total, nFull: v.n_real };
  }

  /** The full filing: the sun-synchronous half and the ~30 degree half (variant "i30") as
   *  one constellation, each half standing for 500,000 (lsm.build_full). `split` is the
   *  number of groups in the first half; subsample gives each half its own scale. */
  function combine(sso, i30) {
    return { spread: sso.spread, groups: sso.groups.concat(i30.groups),
             total: sso.total + i30.total, nFull: 1000000, split: sso.groups.length,
             totals: [sso.total, i30.total] };
  }

  /** sky_view.subsample: `used` satellites of each plane, evenly spaced round it (indices
   *  floor(i per / used)), and the scale. */
  function subsample(cons, nWant) {
    var nFull = cons.nFull || 500000, used = [], tot = 0;
    if (nWant >= nFull) {
      for (var i = 0; i < cons.groups.length; i++) used.push(cons.groups[i].per);
      if (cons.totals)                 // the full filing: 500,000 for each half
        return { used: used, scale: 500000 / cons.totals[0], scale2: 500000 / cons.totals[1] };
      return { used: used, scale: nFull / cons.total };
    }
    var frac = Math.max(nWant / nFull, 1e-6);
    for (var j = 0; j < cons.groups.length; j++) {
      var g = cons.groups[j], u = Math.max(pyRound(g.per * frac), 1);
      used.push(u);
      tot += g.nPlanes * u;
    }
    return { used: used, scale: nWant / Math.max(tot, 1) };
  }

  function loadStars(manifest, buf) {
    var n = manifest.stars.n;
    var a = new Float32Array(buf, manifest.stars.offset, n * 4);
    var ra = new Float64Array(n), dec = new Float64Array(n);
    var mag = new Float64Array(n), rgb = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      ra[i] = a[i * 4]; dec[i] = a[i * 4 + 1]; mag[i] = a[i * 4 + 2];
      var t = clip((a[i * 4 + 3] + 0.4) / 2.0, 0.0, 1.0);
      rgb[i * 3] = 0.72 * (1 - t) + 1.00 * t;
      rgb[i * 3 + 1] = 0.80 * (1 - t) + 0.78 * t;
      rgb[i * 3 + 2] = 1.00 * (1 - t) + 0.60 * t;
    }
    return { n: n, ra: ra, dec: dec, mag: mag, rgb: rgb };
  }

  // ------------------------------------------------- one instant, one sky
  // mark: where the second half of the full filing starts (-1: no second half)
  function Growable(n) { this.a = new Float32Array(n); this.n = 0; this.mark = -1; }
  Growable.prototype.push4 = function (x, y, z, w) {
    if (this.n + 4 > this.a.length) {
      var b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b;
    }
    var a = this.a, n = this.n;
    a[n] = x; a[n + 1] = y; a[n + 2] = z; a[n + 3] = w; this.n = n + 4;
  };

  var NBINS = 180;

  /**
   * Everything about the constellation at one instant.
   *
   * opts: { lat, lst, dec, t (s of orbital motion), art (Bortle skyglow or
   *         null), sub (from subsample), local (bool: also build the drawn
   *         lists, which need the sky brightness at each satellite) }
   *
   * Returns whole-sky counts for both models against the zenith limit, which
   * is the convention every table in the repository uses, and, if local, the
   * satellites that beat the sky at their own position: ENU direction and V,
   * packed as [x, y, z, V] per satellite. Same test as frame.render, so what
   * is drawn is what is counted in view.
   */
  function evaluate(cons, opts) {
    var o = observer(opts.lat, opts.lst), s = sunDir(opts.dec);
    var ox = o.r[0], oy = o.r[1], oz = o.r[2];
    var ux = o.up[0], uy = o.up[1], uz = o.up[2];
    var ex = o.east[0], ey = o.east[1], ez = o.east[2];
    var nx = o.north[0], ny = o.north[1], nz = o.north[2];
    var sx = s[0], sy = s[1], sz = s[2];
    var sunEl = Math.asin(clip(sx * ux + sy * uy + sz * uz, -1, 1)) / DEG;
    var art = (opts.art === undefined) ? null : opts.art;
    var vl = limitingMag(addGlow(skyBrightness(sunEl), art));
    var ctx = skyContext(sunEl, art);
    // the Moon (opts.moon = { y, m, d, ra }): its light is added to the sky at each satellite, to
    // the zenith sky for the counts and to the local sky for the drawn lists. None: as before.
    var mo = opts.moon ? moonState(opts.lat, opts.lst, opts.dec, opts.moon) : null;
    var mOn = !!(mo && mo.kfac > 0), sZen = addGlow(skyBrightness(sunEl), art);
    var mfx = mOn ? mo.frame[0] : 0, mfy = mOn ? mo.frame[1] : 0, mfz = mOn ? mo.frame[2] : 0;
    var t = opts.t || 0, local = !!opts.local;
    var sub = opts.sub || subsample(cons, 500000);
    var s1 = sub.scale, s2 = sub.scale2 === undefined ? sub.scale : sub.scale2;
    var RE2 = R_E * R_E;

    var nB = 0, nM = 0, nB2 = 0, nM2 = 0;     // nB2, nM2: groups from cons.split on
    var split = cons.split === undefined ? cons.groups.length : cons.split;
    var histB = new Float64Array(NBINS), histM = new Float64Array(NBINS);
    var drawB = local ? new Growable(1 << 17) : null;
    var drawM = local ? new Growable(1 << 15) : null;
    var drawG = local && opts.glint ? new Growable(1 << 10) : null;
    // opts.vel: beside each drawn point, its velocity (km/s, east/north/up) and range (km), so a
    // moving picture can carry the points along their orbits between evaluations
    var vel = local && !!opts.vel;
    var velB = vel ? new Growable(1 << 17) : null, velM = vel ? new Growable(1 << 15) : null;
    var velG = vel && drawG ? new Growable(1 << 10) : null;
    var em = empirical(opts.emp), c0M = em.phase[0], c1M = em.phase[1], c2M = em.phase[2];
    var dM = em.dmag, phLo = em.lo, phHi = em.hi, nMx = 0, nMx2 = 0;   // nMx: counted, phase outside lo..hi
    var slt = opts.emp === "sl" && !!opts.slt;   // today's Starlink by type (SL_TYPES_CUM)
    // both measured models, whichever is shown, so the charts can draw the other beside it
    // opts.pair: the two counted (default Gen2 Mini and V3; for the CTC filings, Qianfan and Guowang)
    var pair = opts.pair || ["mini23", "v3"];
    var pA = EMPIRICAL[pair[0]].phase, dA = EMPIRICAL[pair[0]].dmag;
    var pV = EMPIRICAL[pair[1]].phase, dV = EMPIRICAL[pair[1]].dmag;
    var nA = 0, nA2 = 0, nV = 0, nV2 = 0;
    // brighter than the IAU research limit for its altitude, above the horizon and sunlit,
    // whatever the sky
    var b7B = 0, b7M = 0, b7B2 = 0, b7M2 = 0;

    // glints: opts.glint = { sigma: rad per axis, lobe: rad (0 = flat),
    //   tilt: rad (0 = arrays aimed at the Sun; > 0 = tipped from the Sun toward nadir) }
    var gOn = !!opts.glint, gSeed = 0, gSig = 0, gLobe = 0, gOmega = OMEGA_SUN, gSig2 = 0;
    var gTilt = 0, gct = 1, gst = 0;
    var ax = 0, ay = 0, az0 = 0, bx = 0, by = 0, bz = 0;
    var nF0 = 0, nF4 = 0, nFv = 0, gBest = Infinity, nF02 = 0, nF42 = 0, nFv2 = 0;
    var histG = gOn ? new Float64Array(NBINS) : null;
    if (gOn) {
      gSig = opts.glint.sigma; gLobe = opts.glint.lobe; gSeed = (opts.glint.seed || 0) * 1000003;
      gTilt = opts.glint.tilt || 0; gct = Math.cos(gTilt); gst = Math.sin(gTilt);
      gOmega = OMEGA_SUN + 2.0 * Math.PI * gLobe * gLobe; gSig2 = gOmega / (2.0 * Math.PI);
      // two directions at right angles to the Sun, for the pointing error
      ax = sy; ay = -sx; az0 = 0;
      var an = Math.sqrt(ax * ax + ay * ay); ax /= an; ay /= an;
      bx = sy * az0 - sz * ay; by = sz * ax - sx * az0; bz = sx * ay - sy * ax;
    }

    var idBase = 0;                  // a unique index for each satellite (glints)
    for (var gi = 0; gi < cons.groups.length; gi++) {
      var G = cons.groups[gi], P = G.planes, per = G.per, used = sub.used[gi];
      var second = gi >= split;
      if (gi === split && local) {
        drawB.mark = drawB.n; drawM.mark = drawM.n;
        if (drawG) drawG.mark = drawG.n;
      }
      if (gi > 0) idBase += cons.groups[gi - 1].nPlanes * cons.groups[gi - 1].per;
      var C0 = G.c0, S0 = G.s0;
      for (var p = 0; p < G.nPlanes; p++) {
        var b = p * 9, a = P[b + 6], nn = P[b + 7], vIau = iauLimit(a - R_E);
        var Ax = a * P[b], Ay = a * P[b + 1], Az = a * P[b + 2];
        var Bx = a * P[b + 3], By = a * P[b + 4], Bz = a * P[b + 5];
        var ct = 1, st = 0;
        if (t !== 0) { ct = Math.cos(nn * t); st = Math.sin(nn * t); }
        var base = p * per;
        for (var i = 0; i < used; i++) {
          var k = used === per ? i : Math.floor(i * per / used);
          var cc = C0[base + k], ss = S0[base + k], c, sn;
          if (t !== 0) { c = cc * ct - ss * st; sn = ss * ct + cc * st; }
          else { c = cc; sn = ss; }
          // lsm.propagate: (cos th node + sin th m) a
          var px = c * Ax + sn * Bx, py = c * Ay + sn * By, pz = c * Az + sn * Bz;
          var rx = px - ox, ry = py - oy, rz = pz - oz;
          var dUp = rx * ux + ry * uy + rz * uz;
          if (dUp < -120.0) continue;          // far below the horizon
          var d = Math.sqrt(rx * rx + ry * ry + rz * rz);
          // same operation order as numpy: normalise, then dot
          var vx = rx / d, vy = ry / d, vz = rz / d;
          var sinAlt = vx * ux + vy * uy + vz * uz;
          if (!(sinAlt > SIN_ALT_MIN)) continue;
          // lsm.sunlit: cylindrical umbra
          var along = px * sx + py * sy + pz * sz;
          if (!(along > 0)) {
            var qx = px - along * sx, qy = py - along * sy, qz = pz - along * sz;
            if (!(Math.sqrt(qx * qx + qy * qy + qz * qz) > R_E)) continue;
          }
          var alt = Math.asin(clip(sinAlt, -1, 1));
          if (!(alt > ALT_MIN_COUNT)) continue;
          var cosphi = clip(-(vx * sx + vy * sy + vz * sz), -1.0, 1.0);
          var phi = Math.acos(cosphi);
          var X = airmassLSM(alt);
          // Boley, Lawler & Rein eq 2
          var gph = (Math.PI - phi) * Math.cos(phi) + Math.sin(phi);
          var VB = V_SUN - 2.5 * Math.log10(Math.max(BOLEY_K * gph, 1e-300))
            + 5.0 * Math.log10(d * 1e3) + K_EXT * X;
          // measured Starlink (Gen2 Mini or V3), scaled to AI1
          var pd = phi / DEG;
          // all three summed in the same order as lsm.observe_empirical, so ties fall alike
          var lg = 5.0 * Math.log10(d / 1000.0), kx = K_EXT * X;
          var VM = c0M + c1M * pd + c2M * pd * pd - dM + lg + kx;
          var VA = pA[0] + pA[1] * pd + pA[2] * pd * pd - dA + lg + kx;
          var VV = pV[0] + pV[1] * pd + pV[2] * pd * pd - dV + lg + kx;
          if (slt) {
            var idT = idBase + p * per + k;
            if (slIsDtc(gi, idT)) VM = VA = VV = dtcMag(pd, idT) + lg + kx;
            else { var dT = slOffset(gi, idT); VM -= dT; VA -= dT; VV -= dT; }
          }
          // moonlight only lowers the limit: a satellite fainter than the moonless one is not
          // counted either way, so the Moon's sky is computed only where it can matter
          var vls = vl, vMoon = Infinity, mDone = false;
          if (mOn && (VA < vl || VV < vl || VB < vl || VM < vl)) {
            vMoon = moonSky(mo, vx * mfx + vy * mfy + vz * mfz, sinAlt); mDone = true;
            vls = limitingMag(addGlow(sZen, vMoon));
          }
          if (VA < vls) { nA += 1; if (second) nA2 += 1; }
          if (VV < vls) { nV += 1; if (second) nV2 += 1; }
          if (VB < vIau) { b7B += 1; if (second) b7B2 += 1; }
          if (VM < vIau) { b7M += 1; if (second) b7M2 += 1; }

          // the array as a mirror
          var VG = Infinity;
          if (gOn) {
            var e = gauss2(idBase + p * per + k + gSeed), e1 = e[0] * gSig, e2 = e[1] * gSig;
            var gx, gy, gz;
            if (gTilt === 0) {
              gx = sx + e1 * ax + e2 * bx; gy = sy + e1 * ay + e2 * by; gz = sz + e1 * az0 + e2 * bz;
            } else {
              // nominal normal: the Sun's direction turned by gTilt toward nadir (Jangid et al.
              // 2026); w is nadir's part at right angles to the Sun
              var pr = Math.sqrt(px * px + py * py + pz * pz), wn = -(px * sx + py * sy + pz * sz) / pr;
              var wx = -px / pr - wn * sx, wy = -py / pr - wn * sy, wz = -pz / pr - wn * sz;
              var wl = Math.sqrt(wx * wx + wy * wy + wz * wz);
              if (wl > 1e-9) { wx /= wl; wy /= wl; wz /= wl; } else { wx = ax; wy = ay; wz = az0; }
              // the error about the nominal normal: along the tilt, and across it (s x w)
              var cx = sy * wz - sz * wy, cy = sz * wx - sx * wz, cz = sx * wy - sy * wx;
              gx = gct * sx + gst * wx + e1 * (gct * wx - gst * sx) + e2 * cx;
              gy = gct * sy + gst * wy + e1 * (gct * wy - gst * sy) + e2 * cy;
              gz = gct * sz + gst * wz + e1 * (gct * wz - gst * sz) + e2 * cz;
            }
            var gnn = Math.sqrt(gx * gx + gy * gy + gz * gz); gx /= gnn; gy /= gnn; gz /= gnn;
            var mui = gx * sx + gy * sy + gz * sz, muo = -(gx * vx + gy * vy + gz * vz);
            if (mui > 0 && muo > 0) {
              var mx = 2 * mui * gx - sx, my = 2 * mui * gy - sy, mz = 2 * mui * gz - sz;
              var dl = Math.acos(clip(-(mx * vx + my * vy + mz * vz), -1.0, 1.0));
              var shape = gLobe > 0 ? Math.exp(-dl * dl / (2.0 * gSig2)) : (dl < SUN_RADIUS ? 1.0 : 0.0);
              if (shape > 0) {
                var q = 1.0 - mui, Rf = GLINT_R0 + (1.0 - GLINT_R0) * q * q * q * q * q;
                var F = Rf * GLINT_AREA * mui / (gOmega * d * d * 1e6) * shape;
                VG = PLATE_V_SUN - 2.5 * Math.log10(F) + K_EXT * airmassLSM(alt);
              }
            }
            if (mOn && !mDone && VG < vl) {
              vMoon = moonSky(mo, vx * mfx + vy * mfy + vz * mfz, sinAlt); mDone = true;
              vls = limitingMag(addGlow(sZen, vMoon));
            }
            if (VG < vls) {
              nFv += 1; if (VG < 0) nF0 += 1; if (VG < -4) nF4 += 1;
              if (second) { nFv2 += 1; if (VG < 0) nF02 += 1; if (VG < -4) nF42 += 1; }
              if (VG < gBest) gBest = VG;
              if (alt > 0) {
                var azg = mod(Math.atan2(vx * ex + vy * ey + vz * ez, vx * nx + vy * ny + vz * nz),
                              2 * Math.PI);
                histG[Math.min(Math.floor(azg / (2 * Math.PI) * NBINS), NBINS - 1)] += 1;
              }
            }
          }

          var inB = VB < vls, inM = VM < vls, bin = -1;
          // slSeen, seenCount: bit 1 the measured model, bit 2 no mitigation
          if (opts.seen && (inB || inM)) opts.seen[idBase + p * per + k] |= (inM ? 1 : 0) | (inB ? 2 : 0);
          if (inB || inM) {
            nB += inB ? 1 : 0; nM += inM ? 1 : 0;
            if (second) { nB2 += inB ? 1 : 0; nM2 += inM ? 1 : 0; }
            if (inM && (pd < phLo || pd > phHi)) { nMx += 1; if (second) nMx2 += 1; }
            if (alt > 0) {
              var az = mod(Math.atan2(vx * ex + vy * ey + vz * ez, vx * nx + vy * ny + vz * nz),
                           2 * Math.PI);
              bin = Math.min(Math.floor(az / (2 * Math.PI) * NBINS), NBINS - 1);
              if (inB) histB[bin] += 1;
              if (inM) histM[bin] += 1;
            }
          }
          if (gOn && VG < Infinity) {
            // drawn with the glint added; the counts above stay the diffuse models'
            VB = -2.5 * Math.log10(Math.pow(10, -0.4 * VB) + Math.pow(10, -0.4 * VG));
            VM = -2.5 * Math.log10(Math.pow(10, -0.4 * VM) + Math.pow(10, -0.4 * VG));
          }
          if (local && alt > 0 && (VB < NELM_MAX || VM < NELM_MAX)) {
            // angle from the Sun: cos theta = u . s = -cos phi
            var theta = Math.acos(-cosphi) / DEG;
            var skyL = skyAt(alt, theta, ctx);
            if (mOn && !mDone) { vMoon = moonSky(mo, vx * mfx + vy * mfy + vz * mfz, sinAlt); mDone = true; }
            var lim = limitingMag(mOn ? addGlow(skyL, vMoon) : skyL);
            if (VB < lim || VM < lim) {
              var dE = vx * ex + vy * ey + vz * ez;
              var dN = vx * nx + vy * ny + vz * nz;
              if (VB < lim) drawB.push4(dE, dN, sinAlt, VB);
              if (VM < lim) drawM.push4(dE, dN, sinAlt, VM);
              if (drawG && VG < lim) drawG.push4(dE, dN, sinAlt, VG);
              if (vel) {
                // d/dt of (cos th A + sin th B), th advancing at nn rad/s
                var wvx = nn * (c * Bx - sn * Ax), wvy = nn * (c * By - sn * Ay), wvz = nn * (c * Bz - sn * Az);
                var qE = wvx * ex + wvy * ey + wvz * ez, qN = wvx * nx + wvy * ny + wvz * nz;
                var qU = wvx * ux + wvy * uy + wvz * uz;
                if (VB < lim) velB.push4(qE, qN, qU, d);
                if (VM < lim) velM.push4(qE, qN, qU, d);
                if (velG && VG < lim) velG.push4(qE, qN, qU, d);
              }
            }
          }
        }
      }
    }
    return {
      // scale2: what each drawn satellite from the draw lists' mark on stands for
      sunEl: sunEl, vlim: vl, scale: s1, scale2: s2, moon: mo,
      count: { boley: (nB - nB2) * s1 + nB2 * s2, mini: (nM - nM2) * s1 + nM2 * s2 },
      // the two measured models, whichever opts.emp chose (the chosen one equals count.mini)
      emps: (function () {
        var o = {}; o[pair[0]] = (nA - nA2) * s1 + nA2 * s2; o[pair[1]] = (nV - nV2) * s1 + nV2 * s2; return o;
      })(),
      // brighter than the IAU research limit for its altitude, sunlit and above the horizon
      overIau: { boley: (b7B - b7B2) * s1 + b7B2 * s2, mini: (b7M - b7M2) * s1 + b7M2 * s2 },
      // the mitigated case: which measured model, and how many of its count lie at phase angles
      // its observations do not cover (extrapolated)
      emp: EMPIRICAL[opts.emp] ? opts.emp : "mini23", miniOut: (nMx - nMx2) * s1 + nMx2 * s2,
      // the two halves of the full filing; null for the sun-synchronous half alone
      parts: cons.split === undefined ? null :
        { ring: { boley: (nB - nB2) * s1, mini: (nM - nM2) * s1 },
          i30: { boley: nB2 * s2, mini: nM2 * s2 } },
      hist: { boley: histB, mini: histM },
      draw: local ? { boley: drawB, mini: drawM } : null,
      vel: vel ? { boley: velB, mini: velM, glint: velG } : null,
      glint: gOn ? { visible: (nFv - nFv2) * s1 + nFv2 * s2, brighter0: (nF0 - nF02) * s1 + nF02 * s2,
                     brighter4: (nF4 - nF42) * s1 + nF42 * s2, brightest: gBest, hist: histG,
                     draw: drawG } : null
    };
  }

  /**
   * Stars at one instant. Whole-sky count against the zenith limit, as in
   * sky_view.star_counts_zenith, and the drawn list against the local sky, as
   * in pano.visible_altaz: [x, y, z, V_observed] plus an RGB array.
   */
  /** Today's Starlink (variant "sl") at the same instant as e, added to it: count.sl, overIau.sl,
   *  hist.sl, and if e has them draw.sl and vel.sl, drawn and counted with scale e.slScale. The
   *  Gen2 Mini measurements at the Mini's own size; no glints. */
  function slSub(sl) { return sl._sub || (sl._sub = subsample(sl, sl.nFull)); }
  function withStarlink(e, sl, opts) {
    if (!sl) return e;
    var o = {};
    for (var k in opts) o[k] = opts[k];
    o.emp = "sl"; o.glint = null; o.sub = slSub(sl);
    var f = evaluate(sl, o);
    e.count.sl = f.count.mini; e.overIau.sl = f.overIau.mini; e.hist.sl = f.hist.mini; e.slScale = f.scale;
    if (e.draw && f.draw) e.draw.sl = f.draw.mini;
    if (e.vel && f.vel) e.vel.sl = f.vel.mini;
    return e;
  }

  /** How many different satellites of today's Starlink are visible at some moment of the SEEN_MIN
   *  minutes that start at opts.lst: the same whole-sky test as count.sl, every SEEN_STEP seconds,
   *  with the satellites, the observer and the sky's brightness all moving on. Never less than
   *  count.sl at the first moment. */
  var SEEN_MIN = 10, SEEN_STEP = 10;
  function slSeen(sl, opts) {
    var seen = new Uint8Array(sl.nFull), o = {}, n = 0, t0 = opts.t || 0;
    for (var k in opts) o[k] = opts[k];
    o.emp = "sl"; o.glint = null; o.sub = slSub(sl); o.local = false; o.vel = false; o.seen = seen;
    for (var x = 0; x <= SEEN_MIN * 60; x += SEEN_STEP) {
      o.lst = opts.lst + x / 3600; o.t = t0 + x;
      evaluate(sl, o);
    }
    for (var i = 0; i < seen.length; i++) n += seen[i] & 1;
    return n;
  }

  /** A thinner sample of sub: about `keep` of each plane's satellites, each standing for as many
   *  more, half by half, so a count over it estimates the count over sub. */
  function thinSub(cons, sub, keep) {
    var used = [], was = [0, 0], now = [0, 0];
    var split = cons.split === undefined ? cons.groups.length : cons.split;
    for (var g = 0; g < cons.groups.length; g++) {
      var u = keep >= 1 ? sub.used[g] : Math.max(pyRound(sub.used[g] * keep), 1), h = g >= split ? 1 : 0;
      used.push(u); was[h] += cons.groups[g].nPlanes * sub.used[g]; now[h] += cons.groups[g].nPlanes * u;
    }
    var s2 = sub.scale2 === undefined ? sub.scale : sub.scale2;
    return { used: used, scale: sub.scale * was[0] / now[0], scale2: now[1] ? s2 * was[1] / now[1] : s2 };
  }
  /** slSeen for any constellation: different satellites visible at some moment of the SEEN_MIN
   *  minutes from opts.lst, every `step` seconds, for the measured model (mini) and no mitigation
   *  (boley), each satellite of the sample `sub` standing for sub.scale; raw: satellites of the
   *  sample itself, the larger of the two. */
  function seenCount(cons, sub, opts, step) {
    var tot = 0, idSplit = -1, o = {}, t0 = opts.t || 0;
    for (var g = 0; g < cons.groups.length; g++) {
      if (g === cons.split) idSplit = tot;
      tot += cons.groups[g].nPlanes * cons.groups[g].per;
    }
    if (idSplit < 0) idSplit = tot;
    var seen = new Uint8Array(tot), m = [0, 0], b = [0, 0];
    for (var k in opts) o[k] = opts[k];
    o.glint = null; o.sub = sub; o.local = false; o.vel = false; o.seen = seen;
    for (var x = 0; x <= SEEN_MIN * 60; x += step || SEEN_STEP) {
      o.lst = opts.lst + x / 3600; o.t = t0 + x;
      evaluate(cons, o);
    }
    for (var i = 0; i < tot; i++) {
      var v = seen[i];
      if (v) { var h = i >= idSplit ? 1 : 0; m[h] += v & 1; b[h] += v >> 1; }
    }
    var s2 = sub.scale2 === undefined ? sub.scale : sub.scale2;
    return { mini: m[0] * sub.scale + m[1] * s2, boley: b[0] * sub.scale + b[1] * s2,
             raw: Math.max(m[0] + m[1], b[0] + b[1]) };
  }

  /** China's CTC filings (variant "ctc") at the same instant as e, added to it like withStarlink:
   *  count.ctc, overIau.ctc, hist.ctc, draw.ctc, vel.ctc, ctcScale, and ctcEmps (both bases).
   *  opts.ctc: "q" (as Qianfan, the default) or "g" (as Guowang). */
  function ctcSub(ctc) { return ctc._sub || (ctc._sub = subsample(ctc, ctc.nFull)); }
  function withCtc(e, ctc, opts) {
    if (!ctc) return e;
    var o = {};
    for (var k in opts) o[k] = opts[k];
    o.emp = opts.ctc === "g" ? "ctcg" : "ctcq"; o.pair = ["ctcq", "ctcg"]; o.glint = null; o.sub = ctcSub(ctc);
    var f = evaluate(ctc, o);
    e.count.ctc = f.count.mini; e.overIau.ctc = f.overIau.mini; e.hist.ctc = f.hist.mini; e.ctcScale = f.scale;
    e.ctcEmps = f.emps;
    if (e.draw && f.draw) e.draw.ctc = f.draw.mini;
    if (e.vel && f.vel) e.vel.ctc = f.vel.mini;
    return e;
  }
  function withOthers(e, sl, ctc, opts) { return withCtc(withStarlink(e, sl, opts), ctc, opts); }

  // One point of the night curve: whole-sky counts of both models, the other measured model,
  // today's Starlink (if sl), the CTC filings (if ctc) and the stars (app.js).
  function nightPoint(cons, sub, stars, o, sl, ctc) {
    var eo = { lat: o.lat, lst: o.lst, dec: o.dec, art: o.art, sub: sub, local: false, emp: o.emp, ctc: o.ctc, slt: o.slt, moon: o.moon };
    var e = withOthers(evaluate(cons, eo), sl, ctc, eo);
    var st = evaluateStars(stars, { lat: o.lat, lst: o.lst, dec: o.dec, raSun: o.ra, art: o.art, countOnly: true, moon: o.moon });
    return { b: e.count.boley, m: e.count.mini, s: st.count, m23: e.emps.mini23, v3: e.emps.v3,
             l: sl ? e.count.sl : 0, c: ctc ? e.count.ctc : 0 };
  }

  // The evening peak on one date, for the year strip (as seasonal.py computes it): whole sky,
  // minutes 0 to 240 after sunset in steps of 10, each model at its own peak, the stars at the
  // mitigated peak. With no sunset: either the sky never darkens (midnight sun, nothing visible),
  // or it never brightens (polar night): then the busiest hour of the whole day, every 30 minutes
  // from noon, as the night curve runs then.
  function monthPeak(cons, sub, stars, lat, year, month, day, art, emp, sl, ctc, ctcBasis, slt) {
    var m = monthStepper(cons, sub, stars, lat, year, month, day, art, emp, sl, ctc, ctcBasis, slt);
    while (!m.step()) { /* one evaluation a step */ }
    return m.result;
  }
  // The same, one evaluation per step(), so a page can spread it over short tasks.
  // step() returns true when m.result is ready.
  // m23, v3, l: the peaks of the two measured models and of today's Starlink (if sl), each at its
  // own time, for the lines the strip draws beside the case shown
  function monthStepper(cons, sub, stars, lat, year, month, day, art, emp, sl, ctc, ctcBasis, slt) {
    var sn = sun(year, month, day), ss = sunset(lat, sn.dec), out = { result: null };
    if (ss.kind === "midnight_sun") {
      out.result = { b: 0, m: 0, s: 0, m23: 0, v3: 0, l: 0, c: 0, kind: ss.kind };
      out.step = function () { return true; };
      return out;
    }
    var polar = ss.kind === "polar_night", ref = polar ? 12 : ss.lst;
    var dm = polar ? 30 : 10, last = polar ? 1410 : 240, minute = 0;
    var b = 0, m = -1, bT = null, mT = null, m23 = 0, v3 = 0, l = 0, cc = 0;
    out.step = function () {
      if (out.result) return true;
      if (minute <= last) {
        var lst = ref + minute / 60;
        minute += dm;
        if (sunAltAz(lat, lst, sn.dec).el <= 0) {
          var eo = { lat: lat, lst: lst, dec: sn.dec, art: art, sub: sub, local: false, emp: emp, ctc: ctcBasis, slt: !!slt };
          var e = withOthers(evaluate(cons, eo), sl, ctc, eo);
          if (e.count.boley > b) { b = e.count.boley; bT = lst; }
          if (e.count.mini > m) { m = e.count.mini; mT = lst; }
          m23 = Math.max(m23, e.emps.mini23); v3 = Math.max(v3, e.emps.v3);
          if (sl) l = Math.max(l, e.count.sl);
          if (ctc) cc = Math.max(cc, e.count.ctc);
        }
        return false;
      }
      var tS = m > 0 ? mT : bT, s = 0;
      if (tS !== null) s = evaluateStars(stars, { lat: lat, lst: tS, dec: sn.dec, raSun: sn.ra, art: art,
                                                  countOnly: true }).count;
      out.result = { b: b, m: Math.max(m, 0), s: s, m23: m23, v3: v3, l: l, c: cc, kind: polar ? "polar_night" : "normal",
                     bT: bT === null ? null : Math.round((bT - ref) * 60),
                     mT: mT === null ? null : Math.round((mT - ref) * 60) };
      return true;
    };
    return out;
  }

  function evaluateStars(stars, opts) {
    var lstStar = mod(opts.raSun + opts.lst - 12.0, 24.0);
    var lat = opts.lat * DEG, sl = Math.sin(lat), cl = Math.cos(lat);
    var sa = sunAltAz(opts.lat, opts.lst, opts.dec);
    var art = (opts.art === undefined) ? null : opts.art;
    var zen = limitingMag(addGlow(skyBrightness(sa.el), art));
    var ctx = skyContext(sa.el, art);
    var mo = opts.moon ? moonState(opts.lat, opts.lst, opts.dec, opts.moon) : null;
    var mOn = !!(mo && mo.kfac > 0), sZen = addGlow(skyBrightness(sa.el), art);
    var sEl = sa.el * DEG;
    var sE = Math.cos(sEl) * Math.sin(sa.az), sN = Math.cos(sEl) * Math.cos(sa.az), sU = Math.sin(sEl);
    var countOnly = !!opts.countOnly;
    var n = 0, draw = countOnly ? null : new Growable(4 * 4096), rgb = [];
    for (var i = 0; i < stars.n; i++) {
      var ha = (lstStar - stars.ra[i]) * 15.0 * DEG;
      var d = stars.dec[i] * DEG, sd = Math.sin(d), cd = Math.cos(d), ch = Math.cos(ha);
      var sinAlt = sd * sl + cd * cl * ch;
      var alt = Math.asin(clip(sinAlt, -1, 1));
      if (!(alt > 0)) continue;
      var azN = sd * cl - cd * sl * ch, azE = -cd * Math.sin(ha);
      var m = stars.mag[i] + K_EXT * airmassLSM(alt);
      var ca, az, dE, dN, dU, vMoon = Infinity;
      if (mOn) {
        ca = Math.cos(alt); az = Math.atan2(azE, azN);
        dE = ca * Math.sin(az); dN = ca * Math.cos(az); dU = Math.sin(alt);
        vMoon = moonSky(mo, dE * mo.enu[0] + dN * mo.enu[1] + dU * mo.enu[2], dU);
        if (m < limitingMag(addGlow(sZen, vMoon))) n++;
      } else if (m < zen) n++;
      if (countOnly) continue;
      ca = Math.cos(alt); az = Math.atan2(azE, azN);
      dE = ca * Math.sin(az); dN = ca * Math.cos(az); dU = Math.sin(alt);
      var theta = Math.acos(clip(dE * sE + dN * sN + dU * sU, -1, 1)) / DEG;
      var skyL = skyAt(alt, theta, ctx);
      if (m < limitingMag(mOn ? addGlow(skyL, vMoon) : skyL)) {
        draw.push4(dE, dN, dU, m);
        rgb.push(stars.rgb[i * 3], stars.rgb[i * 3 + 1], stars.rgb[i * 3 + 2]);
      }
    }
    return { count: n, draw: draw, rgb: new Float32Array(rgb) };
  }

  /**
   * sky_view.ring_azimuth: the centre of the fullest window of width hfov,
   * sliding around the horizon. Not the mean azimuth, which for a two-lobed
   * ring lands in the gap.
   */
  function ringAzimuth(hist, hfovDeg) {
    var nb = NBINS, sum = 0;
    for (var i = 0; i < nb; i++) sum += hist[i];
    if (sum < 1) return null;
    var w = Math.max(pyRound(hfovDeg / (360.0 / nb)), 1);
    var lead = Math.floor((w - 1) / 2), best = -1, bestI = 0;
    for (var k = 0; k < nb; k++) {
      // numpy convolve 'same' over the tiled histogram, index k + nb
      var acc = 0, hiIdx = k + nb + lead;
      for (var j = hiIdx - w + 1; j <= hiIdx; j++) acc += hist[mod(j, nb)];
      if (acc > best) { best = acc; bestI = k; }
    }
    return (bestI + 0.5) * (360.0 / nb);
  }

  var api = {
    DEG: DEG, R_E: R_E, BORTLE: BORTLE, K_EXT: K_EXT,
    sun: sun, sunset: sunset, observer: observer, sunDir: sunDir, sunAltAz: sunAltAz,
    airmassLSM: airmassLSM, skyBrightness: skyBrightness, limitingMag: limitingMag,
    addGlow: addGlow, nelm: nelm, airglow: airglow, skyContext: skyContext, skyAt: skyAt,
    decodeBase64: decodeBase64, loadConstellation: loadConstellation, combine: combine,
    loadStars: loadStars, subsample: subsample, evaluate: evaluate, nightPoint: nightPoint, monthPeak: monthPeak,
    monthStepper: monthStepper, EMPIRICAL: EMPIRICAL, withStarlink: withStarlink, slSeen: slSeen, seenCount: seenCount, thinSub: thinSub, SEEN_MIN: SEEN_MIN, withCtc: withCtc, withOthers: withOthers, iauLimit: iauLimit,
    _moonGeo: moonGeo, moonAxes: moonAxes, moonState: moonState, moonSky: moonSky, julianDate: julianDate,
    evaluateStars: evaluateStars, ringAzimuth: ringAzimuth, pyRound: pyRound, gauss2: gauss2,
    SKY: { A_SUN: A_SUN, THETA0: THETA0, BELT_MAG: BELT_MAG, SHADOW_MAG: SHADOW_MAG,
           GLOW_Q: GLOW_Q }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ODC = api;
})(typeof window !== "undefined" ? window : this);
