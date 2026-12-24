/*
 * The browser front end: controls, the WebGL sky, the night curve and the
 * numbers. No physics lives here; it all comes from physics.js.
 *
 * Rendering follows frame.py so the picture looks like the published video:
 * everything is accumulated in linear flux relative to a dark sky, point
 * sources are Gaussians whose peak matches the video's pixel scale, and the
 * same partial eye-adaptation and Reinhard curve map it to the screen.
 */
(function () {
  "use strict";

  var VERSION = "2026-12-24c";   // also the ?v= on the scripts in index.html
  var HASH0 = location.hash;      // as the page was opened: a link to a note (#notesIau) or a view
  var P = window.ODC;
  var DEG = Math.PI / 180;
  var POINTS16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
                  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  var BORTLE_NAMES = { 1: "1, pristine dark site", 2: "2, dark site", 3: "3, rural",
    4: "4, rural to suburban", 5: "5, suburban", 6: "6, bright suburban",
    7: "7, suburban to urban", 8: "8, city" };
  var MOTION = { sats1: { kind: "sats", speed: 1 }, sats10: { kind: "sats", speed: 10 }, sats60: { kind: "sats", speed: 60 },
                 night: { kind: "night", speed: 1440 } };
  // frame.py reference: 95 degrees across 1,672 pixels. Point sources keep
  // the video's peak brightness at every zoom and screen size.
  var PIX_REF = Math.pow(95.0 * 3600.0 / 1672.0, 2);
  var SIGMA_SAT = 1.0, SIGMA_STAR = 1.15;
  // Width of the drawn points relative to the video. 1.0 matches the video;
  // smaller is sharper. Override with &sharp=1 in the link to compare.
  var SHARP = 0.55;

  // The measured Starlink brightness the mitigated case is scaled from (physics.js EMPIRICAL)
  var EMP_NAME = { mini23: "Gen2 Mini (2023)", v3: "Starlink V3 (2026)" };
  var EMP_SHORT = { mini23: "Gen2 Mini", v3: "V3" };
  // The three cases the sky can show: today's Starlink (the comparison) and the two brightness
  // models for Starmind. Their keys in the night curve and year strip data, and their colors.
  var CK = { sl: "l", ctc: "c", boley: "b", mini: "m" };
  var CCOL = { l: "#8fd19e", c: "#d9a0e0", b: "#ff9a3c", m: "#7ab8ff" };
  // China's CTC filings, drawn as one of the two Chinese constellations measured so far
  var CTC_NAME = { q: "Qianfan", g: "Guowang" };
  // the two comparison constellations: not Starmind, so no glints and no ring/shell split
  // Which constellations are on the sky (S.show) is one choice; how bright Starmind is (S.model,
  // no mitigation or optimistic) is another. shown(): their keys in R.e.count / draw, in drawing
  // order. primary(): the one the peak buttons, the aim and the year strip's jumps follow.
  function shown() {
    var k = [];
    if (S.show.sm) k.push(S.model);
    if (S.show.ctc) k.push("ctc");
    if (S.show.sl) k.push("sl");
    return k;
  }
  function primary() { return S.show.sm ? S.model : S.show.ctc ? "ctc" : S.show.sl ? "sl" : S.model; }
  function isShown(m) { return m === "sl" || m === "ctc" ? S.show[m] : S.show.sm && S.model === m; }
  function ck(m) { return CK[m] || "m"; }
  function $(id) { return document.getElementById(id); }
  function fmt(x) { return Math.round(x).toLocaleString("en-US"); }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function mod(x, n) { return ((x % n) + n) % n; }
  function pointName(azDeg) { return POINTS16[Math.round(mod(azDeg, 360) / 22.5) % 16]; }
  function sunTime(lst) {
    var h = mod(lst, 24), hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    if (mm === 60) { hh = (hh + 1) % 24; mm = 0; }
    var ap = hh < 12 ? "am" : "pm", h12 = hh % 12 === 0 ? 12 : hh % 12;
    return h12 + ":" + (mm < 10 ? "0" : "") + mm + " " + ap;
  }
  // ---------------------------------------------------------- clock times (December 2026)
  // The sky depends only on latitude and sun time; with a longitude the app also gives clock times.
  // The zone: the place's own (presets), else this browser's if it fits the longitude (within 2.5 h
  // of longitude/15), else whole hours from the longitude, labeled "UTC+n".
  function validZone(z) { try { new Intl.DateTimeFormat("en-US", { timeZone: z }); return true; } catch (e) { return false; } }
  var BROWSER_TZ = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch (e) { return null; } })();
  // formatters are slow to make on phones: one per zone and kind, kept
  var FMT_CACHE = {};
  function dtf(key, z, o) { return FMT_CACHE[key + z] || (FMT_CACHE[key + z] = new Intl.DateTimeFormat("en-US", o)); }
  function zoneOffsetH(z, ms) {          // hours east of UTC for zone z at instant ms
    var p = {}; dtf("parts|", z, { timeZone: z, hourCycle: "h23", year: "numeric", month: "numeric",
      day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(ms))
      .forEach(function (x) { p[x.type] = Number(x.value); });
    return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 3600e3;
  }
  // the instant (ms) of sun time lst (hours, may pass 24) on the night of S.date, or null without a longitude
  function utcOf(lst) {
    if (S.lon === null) return null;
    var p = S.date.split("-").map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]) + (lst - S.lon / 15 - N.eot) * 3600e3;
  }
  function zoneOf(ms) {
    if (S.tz) return { z: S.tz };
    if (BROWSER_TZ && Math.abs(zoneOffsetH(BROWSER_TZ, ms) - S.lon / 15) <= 2.5) return { z: BROWSER_TZ };
    var h = Math.round(S.lon / 15);
    return { off: h, name: "UTC" + (h > 0 ? "+" + h : h < 0 ? "\u2212" + -h : "") };
  }
  // "5:50 pm EST" for sun time lst, or null without a longitude; bare: no zone name
  function clockTime(lst, bare) {
    var ms = utcOf(lst);
    if (ms === null) return null;
    var zo = zoneOf(ms), s;
    if (zo.z) {
      s = dtf(bare ? "bare|" : "zone|", zo.z, { timeZone: zo.z, hour: "numeric", minute: "2-digit",
        timeZoneName: bare ? undefined : "short" }).format(new Date(ms));
    } else {
      s = dtf("bare|", "UTC", { timeZone: "UTC", hour: "numeric", minute: "2-digit" })
        .format(new Date(ms + zo.off * 3600e3)) + (bare ? "" : " " + zo.name);
    }
    return s.replace(/\u202f|\u00a0/g, " ").replace(" AM", " am").replace(" PM", " pm");
  }
  // clock minus sun time, hours, near sun time lst (for the chart's hour marks and the clock box)
  function clockShift(lst) {
    var ms = utcOf(lst), zo = zoneOf(ms);
    return -S.lon / 15 - N.eot + (zo.z ? zoneOffsetH(zo.z, ms) : zo.off);
  }
  function todayISO() {
    var d = new Date(), m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
  }
  function fatal(msg) { var f = $("fatal"); f.textContent = msg; f.hidden = false; }

  // ------------------------------------------------------------- state
  // Which brightness model shows first is chosen at random, so neither is presented as the
  // expected outcome; a shared link keeps the one it was made with (m=).
  // The mitigated case rests on measured Starlink brightness, scaled by area: Gen2 Mini (Mallama
  // et al. 2023), as published, unless e=v3 picks Starlink V3 (Mallama et al. 2026).
  // show: the constellations on the sky. Starmind and China's CTC filings together were the default
  // from December 17, 2026, with today's Starlink as well since December 21; links carry s= and
  // open as they were made, and links made before December 17 carry none and open with the one
  // case their m= names.
  var S = { lat: 37.2, date: todayISO(), t: 80, model: "mini", emp: "v3", ctc: "q",
            show: { sm: true, ctc: true, sl: true },
            bortle: 1, n: 1000000,
            spread: 10, az: 315, el: 25, fov: 90, grid: false, motion: "sats10",
            glint: 1, glintLobe: 1, glintTilt: 0, moon: false, slt: true, color: false,
            lon: -80.4, tz: "America/New_York" };   // longitude (east) and zone: clock times only (December 2026)
  var autoAim = true, elFromHash = false;

  (function readHash() {
    var h = location.hash.replace(/^#/, "");
    if (!h) return;
    var q = {};
    h.split("&").forEach(function (kv) { var p = kv.split("="); q[p[0]] = decodeURIComponent(p[1] || ""); });
    function num(k, lo, hi) { var v = parseFloat(q[k]); return isFinite(v) ? clamp(v, lo, hi) : null; }
    var v;
    if ((v = num("lat", -89, 89)) !== null) S.lat = Math.round(v * 10) / 10;
    if (/^\d{4}-\d{2}-\d{2}$/.test(q.date || "")) S.date = q.date;
    if ((v = num("t", -1440, 1440)) !== null) S.t = v;
    if (q.m === "boley" || q.m === "mini") S.model = q.m;
    if (q.c === "q" || q.c === "g") S.ctc = q.c;
    if (q.s !== undefined) {
      var sh = q.s.split(".");
      S.show = { sm: sh.indexOf("sm") >= 0, ctc: sh.indexOf("ctc") >= 0, sl: sh.indexOf("sl") >= 0 };
    } else if (q.m === "sl" || q.m === "ctc") {
      S.show = { sm: false, ctc: q.m === "ctc", sl: q.m === "sl" };
    } else if (q.m) {
      S.show = { sm: true, ctc: false, sl: false };
    }
    // V3 is the default since December 2026. Links made before December 12, 2026 carry the whole
    // state but no e=, and open with Gen2 Mini, the default they were made with
    if (q.e === "v3" || q.e === "mini23") S.emp = q.e;
    else if (q.lat !== undefined) S.emp = "mini23";
    if ((v = num("b", 1, 8)) !== null) S.bortle = Math.round(v);
    // n up to 500,000 is the sun-synchronous ring (all links made before December 2026);
    // above it, the full filing: the ring and the shells near 30 degrees
    if ((v = num("n", 1000, 1000000)) !== null) S.n = v > 500000 ? 1000000 : Math.round(v);
    if (q.sp === "30" || q.sp === "10") S.spread = Number(q.sp);
    if ((v = num("fov", 20, 120)) !== null) S.fov = v;
    if ((v = num("el", -10, 89.5)) !== null) { S.el = v; elFromHash = true; }
    if ((v = num("az", 0, 360)) !== null) { S.az = v; autoAim = false; }
    if ((v = num("sharp", 0.3, 1.5)) !== null) SHARP = v;
    // glints are on by default since December 6, 2026; links made before then with them
    // off carry no g= and now open with them on
    if ([-1, 0, 0.5, 1, 2, 5].indexOf(parseFloat(q.g)) >= 0) S.glint = parseFloat(q.g);
    if (q.gw === "1" || q.gw === "0") S.glintLobe = Number(q.gw);
    if (q.gt === "20" || q.gt === "0") S.glintTilt = Number(q.gt);
    // the Moon is off unless a link turns it on (December 2026)
    if (q.mo === "1") S.moon = true;
    if (q.cl === "1") S.color = true;          // satellites in their groups' colors
    // the default place has a longitude and zone since December 21, 2026; links made before carry
    // lat= but no lon= and open in sun time, as made
    if ((v = num("lon", -180, 180)) !== null) S.lon = Math.round(v * 10) / 10;
    else if (q.lat !== undefined) S.lon = null;
    S.tz = q.tz && validZone(q.tz) ? q.tz : q.lat !== undefined || q.lon !== undefined ? null : S.tz;
    // today's Starlink by satellite type: the default since December 21, 2026; links made before
    // then carry lat= but no st= and open as they were made, with every Starlink drawn as a Mini
    S.slt = q.st === "1" ? true : q.st === "0" ? false : q.lat === undefined;
  })();

  var hashTimer = null;
  function writeHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(function () {
      var s = "lat=" + S.lat + "&date=" + S.date + "&t=" + Math.round(S.t) + "&m=" + S.model + "&e=" + S.emp + "&c=" + S.ctc +
        "&s=" + ["sm", "ctc", "sl"].filter(function (k) { return S.show[k]; }).join(".") +
        "&b=" + S.bortle + "&n=" + S.n + "&sp=" + S.spread + "&az=" + Math.round(S.az) +
        "&el=" + Math.round(S.el) + "&fov=" + Math.round(S.fov) +
        "&g=" + S.glint + (S.glint >= 0 ? "&gw=" + S.glintLobe + "&gt=" + S.glintTilt : "") +
        (S.moon ? "&mo=1" : "") + (S.color ? "&cl=1" : "") + "&st=" + (S.slt ? 1 : 0) +
        (S.lon !== null ? "&lon=" + S.lon : "") + (S.tz ? "&tz=" + encodeURIComponent(S.tz) : "");
      history.replaceState(null, "", "#" + s);
    }, 300);
  }

  // -------------------------------------------------------------- data
  var man = window.ODC_MANIFEST;
  if (!man || !window.ODC_BLOB || !P) { fatal("The data file did not load."); return; }
  var buf = P.decodeBase64(window.ODC_BLOB);
  var stars = P.loadStars(man, buf);
  var consCache = {};
  function consFor(spread, isFull) {
    var k = String(spread);
    if (!consCache[k]) consCache[k] = P.loadConstellation(man, buf, k);
    if (!isFull) return consCache[k];
    if (!consCache.i30) consCache.i30 = P.loadConstellation(man, buf, "i30");
    if (!consCache["full" + k]) consCache["full" + k] = P.combine(consCache[k], consCache.i30);
    return consCache["full" + k];
  }
  function cons() { return consFor(S.spread, full()); }
  // today's Starlink (variant "sl"), added to every computation (physics.withStarlink)
  var slCons = man.variants.sl ? P.loadConstellation(man, buf, "sl") : null;
  // China's CTC-1 and CTC-2 filings (variant "ctc"), the same way (physics.withOthers)
  var ctcCons = man.variants.ctc ? P.loadConstellation(man, buf, "ctc") : null;
  function full() { return S.n > 500000; }

  // ------------------------------------------------------------ worker
  // The heavy arithmetic runs in worker.js, off this thread, so drawing and dragging stay smooth.
  // Where a worker cannot start (a page opened from a file) or fails, the same calls run here.
  var WK = null, wSeq = 0, wPending = {};
  function runHere(q) {
    var c = consFor(q.spread, q.full), sub = P.subsample(c, q.n);
    if (q.kind === "eval") {
      var o = {}; for (var k in q.opts) o[k] = q.opts[k]; o.sub = sub;
      return P.withOthers(P.evaluate(c, o), slCons, ctcCons, o);
    }
    if (q.kind === "seen") return q.what === "sm" ? P.seenCount(c, P.thinSub(c, sub, q.keep), q.opts, q.step) : P.slSeen(slCons, q.opts);
    if (q.kind === "night") return q.pts.map(function (o) { return P.nightPoint(c, sub, stars, o, slCons, ctcCons); });
    return P.monthPeak(c, sub, stars, q.lat, q.year, q.month, q.day, q.art, q.emp, slCons, ctcCons, q.ctc, q.slt);
  }
  function hereLater(q, res, rej, delay) {
    if (q.kind === "month") {
      // a month is 25 evaluations: in pieces of about 14 ms, as before the worker
      var c = consFor(q.spread, q.full);
      var m = P.monthStepper(c, P.subsample(c, q.n), stars, q.lat, q.year, q.month, q.day, q.art, q.emp, slCons, ctcCons, q.ctc, q.slt);
      var piece = function () {
        try {
          var t0 = performance.now(), done = false;
          while (!(done = m.step()) && performance.now() - t0 < 14) { /* step */ }
          if (done) res(m.result); else setTimeout(piece, 0);
        } catch (err) { rej(err); }
      };
      setTimeout(piece, delay || 0);
      return;
    }
    setTimeout(function () { try { res(runHere(q)); } catch (err) { rej(err); } }, delay || 0);
  }
  function workerFailed() {
    if (!WK) return;
    try { WK.terminate(); } catch (err) { /* already gone */ }
    WK = null;
    var p = wPending; wPending = {};
    Object.keys(p).forEach(function (id) { hereLater(p[id].q, p[id].res, p[id].rej); });
  }
  try {
    WK = new Worker("worker.js?v=" + VERSION);
    WK.onmessage = function (ev) {
      var m = ev.data, p = wPending[m.id];
      if (!p) return;
      delete wPending[m.id];
      if (m.error) { console.error(m.error); workerFailed(); hereLater(p.q, p.res, p.rej); }
      else p.res(m.result);
    };
    WK.onerror = function (ev) { if (ev.preventDefault) ev.preventDefault(); workerFailed(); };
  } catch (err) { WK = null; }
  // q: { kind, ... } for the constellation of the moment (or q.spread, q.full, q.n if set)
  function call(q, delayHere) {
    if (q.spread === undefined) { q.spread = S.spread; q.full = full(); q.n = S.n; }
    return new Promise(function (res, rej) {
      if (WK) { q.id = ++wSeq; wPending[q.id] = { q: q, res: res, rej: rej }; WK.postMessage(q); }
      else hereLater(q, res, rej, delayHere);
    });
  }

  // The night for this latitude and date. Time is minutes after sunset, or
  // after local solar noon where the Sun does not set or rise.
  var N = null;
  function computeNight() {
    var ymd = S.date.split("-").map(Number);
    var sun = P.sun(ymd[0], ymd[1], ymd[2]);
    var ss = P.sunset(S.lat, sun.dec);
    var n = { dec: sun.dec, ra: sun.ra, eot: sun.eot, kind: ss.kind };
    if (ss.kind === "normal") {
      n.ref = ss.lst;
      n.len = (48 - 2 * ss.lst) * 60;          // sunset to next sunrise, minutes
      n.lo = -20; n.hi = Math.round(n.len + 20);
    } else {
      n.ref = 12.0; n.len = 1440; n.lo = 0; n.hi = 1440;
    }
    return n;
  }
  function lstNow() { return N.ref + S.t / 60.0; }
  // the Moon for physics.js (opts.moon): the date and the Sun's RA, or null with it off
  function moonOpt(anyway) {
    if (!S.moon && !anyway) return null;
    var ymd = S.date.split("-").map(Number);
    return { y: ymd[0], m: ymd[1], d: ymd[2], ra: N.ra, lon: S.lon === null ? 0 : S.lon };
  }

  // ------------------------------------------------------ the instant
  var R = null, orbitT = 0;
  function evalOpts() {
    return { lat: S.lat, lst: lstNow(), dec: N.dec, t: orbitT, art: P.BORTLE[S.bortle], local: true, vel: true, emp: S.emp, ctc: S.ctc, slt: S.slt,
             moon: moonOpt(),
             glint: S.glint >= 0 ? { sigma: S.glint * DEG, lobe: S.glintLobe * DEG,
                                     tilt: S.glintTilt * DEG } : null };
  }
  // everything an evaluation depends on but the moment (lst) and the orbits' motion (t)
  function evalKey() {
    return [S.lat, S.date, S.bortle, S.n, S.spread, S.emp, S.ctc, S.glint, S.glintLobe, S.glintTilt, S.moon, S.slt, S.moon && S.lon].join("|");
  }
  // e was computed for orbit time tEval and sidereal time lst
  function setR(e, tEval, lst) {
    var art = P.BORTLE[S.bortle], mopt = moonOpt(), stKey = [S.lat, lst, N.dec, N.ra, S.bortle, S.moon, S.moon && S.lon].join("|");
    var st = R && R.stKey === stKey ? R.st :
      P.evaluateStars(stars, { lat: S.lat, lst: lst, dec: N.dec, raSun: N.ra, art: art, moon: mopt });
    var sa = P.sunAltAz(S.lat, lst, N.dec), mo = mopt ? P.moonState(S.lat, lst, N.dec, mopt) : null;
    var szen = P.addGlow(P.skyBrightness(sa.el), art);
    // with the Moon off: the Moon as it is, if at night its light would matter (it would take 0.1
    // magnitude or more from the faintest thing visible overhead), for the notice that it is left out
    var moOff = null;
    if (!mopt && sa.el < 0) {
      var m2 = P.moonState(S.lat, lst, N.dec, moonOpt(true));
      if (m2.kfac > 0 && P.limitingMag(szen) - P.limitingMag(P.addGlow(szen, P.moonSky(m2, m2.enu[2], 1))) >= 0.1) moOff = m2;
    }
    // the eye adapts to the moonlit sky too: the exposure follows the zenith with the Moon's light
    if (mo && mo.kfac > 0) szen = P.addGlow(szen, P.moonSky(mo, mo.enu[2], 1));
    R = { e: e, st: st, sun: sa, moon: mo, moonOff: moOff, szen: szen, tEval: tEval, lst: lst, stKey: stKey };
    uploadPoints();
    dirty = true;
  }
  // seconds of orbital motion since the satellites on screen were computed: the shader carries
  // them along their orbits that far
  function evalLag() { return R && R.e.vel ? orbitT - R.tEval : 0; }
  function evaluateNow() {
    var o = evalOpts();
    o.sub = P.subsample(cons(), S.n);
    setR(P.withOthers(P.evaluate(cons(), o), slCons, ctcCons, o), o.t, o.lst);
  }
  // In the worker, newest wins: one evaluation at a time, and when it returns, another if anything
  // moved meanwhile. A result for settings since changed is dropped.
  var evalBusy = false, evalMs = 0;
  function evalAsync() {
    if (evalBusy) return;
    evalBusy = true;
    var o = evalOpts(), key = evalKey(), t0 = performance.now();
    call({ kind: "eval", opts: o }, WK ? 0 : Math.min(2 * evalMs, 400)).then(function (e) {
      evalBusy = false; evalMs = performance.now() - t0;
      if (evalKey() === key) {
        setR(e, o.t, o.lst);
        // while playing, the table and counts a few times a second, not with every new set of
        // positions: on a phone that work stalled the frame and the moving dots stepped unevenly
        var now = performance.now();
        if (!playing || !(now - lastPanels < 400)) { lastPanels = now; updatePanels(); updateTimeReadout(); }
        if (S.t !== lastCurveT) { drawCurve(); lastCurveT = S.t; }
      }
      if (evalKey() !== key || lstNow() !== o.lst || orbitT !== o.t) evalAsync();
    }, function (err) { evalBusy = false; console.error(err); });
  }

  // How many different satellites show over the next 10 minutes: today's Starlink (physics.slSeen),
  // for the line under its row, and Starmind in both cases (physics.seenCount), for the sentence
  // above the sky. Starlink is the mean over SEEN_ARR arrangements of the satellites (half an hour of
  // orbital motion apart), so a small count is not one draw's luck and does not flicker as they
  // move. Starmind is counted on a sample of about SM_KEEP satellites every SM_STEP seconds (within
  // 2% of every satellite every 10 s), and where few of the sample show, over SM_ARR arrangements.
  // One arrangement per call, so the moving sky never waits long for the worker.
  var SEEN_ARR = 6, SM_ARR = 8, SM_KEEP = 100000, SM_STEP = 20;
  var seen = { key: "", n: null, sm: null, lst: 0, nSm: 0, busy: false, at: -1e9, timer: 0 };
  function seenKey() {
    return [S.lat, S.date, S.bortle, S.moon, S.slt, S.moon && S.lon, S.n, S.spread, S.emp, lstNow()].join("|");
  }
  function seenAsync() {
    if (!slCons || seen.busy || seen.timer || seen.key === seenKey()) return;
    seen.timer = setTimeout(function () {
      seen.timer = 0; seen.busy = true; seen.at = performance.now();
      var o = evalOpts(), key = seenKey(), i = 0, sum = 0, j = 0, mi = 0, bo = 0, live = playing, nSm = S.n;
      o.local = o.vel = false; o.glint = null;
      function end() { seen.busy = false; if (R) updatePanels(); }   // asks again if anything changed
      function fail(err) { seen.busy = false; seen.key = key; console.error(err); }
      function stale() { return !playing && seenKey() !== key; }     // the settings moved on
      function opt(t) { var q = {}; for (var k in o) q[k] = o[k]; q.t = t; return q; }
      function starmind() {
        if (stale()) { end(); return; }
        call({ kind: "seen", what: "sm", keep: Math.min(1, SM_KEEP / nSm), step: SM_STEP, opts: opt(1800 * j) }).then(function (r) {
          mi += r.mini; bo += r.boley;
          if (++j < SM_ARR && r.raw < 200 && !live) { starmind(); return; }
          seen.sm = { mini: mi / j, boley: bo / j }; seen.lst = o.lst; seen.nSm = nSm; seen.key = key; end();
        }, fail);
      }
      (function next() {
        if (stale()) { end(); return; }
        call({ kind: "seen", opts: opt(1800 * i) }).then(function (n) {
          sum += n;
          if (++i < SEEN_ARR) { next(); return; }
          seen.n = sum / SEEN_ARR;
          if (R && !stale()) updatePanels();
          starmind();
        }, fail);
      })();
    }, Math.max(playing ? 1500 - (performance.now() - seen.at) : 0, 60));
  }
  // "about 180", to two figures; "fewer than 1"; "none"
  function about(x) {
    if (x === 0) return "none";
    if (x < 0.95) return "fewer than 1";
    var p = Math.pow(10, Math.max(Math.floor(Math.log10(x)) - 1, 0));
    return "about " + fmt(Math.round(x / p) * p);
  }

  // --------------------------------------------------------------- GL
  var canvas = $("sky"), overlay = $("overlay"), octx = overlay.getContext("2d");
  var gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
  var glOK = !!gl, floatOK = false, W = 1, H = 1, dpr = 1;
  var progSky, progPts, progTone, vaoTri, bufTri, fbo = null, fboTex = null;
  var bufSat = { boley: null, mini: null, sl: null, ctc: null }, nSat = { boley: 0, mini: 0, sl: 0, ctc: 0 };
  var bufVel = { boley: null, mini: null, sl: null, ctc: null };
  var bufStar = null, bufStarCol = null, nStar = 0;

  var GLSL_COMMON = [
    "const float DEG = 0.017453292519943295;",
    "float log10f(float x) { return log(x) * 0.4342944819032518; }",
    "float pow10(float x) { return exp(x * 2.302585092994046); }",
    // the horizon silhouette, degrees, as a function of azimuth
    "float ridge(float az) {",
    "  return 0.55*sin(3.0*az+1.3) + 0.35*sin(7.0*az+0.4) + 0.22*sin(13.0*az+2.1)",
    "       + 0.12*sin(29.0*az+0.7) + 0.35; }",
    "vec3 tone(vec3 x) { return pow(x / (1.0 + x), vec3(1.0 / 2.2)); }"
  ].join("\n");

  var VS_TRI = "#version 300 es\nlayout(location=0) in vec2 aPos; out vec2 vNdc;\n" +
    "void main(){ vNdc = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }";

  // skymodel.brightness and skymodel.colour, per pixel
  var FS_SKY = "#version 300 es\nprecision highp float;\n" + GLSL_COMMON + "\n" + [
    "in vec2 vNdc; out vec4 o;",
    "uniform vec3 uFwd, uRight, uUp, uSun; uniform vec2 uTan;",
    "uniform float uS0, uTwi, uShad, uH, uArt, uExposure, uGlowQ, uDirect;",
    "uniform vec3 uMoon; uniform float uMoonK, uKext;",
    "float airmassSK(float alt) {",
    "  float z = clamp(90.0 - max(alt / DEG, 2.0), 0.0, 88.0);",
    "  return 1.0 / (cos(z * DEG) + 0.50572 * pow(96.07995 - z, -1.6364)); }",
    "float airglow(float alt) {",
    "  float z = 1.5707963267948966 - max(alt, 0.5 * DEG);",
    "  float sz = sin(z); float q = uGlowQ * sz * sz;",
    "  float vr = 1.0 / sqrt(max(1.0 - q, 1e-6));",
    "  float ratio = vr * pow10(-0.06 * (airmassSK(alt) - 1.0));",
    "  return -2.5 * log10f(max(ratio, 1e-6)); }",
    "void main() {",
    "  vec3 d = normalize(uFwd + vNdc.x * uTan.x * uRight + vNdc.y * uTan.y * uUp);",
    "  float alt = asin(clamp(d.z, -1.0, 1.0));",
    "  float az = atan(d.x, d.y);",
    "  float ground = alt / DEG < ridge(az) ? 1.0 : 0.0;",
    "  float a = max(alt, 0.0);",
    "  float theta = acos(clamp(dot(d, uSun), -1.0, 1.0)) / DEG;",
    "  float ag = airglow(a);",
    "  float S = uS0 - 3.0 * uTwi * exp(-theta / 28.0) + ag;",
    "  float anti = clamp((theta - 90.0) / 60.0, 0.0, 1.0);",
    "  float e = a / DEG;",
    "  float inside = clamp((uH - e) / 4.0, 0.0, 1.0);",
    "  float u = (e - uH - 4.0) / 5.0;",
    "  S += uShad * anti * (0.85 * inside - 0.55 * exp(-u * u));",
    "  if (uArt > 0.0) S = -2.5 * log10f(pow10(-0.4 * S) + pow10(-0.4 * (uArt + ag)));",
    // moonlight, physics.moonSky (Krisciunas & Schaefer 1991, aerosol term x10). Added as light,
    // compressed logarithmically (for the screen only) so the glow keeps its gradient out to tens
    // of degrees and the Moon stays brighter than its own glow
    "  float Fm = 0.0;",
    "  if (uMoonK > 0.0) {",
    "    float rho = max(acos(clamp(dot(d, uMoon), -1.0, 1.0)) / DEG, 0.25); float cr = cos(rho * DEG);",
    "    float f = 229086.765 * (1.06 + cr * cr) + 10.0 * pow10(6.15 - rho / 40.0);",
    "    float sa = max(d.z, 0.0); float X = 1.0 / sqrt(1.0 - 0.96 * (1.0 - sa * sa));",
    "    float B = uMoonK * f * (1.0 - pow10(-0.4 * uKext * X));",
    "    float Vm = (20.7233 - log(B / 34.08)) / 0.92104;",
    "    Fm = pow10(-0.4 * (Vm - 21.7)) * uExposure;",
    "    Fm = 0.15 * log(1.0 + Fm / 0.15);",
    "  }",
    "  float w = clamp(exp(-theta / 46.0) * clamp(1.0 - a / (35.0 * DEG), 0.0, 1.0) * (0.15 + 0.85 * uTwi), 0.0, 1.0);",
    "  float ub = (e - uH - 4.0) / 6.0;",
    "  float b = clamp(exp(-ub * ub) * clamp((theta - 100.0) / 60.0, 0.0, 1.0) * uShad, 0.0, 1.0);",
    "  vec3 c = mix(vec3(0.42, 0.55, 1.0), vec3(1.0, 0.62, 0.34), w);",
    "  c = mix(c, vec3(1.0, 0.68, 0.72), b);",
    "  vec3 v = (pow10(-0.4 * (S - 21.7)) * uExposure + Fm) * c;",
    "  if (ground > 0.5) v = vec3((v.r + v.g + v.b) / 3.0) * 0.018 * vec3(1.0, 0.94, 0.86);",
    "  o = vec4(uDirect > 0.5 ? tone(v) : v, 1.0);",
    "}"].join("\n");

  // "Color by group": the table's and charts' colors (index.html, :root) as light. More saturated than on
  // the page, since the tone curve pales them, and scaled to the luminance of the white they replace, so a
  // satellite is as bright in color as without.
  var GROUP_RGB = (function () {
    var hex = { sl: "8fd19e", ctc: "d9a0e0", mini: "7ab8ff", boley: "ff9a3c" }, out = {};
    function lum(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
    Object.keys(hex).forEach(function (m) {
      var c = [0, 2, 4].map(function (i) { return parseInt(hex[m].substr(i, 2), 16) / 255; });
      var top = Math.max(c[0], c[1], c[2]);
      c = c.map(function (x) { return Math.pow(x / top, 2.2 * 2.2); });
      var k = lum([0.95, 0.97, 1.0]) / lum(c);
      out[m] = c.map(function (x) { return x * k; });
    });
    return out;
  })();

  var VS_PTS = "#version 300 es\nprecision highp float;\n" + GLSL_COMMON + "\n" + [
    "layout(location=0) in vec3 aDir0; layout(location=1) in float aMag; layout(location=2) in vec3 aCol;",
    // velocity (km/s) and range (km) at the last evaluation: carried along the orbit for uDt seconds
    // until the next one. Stars get (0, 0, 0, 1) and stay put.
    "layout(location=3) in vec4 aVel;",
    "uniform vec3 uFwd, uRight, uUp; uniform vec2 uTan;",
    "uniform float uFluxK, uSigma, uMaxR, uCull, uDt;",
    "out float vPeak; out vec3 vCol; out float vSize;",
    "void main() {",
    "  vec3 aDir = normalize(aDir0 * aVel.w + aVel.xyz * uDt);",
    "  float z = dot(aDir, uFwd);",
    "  float peak = uFluxK * exp2(-1.3287712379549449 * (aMag - 21.7));",
    "  float r = min(uSigma * sqrt(2.0 * log(max(peak / 0.0015, 1.0))), uMaxR);",
    "  float alt = asin(clamp(aDir.z, -1.0, 1.0)) / DEG;",
    "  bool hide = z <= 0.02 || r < uCull || alt < ridge(atan(aDir.x, aDir.y));",
    "  vec2 ndc = vec2(dot(aDir, uRight), dot(aDir, uUp)) / (max(z, 0.02) * uTan);",
    "  gl_Position = hide ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(ndc, 0.0, 1.0);",
    "  vSize = 2.0 * ceil(r) + 1.0;",
    "  gl_PointSize = hide ? 0.0 : vSize;",
    "  vPeak = peak; vCol = aCol;",
    "}"].join("\n");

  var FS_PTS = "#version 300 es\nprecision highp float;\n" + GLSL_COMMON + "\n" + [
    "in float vPeak; in vec3 vCol; in float vSize; out vec4 o;",
    "uniform float uSigma, uDirect;",
    "void main() {",
    "  vec2 p = (gl_PointCoord - 0.5) * vSize;",
    "  vec3 v = vCol * vPeak * exp(-dot(p, p) / (2.0 * uSigma * uSigma));",
    "  o = vec4(uDirect > 0.5 ? tone(v) : v, 1.0);",
    "}"].join("\n");

  var FS_TONE = "#version 300 es\nprecision highp float;\n" + GLSL_COMMON + "\n" + [
    "uniform sampler2D uTex; out vec4 o;",
    "void main() {",
    "  vec3 x = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0).rgb;",
    "  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);",
    "  o = vec4(tone(max(x, 0.0)) + (n - 0.5) / 255.0, 1.0);",
    "}"].join("\n");

  function compile(vs, fs) {
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    p.u = {};
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name; p.u[nm] = gl.getUniformLocation(p, nm); }
    return p;
  }

  function initGL() {
    if (!glOK) { fatal("This page needs WebGL 2, which this browser does not provide. The numbers still work."); return; }
    try {
      floatOK = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
      progSky = compile(VS_TRI, FS_SKY);
      progPts = compile(VS_PTS, FS_PTS);
      progTone = compile(VS_TRI, FS_TONE);
    } catch (err) { glOK = false; fatal("WebGL setup failed: " + err.message); return; }
    vaoTri = gl.createVertexArray(); gl.bindVertexArray(vaoTri);
    bufTri = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufTri);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    ["boley", "mini", "sl", "ctc"].forEach(function (m) { bufSat[m] = gl.createBuffer(); bufVel[m] = gl.createBuffer(); });
    bufStar = gl.createBuffer(); bufStarCol = gl.createBuffer();
  }

  function makeFBO() {
    if (!glOK || !floatOK) return;
    if (fbo) { gl.deleteFramebuffer(fbo); gl.deleteTexture(fboTex); }
    fboTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) floatOK = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function uploadPoints() {
    if (!glOK || !R) return;
    ["boley", "mini", "sl", "ctc"].forEach(function (m) {
      var g = R.e.draw[m];
      if (!g) { nSat[m] = 0; return; }
      gl.bindBuffer(gl.ARRAY_BUFFER, bufSat[m]);
      gl.bufferData(gl.ARRAY_BUFFER, g.a.subarray(0, g.n), gl.DYNAMIC_DRAW);
      nSat[m] = g.n / 4;
      var vv = R.e.vel && R.e.vel[m];
      gl.bindBuffer(gl.ARRAY_BUFFER, bufVel[m]);
      gl.bufferData(gl.ARRAY_BUFFER, vv ? vv.a.subarray(0, vv.n) : new Float32Array(0), gl.DYNAMIC_DRAW);
    });
    var s = R.st.draw;
    gl.bindBuffer(gl.ARRAY_BUFFER, bufStar);
    gl.bufferData(gl.ARRAY_BUFFER, s.a.subarray(0, s.n), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufStarCol);
    gl.bufferData(gl.ARRAY_BUFFER, R.st.rgb, gl.DYNAMIC_DRAW);
    nStar = s.n / 4;
  }

  // Camera: frame.basis, in east/north/up
  function camera() {
    if (PT.on && PT.cur) {
      var t = Math.tan(S.fov * DEG / 2);
      return { fwd: PT.cur.f, right: PT.cur.r, up: PT.cur.u, tanH: t, tanV: t * H / W };
    }
    var a = S.az * DEG, e = clamp(S.el, -10, 89.5) * DEG;
    var fwd = [Math.cos(e) * Math.sin(a), Math.cos(e) * Math.cos(a), Math.sin(e)];
    var right = [fwd[1], -fwd[0], 0], rn = Math.hypot(right[0], right[1]);
    right = [right[0] / rn, right[1] / rn, 0];
    var up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2],
              right[0] * fwd[1] - right[1] * fwd[0]];
    var th = Math.tan(S.fov * DEG / 2);
    return { fwd: fwd, right: right, up: up, tanH: th, tanV: th * H / W };
  }
  function ridgeDeg(az) {
    return 0.55 * Math.sin(3 * az + 1.3) + 0.35 * Math.sin(7 * az + 0.4) +
      0.22 * Math.sin(13 * az + 2.1) + 0.12 * Math.sin(29 * az + 0.7) + 0.35;
  }

  function draw() {
    if (!glOK || !R) return;
    var cam = camera();
    var sa = R.sun, sEl = sa.el * DEG;
    var sunENU = [Math.cos(sEl) * Math.sin(sa.az), Math.cos(sEl) * Math.cos(sa.az), Math.sin(sEl)];
    var ctx = P.skyContext(sa.el, P.BORTLE[S.bortle]);
    var exposure = 0.028 * Math.pow(Math.pow(10, -0.4 * (21.7 - R.szen)), 0.72);
    var direct = floatOK ? 0 : 1;
    // Point spread. The eye resolves about 1 arcmin, far finer than a pixel
    // at these fields of view, so points are drawn as tight as the screen
    // allows without shimmering. Peak brightness is unchanged; only the halo
    // shrinks. The counts are not affected.
    var cssW = W / dpr, sigmaK = Math.max(SHARP * dpr * clamp(cssW / 1400, 0.5, 1.25), 0.7);
    // Keep the same set of faint points drawn whatever SHARP is, so the
    // picture still matches the counts: the cull scales with the width.
    var sigmaK0 = Math.max(dpr * clamp(cssW / 1400, 0.5, 1.25), 0.9);
    var cullR = 0.35 * sigmaK / sigmaK0;

    gl.bindFramebuffer(gl.FRAMEBUFFER, floatOK ? fbo : null);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(progSky);
    var u = progSky.u;
    gl.uniform3fv(u.uFwd, cam.fwd); gl.uniform3fv(u.uRight, cam.right); gl.uniform3fv(u.uUp, cam.up);
    gl.uniform3fv(u.uSun, sunENU); gl.uniform2f(u.uTan, cam.tanH, cam.tanV);
    gl.uniform1f(u.uS0, ctx.S0); gl.uniform1f(u.uTwi, ctx.twi); gl.uniform1f(u.uShad, ctx.shad); gl.uniform1f(u.uH, ctx.h);
    gl.uniform1f(u.uArt, ctx.art === null ? -1 : ctx.art); gl.uniform1f(u.uExposure, exposure);
    gl.uniform1f(u.uGlowQ, P.SKY.GLOW_Q); gl.uniform1f(u.uDirect, direct);
    var mo = R.moon;
    gl.uniform3fv(u.uMoon, mo ? mo.enu : [0, 0, 1]); gl.uniform1f(u.uMoonK, mo ? mo.kfac : 0);
    gl.uniform1f(u.uKext, P.K_EXT);
    gl.bindVertexArray(vaoTri); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(progPts); u = progPts.u;
    gl.uniform3fv(u.uFwd, cam.fwd); gl.uniform3fv(u.uRight, cam.right); gl.uniform3fv(u.uUp, cam.up);
    gl.uniform2f(u.uTan, cam.tanH, cam.tanV); gl.uniform1f(u.uDirect, direct);
    var maxR = Math.min(28, gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] / 2 - 1);
    gl.uniform1f(u.uMaxR, maxR);

    function pts(buffer, n, sigmaRef, colBuf, col, velBuf, dt) {
      if (!n) return;
      gl.uniform1f(u.uDt, velBuf ? dt : 0);
      if (velBuf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, velBuf);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
      } else { gl.disableVertexAttribArray(3); gl.vertexAttrib4f(3, 0, 0, 0, 1); }
      gl.uniform1f(u.uSigma, sigmaRef * sigmaK);
      gl.uniform1f(u.uCull, cullR);
      gl.uniform1f(u.uFluxK, exposure / PIX_REF / (2 * Math.PI * sigmaRef * sigmaRef));
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
      if (colBuf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
      } else { gl.disableVertexAttribArray(2); gl.vertexAttrib3f(2, col[0], col[1], col[2]); }
      gl.drawArrays(gl.POINTS, 0, n);
    }
    pts(bufStar, nStar, SIGMA_STAR, bufStarCol, null, null, 0);
    shown().forEach(function (m) {
      if (!nSat[m]) return;
      var hasVel = !!(R.e.vel && R.e.vel[m]);
      pts(bufSat[m], nSat[m], SIGMA_SAT, null, S.color ? GROUP_RGB[m] : [0.95, 0.97, 1.0], hasVel ? bufVel[m] : null, evalLag());
    });
    gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    gl.disableVertexAttribArray(3);
    gl.disable(gl.BLEND);

    if (floatOK) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(progTone);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.uniform1i(progTone.u.uTex, 0);
      gl.bindVertexArray(vaoTri); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    }
    drawOverlay(cam);
  }

  // ------------------------------------------------------------- the Moon
  // Drawn, not measured (the counts use physics.moonSky). NASA's LRO albedo map (moonmap.js) on a
  // sphere at the Moon's true size, lit from the Sun's direction (Lommel-Seeliger: a full Moon is
  // as bright at its edge as at its center), turned as the IAU rotation model and the Moon's place
  // put it, so its tilt and librations are those seen from this latitude. Reddened and dimmed by
  // the air along the line of sight (redder light passes more easily); the dark part shows
  // earthshine in proportion to how much of the Earth is lit as seen from the Moon.
  var moonTex = null, moonLoading = false, moonCanvas = null;
  function loadMoonTex() {
    if (moonTex || moonLoading || !window.ODC_MOONMAP) return;
    moonLoading = true;
    var img = new Image();
    img.onload = function () {
      var c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      var x = c.getContext("2d"); x.drawImage(img, 0, 0);
      var px = x.getImageData(0, 0, c.width, c.height).data, a = new Float32Array(c.width * c.height);
      for (var i = 0; i < a.length; i++) a[i] = px[4 * i] / 255;
      // the brightest highlands to white (the 98th percentile), so a full Moon reads as bright
      var srt = Array.prototype.slice.call(a).sort(function (p, q) { return p - q; }), top = srt[Math.floor(0.98 * srt.length)];
      for (i = 0; i < a.length; i++) a[i] = Math.min(a[i] / top, 1);
      moonTex = { w: c.width, h: c.height, a: a }; dirty = true;
    };
    img.src = window.ODC_MOONMAP;
  }
  function moonAlbedo(lon, lat) {          // radians; bilinear, wrapping in longitude
    var t = moonTex, u = (lon / (2 * Math.PI) + 0.5) * t.w - 0.5, v = (0.5 - lat / Math.PI) * t.h - 0.5;
    var i0 = Math.floor(u), j0 = clamp(Math.floor(v), 0, t.h - 2), fu = u - i0, fv = clamp(v - j0, 0, 1);
    var i1 = mod(i0 + 1, t.w); i0 = mod(i0, t.w);
    var a = t.a, w = t.w;
    return (a[j0 * w + i0] * (1 - fu) + a[j0 * w + i1] * fu) * (1 - fv) +
           (a[(j0 + 1) * w + i0] * (1 - fu) + a[(j0 + 1) * w + i1] * fu) * fv;
  }
  function drawMoon(cam) {
    var mo = R && R.moon;
    if (!mo || mo.alt < -1) return;
    loadMoonTex();
    if (!moonTex) return;
    var m = mo.enu, c = project(cam, m);
    if (!c) return;
    var rPx = Math.tan(mo.radius) / cam.tanH * W / 2, box = Math.ceil(rPx + 2);
    if (c[0] < -box || c[0] > W + box || c[1] < -box || c[1] > H + box) return;
    // east/north/up to J2000 equatorial, through the sidereal time that placed the Moon
    var th = mo.st * 15 * DEG, ph = S.lat * DEG, st = Math.sin(th), ct = Math.cos(th);
    var sp = Math.sin(ph), cp = Math.cos(ph);
    var Ex = [-st, ct, 0], Nx = [-sp * ct, -sp * st, cp], Ux = [cp * ct, cp * st, sp];
    var ax = P.moonAxes(mo.jdTT);
    // the Moon's three axes in east/north/up
    function toENU(v) { return [v[0] * Ex[0] + v[1] * Ex[1] + v[2] * Ex[2], v[0] * Nx[0] + v[1] * Nx[1] + v[2] * Nx[2],
                                v[0] * Ux[0] + v[1] * Ux[1] + v[2] * Ux[2]]; }
    var A0 = toENU(ax.lon0), A90 = toENU(ax.lon90), AP = toENU(ax.pole);
    // directions across the disk: e1 to the right of the screen, e2 up, both square to the Moon
    var e1 = [cam.right[0], cam.right[1], cam.right[2]], k = e1[0] * m[0] + e1[1] * m[1] + e1[2] * m[2];
    e1 = [e1[0] - k * m[0], e1[1] - k * m[1], e1[2] - k * m[2]];
    var n1 = Math.hypot(e1[0], e1[1], e1[2]); e1 = [e1[0] / n1, e1[1] / n1, e1[2] / n1];
    var e2 = [m[1] * e1[2] - m[2] * e1[1], m[2] * e1[0] - m[0] * e1[2], m[0] * e1[1] - m[1] * e1[0]];
    if (e2[0] * cam.up[0] + e2[1] * cam.up[1] + e2[2] * cam.up[2] < 0) e2 = [-e2[0], -e2[1], -e2[2]];
    var sun = mo.sunENU;
    var X = P.airmassLSM(Math.max(mo.alt, 0) * DEG);
    // through X airmasses: extinction per airmass of about 0.10 (red), 0.15 (green), 0.25 (blue)
    var tint = [Math.pow(10, 0.4 * 0.05 * (X - 1)), 1, Math.pow(10, -0.4 * 0.10 * (X - 1))];
    var tm = Math.max(tint[0], 1); tint = [tint[0] / tm, tint[1] / tm, tint[2] / tm];
    var dim = clamp(Math.pow(10, -0.4 * P.K_EXT * (X - 1) * 0.35), 0.3, 1);
    var earthLit = (1 - Math.cos(mo.phase * DEG)) / 2;     // the Earth's phase seen from the Moon
    var es = 0.012 * earthLit;
    var size = 2 * box + 1, ss = rPx < 12 ? 4 : (rPx < 40 ? 3 : 2);
    if (!moonCanvas) moonCanvas = document.createElement("canvas");
    if (moonCanvas.width !== size || moonCanvas.height !== size) { moonCanvas.width = size; moonCanvas.height = size; }
    var mctx = moonCanvas.getContext("2d"), img = mctx.createImageData(size, size), px = img.data;
    var x0 = Math.round(c[0]) - box, y0 = Math.round(c[1]) - box;
    for (var j = 0; j < size; j++) for (var i = 0; i < size; i++) {
      var acc = 0, cov = 0;
      for (var sj = 0; sj < ss; sj++) for (var si = 0; si < ss; si++) {
        var dx = (x0 + i + (si + 0.5) / ss - c[0]) / rPx, dy = -(y0 + j + (sj + 0.5) / ss - c[1]) / rPx;
        var r2 = dx * dx + dy * dy;
        if (r2 >= 1) continue;
        var mu = Math.sqrt(1 - r2);
        // the point on the near side, and its direction from here (for the horizon)
        var n = [dx * e1[0] + dy * e2[0] - mu * m[0], dx * e1[1] + dy * e2[1] - mu * m[1], dx * e1[2] + dy * e2[2] - mu * m[2]];
        var sr = Math.sin(mo.radius);
        var dir = [m[0] + sr * (dx * e1[0] + dy * e2[0]), m[1] + sr * (dx * e1[1] + dy * e2[1]), m[2] + sr * (dx * e1[2] + dy * e2[2])];
        var dl = Math.hypot(dir[0], dir[1], dir[2]);
        if (Math.asin(dir[2] / dl) / DEG < ridgeDeg(Math.atan2(dir[0], dir[1]))) continue;
        var lon = Math.atan2(n[0] * A90[0] + n[1] * A90[1] + n[2] * A90[2], n[0] * A0[0] + n[1] * A0[1] + n[2] * A0[2]);
        var lat = Math.asin(clamp(n[0] * AP[0] + n[1] * AP[1] + n[2] * AP[2], -1, 1));
        var alb = moonAlbedo(lon, lat);
        var mu0 = n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2];
        // Lommel-Seeliger, 1 at the center of a full Moon; earthshine where the Sun is down
        var L = mu0 > 0 ? 2 * mu0 / (mu0 + mu) : 0;
        var lin = Math.pow(alb, 2.2) * (L + es);
        // far brighter than anything else in the sky: the maria mid-gray, the highlands white
        var v = Math.min(1.3 * Math.pow(lin, 1 / 2.2), 1) * dim;
        acc += v; cov++;
      }
      if (!cov) continue;
      // the Moon's light over the sky, which lies in front of it: brightness as opacity, so the
      // unlit part shows the sky's own glow and a bright limb covers it
      var q = 4 * (j * size + i);
      px[q] = 255 * tint[0]; px[q + 1] = 255 * tint[1]; px[q + 2] = 255 * tint[2];
      px[q + 3] = 255 * acc / (ss * ss);
    }
    mctx.putImageData(img, 0, 0);
    octx.drawImage(moonCanvas, x0, y0);
  }

  // ---------------------------------------------------------- overlay
  function project(cam, d) {
    var z = d[0] * cam.fwd[0] + d[1] * cam.fwd[1] + d[2] * cam.fwd[2];
    if (z <= 0.02) return null;
    var x = (d[0] * cam.right[0] + d[1] * cam.right[1] + d[2] * cam.right[2]) / (z * cam.tanH);
    var y = (d[0] * cam.up[0] + d[1] * cam.up[1] + d[2] * cam.up[2]) / (z * cam.tanV);
    return [(x + 1) / 2 * W, (1 - y) / 2 * H];
  }
  function drawOverlay(cam) {
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, W, H);
    drawMoon(cam);
    // Glints: the GL points keep their physical peak brightness, which a
    // screen cannot show for a flash of magnitude -5 to -12. A glow, sized by
    // magnitude, marks them. Drawn, not measured.
    // glints are the Starmind arrays': none with today's Starlink
    var gd = R && S.show.sm && R.e.glint && R.e.glint.draw;
    if (gd && gd.n) {
      octx.globalCompositeOperation = "lighter";
      var gv = R.e.vel && R.e.vel.glint, lag = evalLag();
      for (var gi = 0; gi < gd.n; gi += 4) {
        var dv = [gd.a[gi], gd.a[gi + 1], gd.a[gi + 2]], V = gd.a[gi + 3];
        if (gv && lag) {
          var rg = gv.a[gi + 3];
          dv = [dv[0] * rg + gv.a[gi] * lag, dv[1] * rg + gv.a[gi + 1] * lag, dv[2] * rg + gv.a[gi + 2] * lag];
          var nd = Math.hypot(dv[0], dv[1], dv[2]); dv = [dv[0] / nd, dv[1] / nd, dv[2] / nd];
        }
        var altg = Math.asin(clamp(dv[2], -1, 1)) / DEG, azg = Math.atan2(dv[0], dv[1]);
        if (altg < ridgeDeg(azg)) continue;
        var pp = project(cam, dv);
        if (!pp) continue;
        var rad = clamp(2.5 * Math.pow(10, -0.1 * (V - 2)), 2.5, 20) * dpr;
        var a0 = clamp(0.3 + 0.05 * (2 - V), 0.3, 0.85);
        var grd = octx.createRadialGradient(pp[0], pp[1], 0, pp[0], pp[1], rad);
        grd.addColorStop(0, "rgba(255,255,250," + a0 + ")");
        grd.addColorStop(0.1, "rgba(255,250,235," + (0.6 * a0) + ")");
        grd.addColorStop(0.3, "rgba(255,240,220," + (0.1 * a0) + ")");
        grd.addColorStop(1, "rgba(255,240,220,0)");
        octx.fillStyle = grd;
        octx.beginPath(); octx.arc(pp[0], pp[1], rad, 0, 2 * Math.PI); octx.fill();
      }
      octx.globalCompositeOperation = "source-over";
    }
    var fs = Math.round(12.5 * dpr);
    octx.font = fs + "px system-ui, -apple-system, Helvetica, Arial, sans-serif";
    octx.textAlign = "center"; octx.textBaseline = "top";
    octx.lineJoin = "round";

    if (S.grid) {
      octx.setLineDash([2 * dpr, 5 * dpr]);
      octx.strokeStyle = "rgba(170,185,210,0.28)"; octx.lineWidth = dpr;
      [15, 30, 45, 60, 75].forEach(function (alt) {
        var ca = Math.cos(alt * DEG), sa = Math.sin(alt * DEG), prev = null;
        octx.beginPath();
        for (var az = 0; az <= 360; az += 1.5) {
          var p = project(cam, [ca * Math.sin(az * DEG), ca * Math.cos(az * DEG), sa]);
          if (p && prev) octx.lineTo(p[0], p[1]); else if (p) octx.moveTo(p[0], p[1]);
          prev = p;
        }
        octx.stroke();
        var lp = project(cam, [ca * Math.sin(S.az * DEG), ca * Math.cos(S.az * DEG), sa]);
        if (lp && lp[1] > fs && lp[1] < H - 3 * fs) {
          octx.fillStyle = "rgba(190,203,224,0.75)";
          octx.fillText(alt + "°", lp[0] + 16 * dpr, lp[1] - fs - 2 * dpr);
        }
      });
      // the lines of constant compass direction, from each tick on the horizon toward the point
      // overhead. With the camera tilted up they lean inward away from the center of the view,
      // so a star is above its compass point along its line, not straight up from the tick.
      for (var gi = 0; gi < 16; gi++) {
        var ga = gi * 22.5 * DEG, sg = Math.sin(ga), cg = Math.cos(ga), prevG = null;
        octx.strokeStyle = gi % 2 === 0 ? "rgba(170,185,210,0.28)" : "rgba(170,185,210,0.15)";
        octx.beginPath();
        for (var galt = 0; galt <= 88; galt += 2) {
          var gc = Math.cos(galt * DEG), gp = project(cam, [gc * sg, gc * cg, Math.sin(galt * DEG)]);
          if (gp && prevG) octx.lineTo(gp[0], gp[1]); else if (gp) octx.moveTo(gp[0], gp[1]);
          prevG = gp;
        }
        octx.stroke();
      }
      octx.setLineDash([]);
    }

    for (var i = 0; i < 16; i++) {
      var a = i * 22.5 * DEG;
      var p = project(cam, [Math.sin(a), Math.cos(a), 0]);
      if (!p || p[0] < 4 || p[0] > W - 4) continue;
      var major = i % 2 === 0;
      var yTop = clamp(p[1] + 4 * dpr, 4 * dpr, H - fs - (major ? 20 : 14) * dpr);
      var len = (major ? 11 : 7) * dpr;
      octx.strokeStyle = major ? "rgba(214,226,244,0.9)" : "rgba(190,202,222,0.65)";
      octx.lineWidth = (major ? 2 : 1) * dpr;
      octx.beginPath(); octx.moveTo(p[0], yTop); octx.lineTo(p[0], yTop + len); octx.stroke();
      octx.lineWidth = 3 * dpr; octx.strokeStyle = "rgba(6,8,14,0.8)";
      octx.strokeText(POINTS16[i], p[0], yTop + len + 3 * dpr);
      octx.fillStyle = major ? "rgba(222,232,248,0.96)" : "rgba(198,210,230,0.8)";
      octx.fillText(POINTS16[i], p[0], yTop + len + 3 * dpr);
    }
  }

  // --------------------------------------------------- counts in view
  // Satellites in view, each weighted by what it stands for: from the list's mark on (the
  // shells near 30 degrees) by sc2, before it by sc.
  function inViewCount(g, cam, sc, sc2) {
    if (!g) return 0;
    var a = g.a, n = g.n, c = 0, c2 = 0, f = cam.fwd, r = cam.right, u = cam.up;
    var mk = g.mark >= 0 ? g.mark : n;
    if (sc === undefined) sc = sc2 = 1;
    for (var i = 0; i < n; i += 4) {
      var x = a[i], y = a[i + 1], z = a[i + 2];
      var zz = x * f[0] + y * f[1] + z * f[2];
      if (zz <= 0.02) continue;
      if (Math.abs((x * r[0] + y * r[1] + z * r[2]) / (zz * cam.tanH)) > 1) continue;
      if (Math.abs((x * u[0] + y * u[1] + z * u[2]) / (zz * cam.tanV)) > 1) continue;
      // the hills: nowhere higher than 1.59 degrees (sin 1.6 deg = 0.0279), so only points that low need them
      if (z < 0.028 && Math.asin(z) / DEG < ridgeDeg(Math.atan2(x, y))) continue;
      if (i < mk) c++; else c2++;
    }
    return c * sc + c2 * sc2;
  }

  // ----------------------------------------------------------- panels
  // set an element's text or markup only when it changes: a write, even of the same text, makes the
  // browser lay the page out again, and on a phone that cost the moving sky a frame
  function put(el, prop, v) {
    if (typeof el === "string") el = $(el);
    v = String(v);
    if (prop === "textContent") { if (el.textContent !== v) el.textContent = v; return; }
    if (el._html === v && el.innerHTML === el._out) return;  // unchanged, and nothing else wrote it since
    el.innerHTML = v; el._html = v; el._out = el.innerHTML;
  }
  function updatePanels() {
    if (!R) return;
    var cam = camera(), sc = R.e.scale, sc2 = R.e.scale2;
    var vb = inViewCount(R.e.draw.boley, cam, sc, sc2), vm = inViewCount(R.e.draw.mini, cam, sc, sc2);
    var vs = inViewCount(R.st.draw, cam);
    var vl = R.e.draw.sl ? inViewCount(R.e.draw.sl, cam, R.e.slScale, R.e.slScale) : 0;
    var vc = R.e.draw.ctc ? inViewCount(R.e.draw.ctc, cam, R.e.ctcScale, R.e.ctcScale) : 0;
    var nb = R.e.count.boley, nm = R.e.count.mini, ns = R.st.count, nl = R.e.count.sl || 0;
    // drawn anywhere in the sky: each tested against the sky where it is, not the sky overhead
    function drawnAll(g, a, b) { if (!g) return 0; var mk = g.mark >= 0 ? g.mark : g.n; return mk / 4 * a + (g.n - mk) / 4 * b; }
    var loc = { boley: drawnAll(R.e.draw.boley, sc, sc2), mini: drawnAll(R.e.draw.mini, sc, sc2),
                sl: drawnAll(R.e.draw.sl, R.e.slScale, R.e.slScale), ctc: drawnAll(R.e.draw.ctc, R.e.ctcScale, R.e.ctcScale) };
    put("nCtc", "textContent", fmt(R.e.count.ctc || 0)); put("vCtc", "textContent", fmt(vc));
    // what each row's brightness rests on, in small print under its name
    put("slTag", "textContent", S.slt ? "measured (2023, 2025)" : "measured: Gen2 Mini (2023)");
    put("ctcTag", "textContent", "measured: " + CTC_NAME[S.ctc] + " (2025)");
    put("boleyTag", "textContent", "model: Lambertian sphere (Boley 2026)");
    put("nBoley", "textContent", fmt(nb)); put("nMini", "textContent", fmt(nm)); put("nStars", "textContent", fmt(ns));
    put("nSl", "textContent", fmt(nl)); put("vSl", "textContent", fmt(vl));
    seenAsync();
    // a satellite is in sight for a minute or two, so far more are seen in a sitting than at once
    var sn = seen.n === null ? null : Math.max(seen.n, nl);
    // the sentence above the sky: today and Starmind in the same units, for the time they were counted at
    var hl = "", moTxt = "";
    if (seen.n !== null && seen.sm) {
      var hw = clockTime(seen.lst, true) || sunTime(seen.lst) + " sun time";
      // .long, and for phones .short: the time and the 1,000,000 are just above and below it there,
      // and the two Starmind numbers carry their rows' colors
      var bare = function (x) { return about(x).replace("about ", ""); };
      if (seen.n === 0 && seen.sm.mini === 0 && seen.sm.boley === 0)
        hl = "<span class='long'>In the " + P.SEEN_MIN + " minutes from " + hw + ", no Starlink or Starmind satellite is bright enough to see anywhere in the sky.</span>" +
          "<span class='short'>No Starlink or Starmind satellite shows in the next " + P.SEEN_MIN + " minutes.</span>";
      else hl = "<span class='long'>In " + P.SEEN_MIN + " minutes of watching the whole sky from " + hw + ": <b class='c-sl'>" + about(seen.n) +
        "</b> of today&rsquo;s Starlinks. With " + fmt(seen.nSm) + " Starmind satellites: <b class='c-mini'>" + about(seen.sm.mini) +
        "</b> (optimistic) to <b class='c-boley'>" +
        (seen.sm.mini >= 0.95 ? bare(seen.sm.boley) : about(seen.sm.boley)) + "</b> (no mitigation).</span>" +
        "<span class='short'>In " + P.SEEN_MIN + " minutes, whole sky: <b class='c-sl'>" + about(seen.n) + "</b> Starlinks today. With Starmind: <b class='c-mini'>" +
        bare(seen.sm.mini) + "</b> to <b class='c-boley'>" + bare(seen.sm.boley) + "</b>.</span>";
      if (R.moonOff) moTxt = " <span class='moonOff'>The Moon is up, " + Math.round(100 * R.moonOff.frac) +
        "% lit, and its light is not counted. <button class='moonAdd'>Show the Moon</button></span>";
    }
    put("headline", "innerHTML", hl + moTxt);
    $("headline").className = seen.key === seenKey() ? "" : "stale";
    // over the IAU research limit for its altitude: a night-time measure, so none while the Sun is up
    var b7 = R.e.overIau, night = R.e.sunEl < 0;
    put("bSl", "textContent", night ? fmt(b7.sl || 0) : "–");
    put("bCtc", "textContent", night ? fmt(b7.ctc || 0) : "–");
    put("bBoley", "textContent", night ? fmt(b7.boley) : "–");
    put("bMini", "textContent", night ? fmt(b7.mini) : "–");
    // phones: the column is folded under "More about these numbers"
    put("b7Phone", "innerHTML", !night ? "" : "Over the IAU limit now: <span class='c-sl'>" + fmt(b7.sl || 0) + " Starlink</span>, <span class='c-ctc'>" +
      fmt(b7.ctc || 0) + " CTC</span>, <span class='c-mini'>" + fmt(b7.mini) + " Starmind optimistic</span>, <span class='c-boley'>" +
      fmt(b7.boley) + " with no mitigation</span>.");
    ["sl", "ctc", "boley", "mini"].forEach(function (m) {
      var id = { sl: "rowSl", ctc: "rowCtc", boley: "rowBoley", mini: "rowMini" }[m];
      $(id).className = "c-" + m + (isShown(m) ? " sel" : "");
      $(id).setAttribute("aria-pressed", isShown(m));
    });
    put("vBoley", "textContent", fmt(vb)); put("vMini", "textContent", fmt(vm)); put("vStars", "textContent", fmt(vs));
    put("empTag", "textContent", "measured: " + EMP_NAME[S.emp] + ", scaled up");
    var em = P.EMPIRICAL[S.emp], out = R.e.miniOut || 0, eo = $("empOut");
    if (isShown("mini") && nm >= 0.5 && out >= 0.5) {
      put(eo, "innerHTML", fmt(out) + " of the " + fmt(nm) + " are at phase angles outside the " + EMP_SHORT[S.emp] +
        " measurements (" + em.lo + "&ndash;" + em.hi + "&deg;), where the fit is extrapolated.");
      eo.style.display = "";
    } else eo.style.display = "none";

    var keys = shown(), nSel = 0, nLoc = 0;
    keys.forEach(function (m) { nSel += R.e.count[m] || 0; nLoc += loc[m] || 0; });
    // more in this view than in the whole sky, for a row that is shown: say why
    var inV = { boley: vb, mini: vm, ctc: vc, sl: vl };
    var odd = keys.some(function (m) { return Math.round(inV[m]) > Math.round(R.e.count[m] || 0); });
    $("viewNote").style.display = odd ? "" : "none";
    var ratio = $("ratio"), txt;
    var gv = R.e.glint && S.show.sm ? R.e.glint.visible : 0;
    var flashTxt = gv >= 0.5 ? " Only flashes from the arrays (" + fmt(gv) + ", see Glints under More settings) are bright enough." : "";
    if (!keys.length) txt = "No satellites are chosen to be shown (the checkboxes in the table).";
    else if (nSel < 0.5 && nLoc >= 0.5 && gv < 0.5) txt = fmt(nLoc) + " satellite" + (Math.round(nLoc) === 1 ? " shows" : "s show") +
      " in the darker parts of the sky, though none passes the whole-sky test.";
    else if (nSel < 0.5 && ns === 0 && gv >= 0.5) txt = "The sky is still too bright for the stars and these satellites." + flashTxt;
    else if (nSel < 0.5 && ns === 0) txt = "The sky is still too bright for anything to show.";
    else if (nSel < 0.5) txt = "None of the satellites shown is visible anywhere in the sky right now." + flashTxt;
    else if (ns === 0) txt = "No star is visible yet, but " + fmt(nSel) + " satellites are.";
    else if (nSel >= ns) {
      var r1 = nSel / ns;
      txt = "Across the whole sky, satellites outnumber stars <b>" +
        (r1 >= 10 ? fmt(r1) : r1.toFixed(1)) + " to 1</b>.";
    } else {
      var r2 = ns / nSel;
      txt = "Across the whole sky, stars still outnumber satellites <b>" +
        (r2 >= 10 ? fmt(r2) : r2.toFixed(1)) + " to 1</b>.";
    }
    put(ratio, "innerHTML", txt);
    var pt = R.e.parts, sp = $("split");
    if (nSel >= 0.5 && keys.length > 1) {
      var parts = [];
      if (S.show.sm) parts.push(fmt(R.e.count[S.model]) + " Starmind" + (pt ? " (" + fmt(pt.ring[S.model]) +
        " in the sun-synchronous ring, " + fmt(pt.i30[S.model]) + " in the shells near 30&deg;)" : ""));
      if (S.show.ctc) parts.push(fmt(R.e.count.ctc || 0) + " China's CTC filings");
      if (S.show.sl) parts.push(fmt(R.e.count.sl || 0) + " today's Starlink");
      put(sp, "innerHTML", "Of these, " + parts.join(", ") + ".");
      sp.style.display = "";
    } else if (pt && nSel >= 0.5 && S.show.sm) {
      put(sp, "innerHTML", "Of these, " + fmt(pt.ring[S.model]) + " are in the sun-synchronous ring and " +
        fmt(pt.i30[S.model]) + " in the shells near 30&deg;.");
      sp.style.display = "";
    } else sp.style.display = "none";

    var el = R.sun.el, sunTxt = "Sun " + Math.abs(el).toFixed(1) + "° " +
      (el < 0 ? "below" : "above") + " the horizon. ";
    if (N.kind === "normal") {
      sunTxt += S.lon === null ? "Sunset " + sunTime(N.ref) + ", sunrise " + sunTime(N.ref + N.len / 60) + ", sun time." :
        "Sunset " + clockTime(N.ref, true) + ", sunrise " + clockTime(N.ref + N.len / 60) + " (" + sunTime(N.ref) + " and " +
        sunTime(N.ref + N.len / 60) + " sun time).";
    } else if (N.kind === "polar_night") {
      sunTxt += "The Sun does not rise at this latitude on this date. Time runs from local solar noon.";
    } else {
      sunTxt += "The Sun does not set at this latitude on this date, so the sky never gets dark.";
    }
    put("sunInfo", "textContent", sunTxt);

    // what is on the sky, on the sky itself, so a screen recording or screenshot says what it shows
    var inView = { boley: vb, mini: vm, ctc: vc, sl: vl }, nv = 0, what = [];
    keys.forEach(function (m) { nv += inView[m]; });
    // in color mode the names carry their colors: the caption is the key
    function key(m, txt) { return S.color ? "<span class='c-" + m + "'>" + txt + "</span>" : txt; }
    if (S.show.sm) what.push(key(S.model, "Starmind, " + (S.model === "boley" ? "no mitigation" :
      "optimistic mitigation as " + EMP_NAME[S.emp])));
    if (S.show.ctc) what.push(key("ctc", "China's CTC filings as " + CTC_NAME[S.ctc]));
    if (S.show.sl) what.push(key("sl", "today's Starlink"));
    var col = keys.length === 1 ? "var(--" + keys[0] + ")" : "var(--text, #e8eef8)";
    put("chipView", "innerHTML", "<span style='color:" + col + "'>" + fmt(nv) + " satellites</span> &middot; " +
      fmt(vs) + " stars<br><span style='color:var(--dim)'>in this view &middot; " +
      (what.length ? what.join("<br>+ ") : "no satellites shown") + "</span>");
    // the phone's one caption: the same facts, shorter
    var shortWhat = [];
    if (S.show.sm) shortWhat.push(key(S.model, "Starmind " + (S.model === "boley" ? "no mitigation" : "optimistic (" + EMP_SHORT[S.emp] + ")")));
    if (S.show.ctc) shortWhat.push(key("ctc", "CTC (" + CTC_NAME[S.ctc] + ")"));
    if (S.show.sl) shortWhat.push(key("sl", "Starlink"));
    PHONE.view = "<span style='color:" + col + "'>" + fmt(nv) + " satellites</span> &middot; " + fmt(vs) +
      " stars in view<br><span style='color:var(--dim)'>" + (shortWhat.length ? shortWhat.join(" + ") : "no satellites shown") + "</span>";
    phoneChip();
    $("show_sl").checked = S.show.sl; $("show_ctc").checked = S.show.ctc;
    $("show_boley").checked = S.show.sm && S.model === "boley"; $("show_mini").checked = S.show.sm && S.model === "mini";

    var msg = $("msg"), show = "";
    if (N.kind === "midnight_sun") show = "The Sun does not set here on this date. The sky never gets dark enough to see these.";
    else if (gv >= 0.5) show = "";   // flashes showing: the glint panel says how many
    else if (nLoc >= 0.5) show = "";   // some are drawn, in the darker parts of the sky
    else if (el > -3 && nSel < 0.5) show = "The sky is still too bright. Move later into the night.";
    else if (nSel < 0.5 && curve.done) {
      var anyTonight = Object.keys(curve.data).some(function (t) {
        return keys.some(function (m) { return curve.data[t][ck(m)] >= 0.5; }); });
      var name = "the satellites shown";
      if (!anyTonight && S.bortle >= 4)
        show = "Under this much light pollution nothing from " + name + " is visible at any time tonight.";
      else if (!anyTonight)
        show = "Nothing from " + name + " is visible at any time tonight at this latitude and date. " +
          "Try another date: the season matters a great deal.";
      else if (S.show.sl && sn >= 0.95) show = "None of the satellites shown is visible at this moment, but about " + fmt(sn) +
        " Starlink" + (sn >= 1.5 ? "s" : "") + " will be at some point in the next " + P.SEEN_MIN + " minutes.";
      else show = "Nothing from " + name + " is visible at this moment. The curve below shows when it is.";
    }
    put(msg, "textContent", show); msg.style.display = show ? "block" : "none";

    var gi = $("glintInfo"), g = S.show.sm ? R.e.glint : null;
    $("glintRow2").style.display = S.glint >= 0 ? "" : "none";
    $("glintRow3").style.display = S.glint >= 0 ? "" : "none";
    $("btnAntiSky").style.display = S.glint >= 0 ? "" : "none";
    if (!g) put(gi, "textContent", !S.show.sm && S.glint >= 0 ?
      "Glints are drawn for the Starmind arrays only, and Starmind is not shown." : "");
    else if (g.visible < 0.5) put(gi, "innerHTML", "No satellite is flashing visibly at this moment.");
    else put(gi, "innerHTML", "Flashing at this moment, whole sky: <b>" + fmt(g.visible) + "</b> visible, " +
      fmt(g.brighter0) + " brighter than magnitude 0, " + fmt(g.brighter4) +
      " brighter than Venus (&minus;4). Brightest " + (g.brightest < 0 ? "&minus;" : "") +
      Math.abs(g.brightest).toFixed(1) + ".");

    var aimable = R.e.hist[primary()] && P.ringAzimuth(R.e.hist[primary()], S.fov) !== null;
    $("btnAim").disabled = !aimable;
  }

  function updateTimeReadout() {
    pointDay();
    var lst = lstNow(), t = S.t, ck = clockTime(lst), txt = ck ? ck + " (" + sunTime(lst) + " sun time)" : sunTime(lst) + " sun time";
    if (document.activeElement !== $("clockIn")) $("clockIn").value = clockHHMM(lst);
    if (N.kind === "normal") {
      if (t < 0) txt += " &middot; " + Math.round(-t) + " min before sunset";
      else if (t <= N.len / 2) txt += " &middot; " + Math.round(t) + " min after sunset";
      else if (t <= N.len) txt += " &middot; " + Math.round(N.len - t) + " min before sunrise";
      else txt += " &middot; " + Math.round(t - N.len) + " min after sunrise";
    }
    var el = R ? R.sun.el : P.sunAltAz(S.lat, lst, N.dec).el;
    put("timeReadout", "innerHTML", txt + " &middot; Sun " + (el < 0 ? "&minus;" : "") + Math.abs(el).toFixed(1) + "&deg;");
    var d = new Date(S.date + "T12:00:00");
    var ds = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    put("chipWhen", "innerHTML", ds + " &middot; " + Math.abs(S.lat).toFixed(1) + "&deg; " + (S.lat >= 0 ? "N" : "S") +
      " &middot; Sun " + Math.abs(el).toFixed(1) + "&deg; " + (el < 0 ? "below" : "above") + " horizon" +
      "<br>" + txt + (S.moon && R && R.moon ? "<br>" + moonText(R.moon, true) : moonOffTxt(false)) +
      (playing ? "<br><span class='speed'>" + speedText() + "</span>" : ""));
    put("moonInfo", "textContent", S.moon && R && R.moon ? moonText(R.moon, false) : "");
    PHONE.when = d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " &middot; " + (ck || sunTime(lst)) +
      " &middot; " + Math.abs(S.lat).toFixed(1) + "&deg; " + (S.lat >= 0 ? "N" : "S") +
      (S.moon && R && R.moon ? "<br>" + moonText(R.moon, true) : moonOffTxt(true)) +
      (playing ? "<br><span class='speed'>" + speedText() + "</span>" : "");
    phoneChip();
  }
  // Phones: one short caption on the sky instead of the two chips (the rest is right under the sky)
  var PHONE = { when: "", view: "" };
  function phoneChip() { $("chipPhone").innerHTML = PHONE.when + (PHONE.view ? "<br>" + PHONE.view : ""); }
  // with the Moon off while its light would matter: on the sky, so a screenshot or recording says so
  function moonOffTxt(phone) {
    if (!R || !R.moonOff) return "";
    return "<br><span class='moonOff'>" + (phone ? "Moon " + Math.round(100 * R.moonOff.frac) + "% lit" : moonText(R.moonOff, true)) +
      ", not included &middot; <button class='moonAdd'>show it</button></span>";
  }
  // "Moon 92% lit, waxing, 42° up in the E" or "Moon below the horizon (92% lit)"
  function moonText(mo, short) {
    var lit = Math.round(100 * mo.frac) + "% lit";
    if (mo.alt <= 0) return "Moon below the horizon (" + lit + ")";
    return "Moon " + lit + (short ? "" : ", " + (mo.waxing ? "waxing" : "waning")) + ", " +
      Math.round(mo.alt) + "° up in the " + pointName(mo.az / DEG);
  }

  // Shown on the sky while playing, so a screen recording carries its own speed
  function speedText() {
    var m = MOTION[S.motion];
    if (m.kind === "night") return "&#9654; Time-lapse, 1,440&times; (1 s = 24 min)";
    if (m.speed === 1) return "&#9654; Real time";
    return "&#9654; Satellites " + m.speed + "&times; real time (1 s = " + (m.speed === 60 ? "1 min" : m.speed + " s") + ")";
  }

  // ------------------------------------------------------------ curve
  var curve = { key: "", data: {}, job: 0, done: false };
  function curveKey() { return [S.lat, S.date, S.bortle, S.n, S.spread, S.emp, S.ctc, S.moon, S.slt, S.moon && S.lon].join("|"); }
  function startCurve() {
    var key = curveKey();
    if (key === curve.key) return;
    curve = { key: key, data: {}, job: curve.job + 1, done: false };
    var job = curve.job, step = N.kind === "normal" ? 5 : 10;
    var order = [], seen = {};
    [40, 20, 10, 5].forEach(function (s) {
      if (s < step) return;
      for (var t = Math.ceil(N.lo / s) * s; t <= N.hi; t += s) if (!seen[t]) { seen[t] = 1; order.push(t); }
    });
    var art = P.BORTLE[S.bortle], lat = S.lat, ref = N.ref, dec = N.dec, ra = N.ra, emp = S.emp, ctcB = S.ctc, slt = S.slt, i = 0, lastDraw = 0;
    var mopt = moonOpt();
    var q0 = { spread: S.spread, full: full(), n: S.n }, B = WK ? 6 : 1;
    function work() {
      if (job !== curve.job) return;
      var batch = order.slice(i, i + B);
      call({ kind: "night", spread: q0.spread, full: q0.full, n: q0.n,
             pts: batch.map(function (t) { return { lat: lat, lst: ref + t / 60, dec: dec, ra: ra, art: art, emp: emp, ctc: ctcB, slt: slt, moon: mopt }; }) })
        .then(function (res) {
          if (job !== curve.job) return;
          batch.forEach(function (t, k) { curve.data[t] = res[k]; });
          i += batch.length;
          curve.done = i >= order.length;
          $("curveStatus").textContent = curve.done ? "" : "computing… " + Math.round(100 * i / order.length) + "%";
          if (curve.done || performance.now() - lastDraw > 250) { drawCurve(); lastDraw = performance.now(); }
          if (curve.done) { updatePanels(); startYear(); }
          else work();
        }, function (err) { console.error(err); });
    }
    work();
  }

  function curvePeaks() {
    var ts = Object.keys(curve.data).map(Number).sort(function (a, b) { return a - b; });
    var k = ck(primary()), eve = null, morn = null;
    var half = N.kind === "normal" ? N.len / 2 : null;
    ts.forEach(function (t) {
      var v = curve.data[t][k];
      if (v <= 0) return;
      if (half === null || t <= half) { if (!eve || v > eve.v) eve = { t: t, v: v }; }
      else { if (!morn || v > morn.v) morn = { t: t, v: v }; }
    });
    // the low: the least between the two peaks (the whole curve where there is one peak); where
    // that is a stretch with none visible, its middle
    var lo = eve ? eve.t : N.lo, hi = morn ? morn.t : N.hi, low = null;
    if (eve && morn) {
      var vmin = Infinity;
      ts.forEach(function (t) { if (t >= lo && t <= hi) vmin = Math.min(vmin, curve.data[t][k]); });
      var at = ts.filter(function (t) { return t >= lo && t <= hi && curve.data[t][k] <= vmin; });
      if (at.length) low = { t: at[Math.floor(at.length / 2)], v: vmin };
    } else if (eve) {
      var vm = Infinity, best = [];
      ts.forEach(function (t) { var v = curve.data[t][k]; if (v < vm) { vm = v; best = [t]; } else if (v === vm) best.push(t); });
      if (best.length) low = { t: best[Math.floor(best.length / 2)], v: vm };
    }
    return { eve: eve, morn: morn, low: low };
  }

  // Moonrise and moonset over the night shown (minutes after sunset), by bisection on the Moon's
  // altitude at 5-minute steps. { up: [[t0, t1], ...], marks: [[t, "moonrise" | "moonset"], ...] }
  var moonEv = { key: null };
  function moonEvents() {
    var mopt = moonOpt(), key = [S.lat, S.date, N.lo, N.hi].join("|");
    if (moonEv.key === key) return moonEv;
    function alt(t) { return P.moonState(S.lat, N.ref + t / 60, N.dec, mopt).alt; }
    var up = [], marks = [], step = 5, t0 = N.lo, a0 = alt(t0), start = a0 > 0 ? N.lo : null;
    for (var t1 = N.lo + step; t0 < N.hi; t1 = Math.min(t1 + step, N.hi)) {
      var a1 = alt(t1);
      if ((a0 > 0) !== (a1 > 0)) {
        var lo = t0, hi = t1, alo = a0;
        for (var k = 0; k < 14; k++) { var mid = (lo + hi) / 2, am = alt(mid); if ((am > 0) === (alo > 0)) { lo = mid; alo = am; } else hi = mid; }
        var tc = (lo + hi) / 2;
        if (a1 > 0) { marks.push([tc, "moonrise"]); start = tc; }
        else { marks.push([tc, "moonset"]); up.push([start, tc]); start = null; }
      }
      t0 = t1; a0 = a1;
      if (t1 >= N.hi) break;
    }
    if (start !== null) up.push([start, N.hi]);
    moonEv = { key: key, up: up, marks: marks };
    return moonEv;
  }

  function drawCurve() {
    var svg = $("curve"), w = svg.clientWidth || 600, h = svg.clientHeight || 130;
    var padL = 54, padR = 20, padT = 14, padB = 22;
    var ts = Object.keys(curve.data).map(Number).sort(function (a, b) { return a - b; });
    function X(t) { return padL + (t - N.lo) / (N.hi - N.lo) * (w - padL - padR); }
    var vmax = 1;
    ts.forEach(function (t) { var d = curve.data[t]; vmax = Math.max(vmax, d.b, d.m, d.s, d.l || 0, d.c || 0, d.m23 || 0, d.v3 || 0); });
    var top = Math.max(4, Math.ceil(Math.log10(vmax * 1.05)));
    function Y(v) { return padT + (1 - Math.log10(Math.max(v, 1)) / top) * (h - padT - padB); }
    var out = [], yt = [];
    for (var e = 1; e <= top; e++) yt.push(Math.pow(10, e));
    yt.forEach(function (v) {
      var y = Y(v);
      out.push("<line x1='" + padL + "' x2='" + (w - padR) + "' y1='" + y + "' y2='" + y +
        "' stroke='#121822' stroke-width='1'/>");
      out.push("<text x='" + (padL - 6) + "' y='" + (y + 4) + "' fill='#8b97a8' font-size='10.5' text-anchor='end'>" +
        fmt(v) + "</text>");
    });
    // time axis: sunset, whole hours (clock hours with a longitude, else sun time), sunrise
    var ticks = [], dk = S.lon === null ? 0 : clockShift(N.ref + N.len / 120);
    if (N.kind === "normal") { ticks.push([0, "sunset"]); ticks.push([N.len, "sunrise"]); }
    for (var hr = Math.ceil(N.ref + dk + N.lo / 60); hr <= N.ref + dk + N.hi / 60; hr++) {
      var t = (hr - dk - N.ref) * 60;
      if (N.kind === "normal" && (Math.abs(t) < 40 || Math.abs(t - N.len) < 40)) continue;
      if (mod(hr, 3) === 0) ticks.push([t, sunTime(hr).replace(":00", "")]);
    }
    var placed = [];
    ticks = ticks.filter(function (tk) {
      var x = X(tk[0]);
      if (placed.some(function (p) { return Math.abs(p - x) < 46; })) return false;
      placed.push(x); return true;
    });
    ticks.forEach(function (tk) {
      var x = X(tk[0]);
      out.push("<line x1='" + x + "' x2='" + x + "' y1='" + (h - padB) + "' y2='" + (h - padB + 4) + "' stroke='#5c6778'/>");
      out.push("<text x='" + x + "' y='" + (h - 6) + "' fill='#8b97a8' font-size='10.5' text-anchor='middle'>" + tk[1] + "</text>");
    });
    function path(key, color, dash, width) {
      var d = "", pen = false;
      ts.forEach(function (t) {
        var v = curve.data[t][key];
        if (v >= 1) { d += (pen ? "L" : "M") + X(t).toFixed(1) + " " + Y(v).toFixed(1); pen = true; }
        else pen = false;
      });
      if (d) out.push("<path d='" + d + "' fill='none' stroke='" + color + "' stroke-width='" + width +
        "'" + (dash ? " stroke-dasharray='" + (dash === true ? "3 3" : dash) + "'" : "") + "/>");
    }
    // the other measured model, thin and dotted beside the one chosen: the spread between them
    var oe = S.emp === "v3" ? "m23" : "v3";
    path("s", "#cfd8e8", true, 1.2);
    path(oe, "#7ab8ff", "1 3", 1.1);
    path("l", CCOL.l, false, isShown("sl") ? 2.2 : 1.3);
    path("c", CCOL.c, false, isShown("ctc") ? 2.2 : 1.3);
    path("m", "#7ab8ff", false, isShown("mini") ? 2.2 : 1.3);
    path("b", "#ff9a3c", false, isShown("boley") ? 2.2 : 1.3);
    // labels on the data, not in a legend. Each satellite curve is named where its evening
    // stretch ends, in the empty middle of the night; the stars at the middle, above their line.
    var placed = [];
    function label(key, text, color) {
      var pt = null, half = (N.lo + N.hi) / 2, started = false;
      for (var i = 0; i < ts.length; i++) {
        var v = curve.data[ts[i]][key];
        if (key === "s") { if (v >= 1 && (!pt || Math.abs(ts[i] - half) < Math.abs(pt[0] - half))) pt = [ts[i], v]; continue; }
        if (v >= 1) { pt = [ts[i], v]; started = true; }
        else if (started) break;
      }
      if (!pt) return;
      var x = X(pt[0]), y = Y(pt[1]), anchor = "start", wtxt = 6.2 * text.length;
      if (key === "s") { anchor = "middle"; y -= 6; }
      else { x += 6; y += 4; if (x + wtxt > w - padR) { x -= 12; anchor = "end"; } }
      var x0 = anchor === "start" ? x : anchor === "end" ? x - wtxt : x - wtxt / 2, x1 = x0 + wtxt;
      for (var tries = 0; tries < 6 && placed.some(function (b) {
        return x0 < b[1] && x1 > b[0] && y - 10 < b[3] && y + 2 > b[2]; }); tries++) y -= 13;
      placed.push([x0, x1, y - 10, y + 2]);
      var m = key === "b" ? "boley" : key === "m" ? "mini" : key === "l" ? "sl" : key === "c" ? "ctc" : "";
      out.push("<text x='" + x.toFixed(1) + "' y='" + y.toFixed(1) + "' fill='" + color + "' font-size='11' text-anchor='" +
        anchor + "' style='paint-order:stroke" + (m ? ";cursor:pointer" : "") + "' stroke='#05070c' stroke-width='3'" +
        (m ? " data-model='" + m + "'" + (isShown(m) ? " font-weight='600'" : "") : "") + ">" +
        (m ? "<title>Show this case</title>" : "") + text + "</text>");
    }
    label("b", "no mitigation", "#ff9a3c");
    label("m", "optimistic mitigation (" + EMP_SHORT[S.emp] + ")", "#7ab8ff");
    label(oe, "optimistic (" + EMP_SHORT[S.emp === "v3" ? "mini23" : "v3"] + ")", "#7ab8ff");
    label("l", "today's Starlink", CCOL.l);
    label("c", "China's CTC filings (" + CTC_NAME[S.ctc] + ")", CCOL.c);
    label("s", "stars", "#cfd8e8");
    // with the Moon on: when it is up, a faint band edged by moonrise and moonset, since the counts
    // drop while it is up (above the geometric horizon, as the counts take it)
    if (S.moon) {
      var ev = moonEvents(), yb = h - padB;
      ev.up.forEach(function (iv) {
        var x0 = X(Math.max(iv[0], N.lo)), x1 = X(Math.min(iv[1], N.hi));
        out.push("<rect x='" + x0.toFixed(1) + "' y='" + padT + "' width='" + Math.max(x1 - x0, 0).toFixed(1) +
          "' height='" + (yb - padT) + "' fill='#e9dfb8' fill-opacity='0.06'/>");
      });
      ev.marks.forEach(function (mk) {
        var x = X(mk[0]);
        out.push("<line x1='" + x.toFixed(1) + "' x2='" + x.toFixed(1) + "' y1='" + padT + "' y2='" + yb +
          "' stroke='#e9dfb8' stroke-width='1' stroke-dasharray='2 3'/>");
        var right = x < w - padR - 70;
        out.push("<text x='" + (x + (right ? 4 : -4)).toFixed(1) + "' y='" + (padT + 9) + "' fill='#e9dfb8' font-size='10.5' text-anchor='" +
          (right ? "start" : "end") + "' style='paint-order:stroke' stroke='#05070c' stroke-width='3'>" + mk[1] + "</text>");
      });
    }
    var xc = X(S.t);
    out.push("<line x1='" + xc + "' x2='" + xc + "' y1='" + padT + "' y2='" + (h - padB) + "' stroke='#e8eef8' stroke-width='1'/>");
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.innerHTML = out.join("");
    var pk = curvePeaks();
    $("btnPeakEve").disabled = !pk.eve; $("btnPeakMorn").disabled = !pk.morn; $("btnLow").disabled = !pk.low;
    $("btnLow").textContent = N.kind === "normal" ? "Overnight low" : "Low";
    $("btnPeakEve").textContent = N.kind === "normal" ? "Evening peak" : "Peak";
    $("btnPeakMorn").style.display = N.kind === "normal" ? "" : "none";
  }

  // ------------------------------------------------- through the year
  // The evening peak on twelve dates, as seasonal.py computes it: whole sky, minutes 0 to 240
  // after sunset in steps of 10, each model at its own peak, the stars at the mitigated peak.
  // It depends on latitude, light pollution and the constellation, not on the date.
  var YEAR_DATES = [[1, 20], [2, 19], [3, 20], [4, 20], [5, 21], [6, 21], [7, 22], [8, 22], [9, 22],
                    [10, 23], [11, 22], [12, 21]];
  var MONTH_INITIAL = "JFMAMJJASOND";
  var year = { key: null, data: [], job: 0, done: false };
  function dayOfYear(md) { return (Date.UTC(2026, md[0] - 1, md[1]) - Date.UTC(2026, 0, 1)) / 864e5; }
  function yearKey() { return [S.lat, S.bortle, S.n, S.spread, S.emp, S.ctc, S.slt].join("|"); }
  function startYear() {
    var key = yearKey();
    if (key === year.key) { drawYear(); return; }
    year = { key: key, data: [], job: year.job + 1, done: false };
    var job = year.job, art = P.BORTLE[S.bortle], lat = S.lat, y0 = Number(S.date.slice(0, 4)), mi = 0;
    var q0 = { spread: S.spread, full: full(), n: S.n }, lastDraw = 0;
    function work() {
      if (job !== year.job) return;
      var md = YEAR_DATES[mi];
      call({ kind: "month", spread: q0.spread, full: q0.full, n: q0.n, lat: lat, year: y0, month: md[0], day: md[1],
             art: art, emp: S.emp, ctc: S.ctc, slt: S.slt }).then(function (res) {
        if (job !== year.job) return;
        year.data[mi] = res; mi++;
        year.done = mi >= 12;
        $("yearStatus").textContent = year.done ? "" : "computing… " + Math.round(100 * mi / 12) + "%";
        if (year.done || performance.now() - lastDraw > 400) { drawYear(); lastDraw = performance.now(); }
        if (!year.done) work();
      }, function (err) { console.error(err); });
    }
    work();
  }
  // Peaks and lows of the shown model through the year, as buttons. The year is symmetric about the
  // solstices, so there are usually two of each; months are a circle (December runs into January),
  // and a run of equal values counts once (its middle month). Polar-night months count at their
  // busiest hour of the day.
  function yearExtremes() {
    var k = ck(primary()), d = year.data, none = { peaks: [], lows: [] };
    if (!year.done) return none;
    var circle = true;
    var arcs = [];
    arcs.push([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    var peaks = [], lows = [];
    arcs.forEach(function (arc) {
      // runs of equal values (within 1%, or both zero) count as one month: the middle one
      var runs = [];
      arc.forEach(function (m) {
        var v = d[m][k], r = runs[runs.length - 1];
        if (r && (v === r.v || (r.v > 0 && Math.abs(v - r.v) <= 0.01 * r.v))) r.m.push(m); else runs.push({ v: v, m: [m] });
      });
      if (circle && runs.length > 1) {
        var f = runs[0], l = runs[runs.length - 1];
        if (f.v === l.v || (l.v > 0 && Math.abs(f.v - l.v) <= 0.01 * l.v)) { runs.shift(); l.m = l.m.concat(f.m); }
      }
      var n = runs.length;
      if (n < 2) return;
      runs.forEach(function (r, j) {
        var a = circle ? runs[(j - 1 + n) % n].v : (j > 0 ? runs[j - 1].v : null),
            b = circle ? runs[(j + 1) % n].v : (j < n - 1 ? runs[j + 1].v : null),
            mid = r.m[Math.floor((r.m.length - 1) / 2)], edge = a === null || b === null;
        if ((a === null || r.v > a) && (b === null || r.v > b)) peaks.push({ i: mid, v: r.v });
        if (!edge && r.v < a && r.v < b) lows.push({ i: mid, v: r.v, from: r.m[0], to: r.m[r.m.length - 1] });
      });
    });
    peaks.sort(function (p, q) { return q.v - p.v; }); lows.sort(function (p, q) { return p.v - q.v; });
    function byMonth(p, q) { return p.i - q.i; }
    return { peaks: peaks.slice(0, 2).sort(byMonth), lows: lows.slice(0, 2).sort(byMonth) };
  }
  var MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function goMonth(i) {
    var md = YEAR_DATES[i], v = year.data[i], mine = ck(primary()), other = mine === "b" ? "m" : "b";
    // the strip is read at each month's evening peak; where this model shows none, at the other's
    var tt = !v ? null : v[mine] > 0 ? v[mine + "T"] : v[other] > 0 ? v[other + "T"] : null;
    S.date = S.date.slice(0, 4) + "-" + (md[0] < 10 ? "0" : "") + md[0] + "-" + md[1];
    $("date").value = S.date;
    nightChanged(tt !== null && tt !== undefined ? tt : undefined);
  }
  function drawYearJumps() {
    var box = $("yearJump"), ex = yearExtremes(), html = [];
    function btn(p, kind) {
      var name = MONTH_SHORT[p.i];
      if (kind === "low" && p.v === 0 && p.to !== p.from) name = MONTH_SHORT[p.from] + "&ndash;" + MONTH_SHORT[p.to] + " (none)";
      return "<button data-ym='" + p.i + "' data-yk='" + kind + "'>" + name + "</button>";
    }
    if (ex.peaks.length) html.push((ex.peaks.length > 1 ? "peaks " : "peak ") + ex.peaks.map(function (p) { return btn(p, "peak"); }).join(""));
    if (ex.lows.length) html.push((ex.lows.length > 1 ? "lows " : "low ") + ex.lows.map(function (p) { return btn(p, "low"); }).join(""));
    box.innerHTML = html.join(" &middot; ");
  }
  function yearGeom(w) { var padL = 54, padR = 150; return { padL: padL, padR: padR, span: w - padL - padR }; }
  function drawYear() {
    var svg = $("year");
    if (!svg) return;
    var w = svg.clientWidth || 600, h = svg.clientHeight || 140, g = yearGeom(w);
    var d = year.data, padT = 10, padB = 20, rug = { m: 8, b: 14, s: 20, l: 26 };   // rug rows below the axis
    var yBot = h - padB - 26;
    function X(doy) { return g.padL + doy / 365 * g.span; }
    function shown(i) { return !!d[i]; }
    // the scale runs from the power of ten below the smallest count to the one above the largest:
    // a zero has no place on a log scale and is marked under the axis instead
    var vmax = 1, vmin = Infinity;
    d.forEach(function (v) {
      if (!v) return;
      [v.b, v.m, v.s, v.l, v.c, v.m23, v.v3].forEach(function (x) { if (x >= 1) { vmax = Math.max(vmax, x); vmin = Math.min(vmin, x); } });
    });
    var top = Math.max(2, Math.ceil(Math.log10(vmax * 1.05)));
    var lo = isFinite(vmin) ? Math.floor(Math.log10(vmin)) : top - 2;
    if (top - lo < 2) lo = top - 2;
    function Y(v) { return padT + (top - Math.log10(v)) / (top - lo) * (yBot - padT); }
    var out = [];
    for (var e = lo; e <= top; e++) {
      var yy = Y(Math.pow(10, e));
      out.push("<line x1='" + g.padL + "' x2='" + (w - g.padR) + "' y1='" + yy + "' y2='" + yy + "' stroke='#121822'/>");
      out.push("<text x='" + (g.padL - 6) + "' y='" + (yy + 4) + "' fill='#8b97a8' font-size='10.5' text-anchor='end'>" +
        fmt(Math.pow(10, e)) + "</text>");
    }
    // polar-night months, counted at the busiest hour of the day: a quiet band behind them
    var anyPolar = false;
    YEAR_DATES.forEach(function (md, i) {
      if (!d[i] || d[i].kind !== "polar_night") return;
      anyPolar = true;
      var x = X(dayOfYear(md)), x0 = Math.max(g.padL, x - g.span / 24), x1 = Math.min(w - g.padR, x + g.span / 24);
      out.push("<rect x='" + x0.toFixed(1) + "' y='" + padT + "' width='" + (x1 - x0).toFixed(1) + "' height='" +
        (yBot - padT + 22) + "' fill='#101726'/>");
    });
    $("yearNote").textContent = anyPolar ? "Shaded: polar night, at the busiest hour of the day." : "";
    // the date shown
    var ymd = S.date.split("-").map(Number), xd = X(dayOfYear([ymd[1], ymd[2]]));
    out.push("<line x1='" + xd + "' x2='" + xd + "' y1='" + padT + "' y2='" + (yBot + 22) + "' stroke='#e8eef8'/>");
    YEAR_DATES.forEach(function (md, i) {
      out.push("<text x='" + X(dayOfYear(md)) + "' y='" + (h - 5) + "' fill='#8b97a8' font-size='10.5' text-anchor='middle'>" +
        MONTH_INITIAL[i] + "</text>");
    });
    var half = g.span / 24, zeroText = [];
    function line(key, color, dash, width) {
      var dd = "", pen = false;
      YEAR_DATES.forEach(function (md, i) {
        if (!shown(i) || d[i][key] < 1) { pen = false; return; }
        dd += (pen ? "L" : "M") + X(dayOfYear(md)).toFixed(1) + " " + Y(d[i][key]).toFixed(1); pen = true;
      });
      if (dd) out.push("<path d='" + dd + "' fill='none' stroke='" + color + "' stroke-width='" + width + "'" +
        (dash ? " stroke-dasharray='" + (dash === true ? "3 3" : dash) + "'" : "") + "/>");
      if (rug[key] === undefined) return;      // the other measured model: its line alone
      // a month with some whose neighbors have none would draw no line at all: a dot instead
      YEAR_DATES.forEach(function (md, i) {
        function has(j) { return j >= 0 && j < 12 && shown(j) && d[j][key] >= 1; }
        if (has(i) && !has(i - 1) && !has(i + 1))
          out.push("<circle cx='" + X(dayOfYear(md)).toFixed(1) + "' cy='" + Y(d[i][key]).toFixed(1) + "' r='" +
            (width + 1.2) + "' fill='" + color + "'/>");
      });
      // months with none: a bar in the series' color under the axis, and a dotted drop to it from
      // each neighboring month that has some
      var yr = yBot + rug[key], run = null, runs = [];
      YEAR_DATES.forEach(function (md, i) {
        var zero = shown(i) && d[i][key] < 1, x = X(dayOfYear(md));
        if (zero) { if (!run) run = [x - half, x]; run[1] = x + half; }
        if ((!zero || i === 11) && run) { runs.push(run); run = null; }
        if (!zero || !shown(i)) return;
        [i - 1, i + 1].forEach(function (j) {
          if (j < 0 || j > 11 || !shown(j) || d[j][key] < 1) return;
          var xe = Math.min(Math.max(j < i ? x - half : x + half, g.padL), w - g.padR);   // the end of the bar
          out.push("<line x1='" + X(dayOfYear(YEAR_DATES[j])).toFixed(1) + "' y1='" + Y(d[j][key]).toFixed(1) +
            "' x2='" + xe.toFixed(1) + "' y2='" + yr + "' stroke='" + color + "' stroke-width='1' stroke-dasharray='1 3'/>");
        });
      });
      runs.forEach(function (r) {
        out.push("<line x1='" + Math.max(r[0], g.padL).toFixed(1) + "' x2='" + Math.min(r[1], w - g.padR).toFixed(1) +
          "' y1='" + yr + "' y2='" + yr + "' stroke='" + color + "' stroke-width='3'/>");
      });
      if (runs.length) zeroText.push([key, color, yr]);
      if (runs.length && zeroText.length === 1)
        out.push("<text x='" + (g.padL - 6) + "' y='" + (yBot + 18) + "' fill='#8b97a8' font-size='10.5' text-anchor='end'>0</text>");
    }
    var oe = S.emp === "v3" ? "m23" : "v3";
    line("s", "#cfd8e8", true, 1.2);
    line(oe, "#7ab8ff", "1 3", 1.1);
    line("l", CCOL.l, false, isShown("sl") ? 2.2 : 1.3);
    line("c", CCOL.c, false, isShown("ctc") ? 2.2 : 1.3);
    line("m", "#7ab8ff", false, isShown("mini") ? 2.2 : 1.3);
    line("b", "#ff9a3c", false, isShown("boley") ? 2.2 : 1.3);
    // labels in the right margin: each series at its last month drawn, kept apart
    if (year.done) {
      var names = { b: "no mitigation", m: "optimistic (" + EMP_SHORT[S.emp] + ")", s: "stars",
                    l: "today's Starlink", c: "China's CTC (" + CTC_NAME[S.ctc] + ")" };
      names[oe] = "optimistic (" + EMP_SHORT[S.emp === "v3" ? "mini23" : "v3"] + ")";
      var colors = { b: "#ff9a3c", m: "#7ab8ff", s: "#cfd8e8", l: CCOL.l, c: CCOL.c }, ends = [];
      colors[oe] = "#7ab8ff";
      ["b", "m", oe, "c", "l", "s"].forEach(function (k) {
        for (var i = 11; i >= 0; i--) if (shown(i) && d[i][k] >= 1) { ends.push([k, Y(d[i][k])]); return; }
      });
      ends.sort(function (p, q) { return p[1] - q[1]; });
      for (var k = 1; k < ends.length; k++) if (ends[k][1] - ends[k - 1][1] < 12) ends[k][1] = ends[k - 1][1] + 12;
      ends.forEach(function (en) {
        out.push("<text x='" + (w - g.padR + 10) + "' y='" + (en[1] + 4) + "' fill='" + colors[en[0]] +
          "' font-size='11'>" + names[en[0]] + "</text>");
      });
      if (zeroText.length) out.push("<text x='" + (w - g.padR + 10) + "' y='" + (yBot + 17) +
        "' fill='#8b97a8' font-size='11'>none visible</text>");
    }
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.innerHTML = out.join("");
    drawYearJumps();
  }

  // -------------------------------------------------------- the loop
  var dirty = true, playing = false, lastTs = 0, needEval = true, lastCurveT = null, lastPanels = 0;
  // Pointing the phone at the sky: tgt is the view the sensors ask for, cur the one drawn, eased
  // toward it each frame to take out the sensors' jitter. off turns the sensors' arbitrary heading
  // into the compass's; user is the heading nudged by a sideways drag.
  var pointStep = function () {}, pointDay = function () {};
  var PT = { on: false, tgt: null, cur: null, off: null, abs: false, user: 0, seen: 0 };
  function refresh() {
    if (needEval) { needEval = false; evalAsync(); }
    if (dirty) { draw(); dirty = false; }
  }
  function tick(ts) {
    if (playing) {
      var dt = Math.min((ts - lastTs) / 1000, 0.25), m = MOTION[S.motion];
      if (m.kind === "sats") orbitT += dt * m.speed;
      else {
        S.t += dt * m.speed / 60;
        if (S.t > N.hi) S.t = N.lo;
        $("time").value = S.t;
      }
      needEval = true; dirty = true;
    }
    lastTs = ts;
    if (PT.on && PT.tgt) pointStep(ts);
    refresh();
    requestAnimationFrame(tick);
  }

  function physicsChanged(resetOrbit) {
    if (resetOrbit !== false) orbitT = 0;
    needEval = true; writeHash();
  }
  function nightChanged(tKeep) {
    var old = N; N = computeNight();
    if (old && old.kind !== N.kind) S.t = N.kind === "normal" ? 80 : 720;
    if (tKeep !== undefined) S.t = tKeep;
    S.t = clamp(S.t, N.lo, N.hi);
    var tr = $("time"); tr.min = N.lo; tr.max = N.hi; tr.value = S.t;
    startCurve(); drawYear();
    physicsChanged();
  }
  // The constellation size is set in two places, the header sentence and More settings; keep
  // them and the sentence in step. A link can carry a size the menus do not list: add it.
  function nSync() {
    ["nsats", "nsatsTop"].forEach(function (id) {
      var sel = $(id), v = String(S.n);
      if (!Array.prototype.some.call(sel.options, function (o) { return o.value === v; })) {
        var o = document.createElement("option"); o.value = v; o.textContent = fmt(S.n); sel.appendChild(o);
      }
      sel.value = v;
    });
    $("ringWhat").textContent = full() ? "the whole filing: the sun-synchronous ring and the shells near 30°" :
      S.n >= 500000 ? "the sun-synchronous ring alone" :
      "the sun-synchronous ring thinned from the 500,000 filed";
    $("floorNote").innerHTML = full() ?
      "This is all of them: half in the ring, half in the shells, as SpaceX filed." :
      "The other 500,000, in shells at lower inclination (about 30&deg;), are not included here, so what you see is a floor.";
  }
  function viewChanged() { dirty = true; updatePanels(); writeHash(); }

  // --------------------------------------------------------- controls
  function bindControls() {
    $("version").textContent = "Version " + VERSION;
    $("lat").value = S.lat; $("date").value = S.date; $("bortle").value = S.bortle;
    nSync(); $("spread").value = String(S.spread);
    $("fov").value = S.fov; $("fovOut").textContent = Math.round(S.fov) + "°";
    $("bortleName").textContent = "(" + BORTLE_NAMES[S.bortle] + ")";
    $("motion").value = S.motion;
    $("glint").value = String(S.glint); $("glintLobe").value = String(S.glintLobe);
    $("glintTilt").value = String(S.glintTilt);
    latHint(); lonSync(); placeSync();
    function empUpdate() {
      Array.prototype.forEach.call(document.querySelectorAll("#empSeg button"), function (b) {
        var on = b.dataset.emp === S.emp;
        b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
      });
    }
    empUpdate();
    function ctcUpdate() {
      Array.prototype.forEach.call(document.querySelectorAll("#ctcSeg button"), function (b) {
        var on = b.dataset.ctc === S.ctc;
        b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
      });
    }
    ctcUpdate();
    Array.prototype.forEach.call(document.querySelectorAll("#ctcSeg button"), function (b) {
      b.addEventListener("click", function () {
        // choosing how the CTC satellites are drawn is a choice about them: show them
        if (S.ctc === b.dataset.ctc) { setModel("ctc"); return; }
        S.ctc = b.dataset.ctc; ctcUpdate(); S.show.ctc = true;
        year = { key: null, data: [], job: year.job + 1, done: false };
        dirty = true; startCurve(); drawCurve(); drawYear(); physicsChanged(false);
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("#empSeg button"), function (b) {
      b.addEventListener("click", function () {
        // choosing which Starlink is a choice about the optimistic case: show it
        if (S.emp === b.dataset.emp) { setModel("mini"); return; }
        S.emp = b.dataset.emp; empUpdate();
        S.show.sm = true; S.model = "mini";
        // a new mitigated count: the instant, the night curve and then the year strip are recomputed
        // (the strip starts when the curve is done, as when the date or place changes)
        year = { key: null, data: [], job: year.job + 1, done: false };
        dirty = true; startCurve(); drawCurve(); drawYear(); physicsChanged(false);
      });
    });

    $("time").addEventListener("input", function () {
      S.t = Number(this.value); physicsChanged();
    });
    $("date").addEventListener("change", function () {
      if (/^\d{4}-\d{2}-\d{2}$/.test(this.value)) { S.date = this.value; nightChanged(); }
    });
    // step a month at a time, keeping the day of the month (Jan 31 -> Feb 28 -> Mar 31)
    var monthDay = null;
    function shiftMonth(k) {
      var p = S.date.split("-").map(Number), y = p[0], m = p[1] - 1 + k;
      if (monthDay === null || Math.min(monthDay, 28) > p[2] || (monthDay !== p[2] && p[2] < 28)) monthDay = p[2];
      y += Math.floor(m / 12); m = mod(m, 12);
      var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), d = Math.min(monthDay, last);
      S.date = y + "-" + (m < 9 ? "0" : "") + (m + 1) + "-" + (d < 10 ? "0" : "") + d;
      $("date").value = S.date; nightChanged();
    }
    $("datePrev").addEventListener("click", function () { shiftMonth(-1); });
    $("dateNext").addEventListener("click", function () { shiftMonth(1); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-md]"), function (b) {
      b.addEventListener("click", function () {
        var md = b.dataset.md.split("-").map(Number), y = S.date.slice(0, 4);
        S.date = y + "-" + (md[0] < 10 ? "0" : "") + md[0] + "-" + (md[1] < 10 ? "0" : "") + md[1];
        $("date").value = S.date; nightChanged();
      });
    });
    $("lat").addEventListener("change", function () {
      var v = parseFloat(this.value);
      if (!isFinite(v)) { this.value = S.lat; return; }
      S.lat = Math.round(clamp(v, -89, 89) * 10) / 10; this.value = S.lat; latHint(); placeSync(); nightChanged();
    });
    $("lon").addEventListener("change", function () {
      var v = parseFloat(this.value);
      S.lon = isFinite(v) ? Math.round(clamp(v, -180, 180) * 10) / 10 : null; S.tz = null;
      lonSync(); placeSync(); clockChanged();
    });
    // a clock time typed in: the nearest moment of this night with that time on the clock
    $("clockIn").addEventListener("change", function () {
      var m = /^(\d{1,2}):(\d{2})/.exec(this.value);
      if (!m || S.lon === null) return;
      var h = Number(m[1]) + Number(m[2]) / 60, mid = N.ref + (N.lo + N.hi) / 120, best = null;
      for (var k = -1; k <= 2; k++) {
        var lst = h + 24 * k - clockShift(mid), t = (lst - N.ref) * 60;
        if (t >= N.lo - 1 && t <= N.hi + 1 && (best === null || Math.abs(t - S.t) < Math.abs(best - S.t))) best = t;
      }
      if (best === null) { updateTimeReadout(); return; }
      S.t = clamp(Math.round(best), N.lo, N.hi); $("time").value = S.t; physicsChanged();
    });
    $("place").addEventListener("change", function () {
      if (!this.value) return;
      var v = this.value.split("|");
      S.lat = Number(v[0]); S.bortle = Number(v[1]);
      S.lon = v[2] !== undefined ? Number(v[2]) : null; S.tz = v[3] || null; lonSync();
      $("lat").value = S.lat; $("bortle").value = S.bortle;
      $("bortleName").textContent = "(" + BORTLE_NAMES[S.bortle] + ")";
      latHint(); nightChanged();
    });
    $("btnGeo").addEventListener("click", function () {
      var btn = this;
      if (!navigator.geolocation) { btn.textContent = "Not available"; return; }
      btn.textContent = "Locating…";
      navigator.geolocation.getCurrentPosition(function (pos) {
        S.lat = Math.round(pos.coords.latitude * 10) / 10; $("lat").value = S.lat; latHint();
        S.lon = Math.round(pos.coords.longitude * 10) / 10; S.tz = null; lonSync(); placeSync();
        btn.textContent = "Use my location"; nightChanged();
      }, function () { btn.textContent = "Location unavailable"; },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 3600000 });
    });
    function showChanged() { dirty = true; updatePanels(); drawCurve(); drawYear(); writeHash(); }
    // m: a Starmind brightness case (shows Starmind), or "sl" / "ctc" (shows that constellation;
    // a second click on its row or label hides it again)
    function setModel(m, toggle) {
      if (m === "sl" || m === "ctc") {
        S.show[m] = toggle ? !S.show[m] : true;
      } else if (toggle && S.show.sm && S.model === m) {
        S.show.sm = false;   // a second click on the case shown hides Starmind
      } else {
        S.model = m; S.show.sm = true;
      }
      showChanged();
    }
    // The rows of the counts table, each with its checkbox, choose what is drawn on the sky.
    [["rowBoley", "boley"], ["rowMini", "mini"], ["rowSl", "sl"], ["rowCtc", "ctc"]].forEach(function (r) {
      var row = $(r[0]);
      row.tabIndex = 0; row.setAttribute("role", "button");
      row.title = "Show or hide on the sky";
      row.addEventListener("click", function () { setModel(r[1], true); });
      row.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setModel(r[1], true); }
      });
    });
    function setMoon(on) {
      S.moon = on; $("moonOn").checked = on;
      $("btnMoon").innerHTML = "<span class='long'>" + (on ? "Hide the Moon" : "Show the Moon") +
        "</span><span class='short'>Moon: " + (on ? "on" : "off") + "</span>";
      $("btnMoon").setAttribute("aria-pressed", on ? "true" : "false");
    }
    setMoon(S.moon);
    $("moonOn").addEventListener("change", function () {
      setMoon(this.checked); startCurve(); physicsChanged(false);
    });
    $("sltOn").checked = S.slt;
    $("sltOn").addEventListener("change", function () {
      S.slt = this.checked; writeHash(); startCurve(); physicsChanged(false);
    });
    function setColor(on) {
      S.color = on;
      $("btnColor").innerHTML = "<span class='long'>" + (on ? "Natural color" : "Color by group") +
        "</span><span class='short'>Color: " + (on ? "on" : "off") + "</span>";
      $("btnColor").setAttribute("aria-pressed", on ? "true" : "false");
    }
    setColor(S.color);
    $("btnColor").addEventListener("click", function () {
      setColor(!S.color); dirty = true; if (R) updatePanels(); writeHash();
    });
    $("btnMoon").addEventListener("click", function () {
      setMoon(!S.moon); startCurve(); physicsChanged(false);
    });
    // "show it" in the notice that the Moon is left out (on the sky and above it)
    document.addEventListener("click", function (e) {
      if (!e.target.closest || !e.target.closest(".moonAdd") || S.moon) return;
      setMoon(true); startCurve(); physicsChanged(false);
    });
    $("bortle").addEventListener("input", function () {
      S.bortle = Number(this.value); $("bortleName").textContent = "(" + BORTLE_NAMES[S.bortle] + ")";
      placeSync(); startCurve(); physicsChanged();
    });
    function nChanged() { S.n = Number(this.value); nSync(); startCurve(); physicsChanged(); }
    $("nsats").addEventListener("change", nChanged);
    $("nsatsTop").addEventListener("change", nChanged);
    $("spread").addEventListener("change", function () {
      S.spread = Number(this.value); startCurve(); physicsChanged();
    });
    $("fov").addEventListener("input", function () {
      S.fov = Number(this.value); $("fovOut").textContent = Math.round(S.fov) + "°"; viewChanged();
    });
    $("grid").addEventListener("change", function () { S.grid = this.checked; dirty = true; });
    $("glint").addEventListener("change", function () { S.glint = Number(this.value); physicsChanged(false); });
    $("glintLobe").addEventListener("change", function () { S.glintLobe = Number(this.value); physicsChanged(false); });
    $("glintTilt").addEventListener("change", function () { S.glintTilt = Number(this.value); physicsChanged(false); });
    function lookAnti() {
      if (!R) return;
      S.az = mod(R.sun.az / DEG + 180, 360);
      S.el = clamp(-R.sun.el, 15, 60); viewChanged();
    }
    $("btnAnti").addEventListener("click", lookAnti);
    $("btnAntiSky").addEventListener("click", lookAnti);
    $("motion").addEventListener("change", function () { S.motion = this.value; orbitT = 0; needEval = true; });
    // Play in the panel and on the sky (so it works in fullscreen), one state
    function togglePlay() {
      playing = !playing; $("btnPlay").textContent = $("btnPlaySky").textContent = playing ? "Pause" : "Play";
      needEval = true;
    }
    $("btnPlay").addEventListener("click", togglePlay);
    $("btnPlaySky").addEventListener("click", togglePlay);
    // the notes at the foot of the page: folded on phones (index.html), opened by their button, by a
    // link to one of them, or by arriving at one (#notesIau)
    function openNotes(on) {
      $("notes").classList.toggle("open", on); $("notesBtn").setAttribute("aria-expanded", on ? "true" : "false");
    }
    $("notesBtn").addEventListener("click", function () { openNotes(!$("notes").classList.contains("open")); });
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href^='#notes']");
      if (a) openNotes(true);
    });
    if (/^#notes/.test(HASH0)) {
      openNotes(true);
      var nt = document.getElementById(HASH0.slice(1)); if (nt) nt.scrollIntoView();
    }
    // the notes under the counts table, folded away until asked for
    $("numMore").addEventListener("click", function () {
      var open = $("numNotes").hidden;
      $("numNotes").hidden = !open; this.setAttribute("aria-expanded", open ? "true" : "false");
      this.textContent = open ? "Fewer details" : "More about these numbers";
    });
    $("btnAim").addEventListener("click", function () {
      if (!R) return;
      var az = P.ringAzimuth(R.e.hist[primary()], S.fov);
      if (az !== null) { S.az = az; viewChanged(); }
    });
    // Fullscreen: the browser's where it has it; iPhones cannot put a page element in fullscreen,
    // so there the sky fills the window instead (pfull). Turning a phone sideways does the same,
    // and turning it back undoes it.
    var autoFull = false;
    function fullLabel() {
      var on = !!document.fullscreenElement || $("skywrap").classList.contains("pfull");
      $("btnFull").innerHTML = on ? "<span class='long'>Exit fullscreen</span><span class='short'>Exit</span>" : "Fullscreen";
    }
    function setPfull(on) {
      if (!on && PT.on) { pointStop(); return; }        // pointing is a fullscreen mode: leaving one ends both
      $("skywrap").classList.toggle("pfull", on); document.body.classList.toggle("pfullLock", on);
      if (on) window.scrollTo(0, 0);
      fullLabel(); resize(); requestAnimationFrame(resize);
    }
    $("btnFull").addEventListener("click", function () {
      var el = $("skywrap");
      autoFull = false;
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.classList.contains("pfull")) setPfull(false);
      else if (el.requestFullscreen) el.requestFullscreen().catch(function () { setPfull(true); });
      else setPfull(true);
    });
    document.addEventListener("fullscreenchange", fullLabel);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && $("skywrap").classList.contains("pfull")) { autoFull = false; setPfull(false); }
    });
    var PHONE_Q = window.matchMedia ? window.matchMedia("(pointer: coarse)") : null;
    function onTurn() {
      if (!PHONE_Q || !PHONE_Q.matches || Math.min(screen.width, screen.height) > 600) return;
      var landscape = window.innerWidth > window.innerHeight, on = $("skywrap").classList.contains("pfull");
      if (landscape && !on && !document.fullscreenElement) { autoFull = true; setPfull(true); }
      else if (!landscape && on && autoFull) { autoFull = false; setPfull(false); }
    }
    window.addEventListener("orientationchange", function () { setTimeout(onTurn, 250); });
    window.addEventListener("resize", onTurn);
    // Point at the sky: the view follows the phone (device orientation; nothing leaves the browser)
    if (PHONE_Q && PHONE_Q.matches) $("btnPoint").style.display = "";
    // the sky at this moment, if it is night here now: the night of today or of yesterday (after
    // midnight) whose range holds the present instant. Needs the longitude, which ties sun time to clocks.
    function goNow() {
      if (S.lon === null) return "Add your longitude (or Use my location) to see the sky as it is now.";
      var ms = Date.now(), keep = S.date, local = new Date(ms + S.lon / 15 * 3600e3);
      for (var k = 0; k <= 1; k++) {
        var d = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - k));
        S.date = d.toISOString().slice(0, 10);
        var n = computeNight();
        var lst = (ms - d.getTime()) / 3600e3 + S.lon / 15 + n.eot, t = (lst - n.ref) * 60;
        if (t >= n.lo && t <= n.hi) {
          $("date").value = S.date; nightChanged(Math.round(t));
          return "";
        }
      }
      S.date = keep;
      return "day";
    }
    // while pointing in daylight, a line on the sky says which moment it shows instead
    pointDay = function () {
      var el = $("pointDay");
      if (!PT.on || !PT.day) { el.style.display = "none"; return; }
      var lst = lstNow(), ck = clockTime(lst);
      el.textContent = "Daylight now: showing tonight at " + (ck || sunTime(lst) + " sun time");
      el.style.display = "block";
    };
    function pointUI() {
      $("btnPoint").innerHTML = PT.on ? "<span class='long'>Stop pointing</span><span class='short'>Stop</span>"
        : "<span class='long'>Point at the sky</span><span class='short'>Point</span>";
      $("btnPoint").setAttribute("aria-pressed", PT.on ? "true" : "false");
      $("skywrap").classList.toggle("pointing", PT.on);
    }
    var ptTimer = null;
    function pointMsg(text, ms) {
      var m = $("pointMsg"); m.textContent = text; m.style.display = text ? "block" : "none";
      clearTimeout(ptTimer); if (text && ms) ptTimer = setTimeout(function () { m.style.display = "none"; }, ms);
    }
    function onOrient(e) {
      if (!PT.on || e.alpha === null || e.beta === null) return;
      var abs = e.type === "deviceorientationabsolute" || e.absolute === true;
      if (PT.abs && !abs) return;                       // Android sends both kinds: keep the absolute one
      if (abs) { PT.abs = true; PT.off = 0; }
      else if (typeof e.webkitCompassHeading === "number" && e.webkitCompassHeading >= 0) {
        // iPhone: alpha starts from an arbitrary heading; the compass sets it. Taken while the phone is
        // within 50 degrees of flat, where the compass heading is that of the phone's top.
        var d = mod(e.alpha + e.webkitCompassHeading, 360);
        if (Math.abs(e.beta) < 50 && Math.abs(e.gamma) < 50)
          PT.off = PT.off === null ? d : mod(PT.off + 0.1 * (mod(d - PT.off + 180, 360) - 180), 360);
        else if (PT.off === null) PT.off = d;
      } else if (PT.off === null) PT.off = 0;
      PT.raw = [e.alpha - PT.off, e.beta, e.gamma];
      PT.tgt = pointBasis(PT.raw);
      if (!PT.cur) PT.cur = PT.tgt;
      if (!PT.seen && $("pointMsg").textContent.indexOf("Waiting") === 0)
        pointMsg("Hold the phone up to the sky. Drag sideways to line up with a star you know.", 6000);
      PT.seen++;
    }
    // the view from the angles: R = Rz(alpha) Rx(beta) Ry(gamma) takes the phone's axes (x right,
    // y top, z out of the screen) to east, north, up; the camera looks out of the back (-z), and the
    // screen's own right and up turn with the screen's orientation
    function pointBasis(a) {
      var al = a[0] * DEG, be = a[1] * DEG, ga = a[2] * DEG;
      var cA = Math.cos(al), sA = Math.sin(al), cB = Math.cos(be), sB = Math.sin(be), cG = Math.cos(ga), sG = Math.sin(ga);
      var X = [cA * cG - sA * sB * sG, sA * cG + cA * sB * sG, -cB * sG];
      var Y = [-sA * cB, cA * cB, sB];
      var Z = [cA * sG + sA * sB * cG, sA * sG - cA * sB * cG, cB * cG];
      var th = (typeof window.orientation === "number" ? window.orientation :
        (screen.orientation && screen.orientation.angle) || 0) * DEG;
      var c = Math.cos(th), s = Math.sin(th), u = PT.user * DEG, cu = Math.cos(u), su = Math.sin(u);
      function turn(v) { return [v[0] * cu + v[1] * su, -v[0] * su + v[1] * cu, v[2]]; }
      return { f: turn([-Z[0], -Z[1], -Z[2]]), r: turn([c * X[0] - s * Y[0], c * X[1] - s * Y[1], c * X[2] - s * Y[2]]),
               u: turn([s * X[0] + c * Y[0], s * X[1] + c * Y[1], s * X[2] + c * Y[2]]) };
    }
    function norm(v) { var n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }
    function ease(a, b, k) { return [a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1]), a[2] + k * (b[2] - a[2])]; }
    var ptLast = 0;
    pointStep = function (ts) {
      var k = 1 - Math.exp(-(ptLast ? Math.min(ts - ptLast, 100) : 16) / 60);   // about 60 ms to settle
      ptLast = ts;
      var c = PT.cur, t = PT.tgt;
      var f = norm(ease(c.f, t.f, k)), up = ease(c.u, t.u, k), dd = up[0] * f[0] + up[1] * f[1] + up[2] * f[2];
      up = norm([up[0] - dd * f[0], up[1] - dd * f[1], up[2] - dd * f[2]]);
      var r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
      var moved = Math.abs(f[0] - c.f[0]) + Math.abs(f[1] - c.f[1]) + Math.abs(f[2] - c.f[2]) +
        Math.abs(up[0] - c.u[0]) + Math.abs(up[1] - c.u[1]) + Math.abs(up[2] - c.u[2]);
      PT.cur = { f: f, r: r, u: up };
      if (moved > 1e-5) {
        dirty = true;
        S.az = mod(Math.atan2(f[0], f[1]) / DEG, 360); S.el = Math.asin(clamp(f[2], -1, 1)) / DEG;
        if (!(ts - lastPanels < 400)) { lastPanels = ts; updatePanels(); }
      }
    };
    function pointStart() {
      PT.on = true; PT.tgt = PT.cur = null; PT.off = null; PT.abs = false; PT.seen = 0; ptLast = 0;
      window.addEventListener("deviceorientationabsolute", onOrient);
      window.addEventListener("deviceorientation", onOrient);
      // the sky fills the screen, and stays so when the phone flips between portrait and landscape
      autoFull = false;
      if (document.fullscreenElement) document.exitFullscreen();
      setPfull(true);
      var now = goNow();
      PT.day = now === "day";
      pointUI(); pointDay();
      pointMsg(now && !PT.day ? now : "Waiting for the phone's motion sensors\u2026", now && !PT.day ? 5000 : 0);
      setTimeout(function () {
        if (PT.on && !PT.seen) {
          pointStop();
          pointMsg(window.isSecureContext ? "This device sends no orientation: it may have no motion sensors, " +
            "or motion access is off in the browser's settings." : "Pointing needs the secure (https) address of the page.", 7000);
        }
      }, 2500);
    }
    function pointStop() {
      PT.on = false; PT.cur = PT.tgt = null; PT.day = false; pointDay();
      window.removeEventListener("deviceorientationabsolute", onOrient);
      window.removeEventListener("deviceorientation", onOrient);
      S.el = clamp(S.el, -10, 89.5);
      autoFull = false; setPfull(false);
      pointUI(); pointMsg("", 0); viewChanged();
    }
    $("btnPoint").addEventListener("click", function () {
      if (PT.on) { pointStop(); return; }
      var D = window.DeviceOrientationEvent;
      if (!D) {
        pointMsg(window.isSecureContext ? "This browser gives the page no access to the motion sensors." :
          "Pointing needs the secure (https) address of the page.", 7000);
        return;
      }
      if (typeof D.requestPermission === "function") {
        // iPhone and iPad: ask, from this tap
        D.requestPermission().then(function (r) {
          if (r === "granted") pointStart();
          else pointMsg("Motion access was not allowed. To allow it, reload the page and tap Point again.", 7000);
        }).catch(function () {
          pointMsg(window.isSecureContext ? "Motion access is not available here." :
            "Pointing needs the secure (https) address of the page.", 7000);
        });
      } else pointStart();
    });
    pointUI();
    // the header sentence, folded on phones
    $("introBtn").addEventListener("click", function () {
      var open = !document.querySelector("header").classList.contains("open");
      document.querySelector("header").classList.toggle("open", open);
      this.textContent = open ? "Less" : "More info"; this.setAttribute("aria-expanded", open ? "true" : "false");
    });
    function jump(which) {
      var pk = curvePeaks()[which];
      if (!pk) return;
      S.t = pk.t; $("time").value = S.t; physicsChanged();
    }
    $("btnPeakEve").addEventListener("click", function () { jump("eve"); });
    $("btnPeakMorn").addEventListener("click", function () { jump("morn"); });
    $("btnLow").addEventListener("click", function () { jump("low"); });
    $("yearJump").addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (b) goMonth(Number(b.dataset.ym));
    });
    $("year").addEventListener("click", function (ev) {
      var r = this.getBoundingClientRect(), g = yearGeom(r.width), doy = (ev.clientX - r.left - g.padL) / g.span * 365;
      var best = 0;
      YEAR_DATES.forEach(function (d, i) { if (Math.abs(dayOfYear(d) - doy) < Math.abs(dayOfYear(YEAR_DATES[best]) - doy)) best = i; });
      var d = YEAR_DATES[best];
      S.date = S.date.slice(0, 4) + "-" + (d[0] < 10 ? "0" : "") + d[0] + "-" + d[1];
      $("date").value = S.date; nightChanged();
    });
    $("curve").addEventListener("click", function (ev) {
      var m = ev.target.closest && ev.target.closest("[data-model]");
      if (m) { setModel(m.getAttribute("data-model"), true); return; }
      var svg = this, r = svg.getBoundingClientRect(), w = r.width, padL = 54, padR = 20;
      var t = N.lo + (ev.clientX - r.left - padL) / (w - padL - padR) * (N.hi - N.lo);
      S.t = Math.round(clamp(t, N.lo, N.hi)); $("time").value = S.t; physicsChanged();
    });

    // drag, wheel and pinch on the sky
    var wrap = $("skywrap"), ptrs = {}, pinch0 = null;
    // When the page itself is zoomed in (a pinch that began outside the sky, a double tap, or iOS zooming
    // to a menu), the sky can fill the screen; if it kept every touch, nothing would be left to pinch the
    // page back out with. So then the touches are the browser's: .pagezoom gives them back (touch-action),
    // and the sky ignores them until the page is at its own size again.
    var vv = window.visualViewport;
    function pageZoomed() { return !!vv && vv.scale > 1.02; }
    function onPageZoom() {
      var z = pageZoomed();
      if (wrap.classList.contains("pagezoom") === z) return;
      wrap.classList.toggle("pagezoom", z);
      ptrs = {}; pinch0 = null; wrap.classList.remove("dragging");
    }
    if (vv) { vv.addEventListener("resize", onPageZoom); onPageZoom(); }
    // the sky zoomed in: a button back to the opening width
    function fovSync() {
      $("fov").value = S.fov; $("fovOut").textContent = Math.round(S.fov) + "°";
      $("btnWide").style.display = S.fov < 60 ? "" : "none";
    }
    fovSync();
    $("fov").addEventListener("input", fovSync);
    $("btnWide").addEventListener("click", function () { S.fov = 90; fovSync(); viewChanged(); });
    wrap.addEventListener("pointerdown", function (e) {
      if (e.target.closest && e.target.closest("button, #skyButtons")) return;
      if (pageZoomed()) return;
      if (e.isPrimary) ptrs = {};            // a first finger: forget any whose lifting was missed
      wrap.setPointerCapture(e.pointerId); ptrs[e.pointerId] = [e.clientX, e.clientY];
      wrap.classList.add("dragging");
      var ids = Object.keys(ptrs);
      if (ids.length === 2) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]];
        pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), fov: S.fov };
      }
    });
    wrap.addEventListener("pointermove", function (e) {
      var rect = wrap.getBoundingClientRect();
      if (!ptrs[e.pointerId]) { showCursor(e.clientX - rect.left, e.clientY - rect.top, rect); return; }
      var prev = ptrs[e.pointerId], dx = e.clientX - prev[0], dy = e.clientY - prev[1];
      ptrs[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(ptrs);
      if (ids.length === 2 && pinch0) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        S.fov = clamp(pinch0.fov * pinch0.d / Math.max(d, 1), 20, 120);
        fovSync();
      } else if (ids.length === 1 && PT.on) {
        PT.user = mod(PT.user - dx * S.fov / rect.width + 180, 360) - 180;
        if (PT.tgt) PT.tgt = pointBasis(PT.raw);
        return;
      } else if (ids.length === 1) {
        var degPerPx = S.fov / rect.width;
        S.az = mod(S.az - dx * degPerPx, 360);
        S.el = clamp(S.el + dy * degPerPx, -10, 89.5);
      }
      viewChanged();
    });
    function up(e) {
      delete ptrs[e.pointerId]; pinch0 = null;
      if (!Object.keys(ptrs).length) wrap.classList.remove("dragging");
    }
    wrap.addEventListener("pointerup", up); wrap.addEventListener("pointercancel", up);
    wrap.addEventListener("pointerleave", function () { $("chipCursor").style.display = "none"; });
    wrap.addEventListener("wheel", function (e) {
      e.preventDefault();
      S.fov = clamp(S.fov * Math.exp(e.deltaY * 0.0012), 20, 120);
      fovSync();
      viewChanged();
    }, { passive: false });

    function showCursor(px, py, rect) {
      var cam = camera(), x = (px / rect.width) * 2 - 1, y = 1 - (py / rect.height) * 2;
      var d = [cam.fwd[0] + x * cam.tanH * cam.right[0] + y * cam.tanV * cam.up[0],
               cam.fwd[1] + x * cam.tanH * cam.right[1] + y * cam.tanV * cam.up[1],
               cam.fwd[2] + x * cam.tanH * cam.right[2] + y * cam.tanV * cam.up[2]];
      var n = Math.hypot(d[0], d[1], d[2]);
      var alt = Math.asin(d[2] / n) / DEG, az = mod(Math.atan2(d[0], d[1]) / DEG, 360);
      var c = $("chipCursor");
      c.style.display = "block";
      c.textContent = "altitude " + Math.round(alt) + "° · heading " + Math.round(az) + "° " + pointName(az);
    }

    new ResizeObserver(resize).observe(wrap);
    document.addEventListener("fullscreenchange", resize);
    window.addEventListener("resize", function () { drawCurve(); drawYear(); });
  }

  // The place menu shows a preset only while latitude and light pollution both match it.
  function placeSync() {
    var sel = $("place"), want = S.lat + "|" + S.bortle, hit = "";
    Array.prototype.forEach.call(sel.options, function (o) {
      if (o.value && o.value.split("|").slice(0, 2).map(Number).join("|") === want &&
          (S.lon === null || Number(o.value.split("|")[2]) === S.lon)) hit = o.value;
    });
    sel.value = hit;
  }
  function lonSync() {
    $("lon").value = S.lon === null ? "" : S.lon;
    $("lonEW").textContent = "\u00B0 " + (S.lon !== null && S.lon < 0 ? "W" : "E") +
      (S.lon !== null && S.lon < 0 ? " (" + Math.abs(S.lon) + "\u00B0 west)" : "");
    $("clockRow").style.display = S.lon === null ? "none" : "";
  }
  // clock times changed, not the sky (the Moon moves with longitude)
  function clockChanged() {
    writeHash(); updateTimeReadout(); drawCurve();
    if (S.moon) { startCurve(); physicsChanged(false); } else if (R) updatePanels();
  }
  // "17:50" for the clock-time box
  function clockHHMM(lst) {
    if (S.lon === null) return "";
    var c = clockTime(lst, true), m = /^(\d+):(\d+) (am|pm)/.exec(c || "");
    if (!m) return "";
    var h = Number(m[1]) % 12 + (m[3] === "pm" ? 12 : 0);
    return (h < 10 ? "0" : "") + h + ":" + m[2];
  }
  function latHint() {
    $("latNS").textContent = "\u00B0 " + (S.lat >= 0 ? "N" : "S") + (S.lat < 0 ? " (" + Math.abs(S.lat) + "\u00B0 south)" : "");
  }
  function resize() {
    var r = $("skywrap").getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
    canvas.width = W; canvas.height = H; overlay.width = W; overlay.height = H;
    makeFBO(); dirty = true; if (R) updatePanels();
  }

  // ------------------------------------------------------------- go
  initGL();
  bindControls();
  resize();
  N = computeNight();
  S.t = clamp(S.t, N.lo, N.hi);
  $("time").min = N.lo; $("time").max = N.hi; $("time").value = S.t;
  evaluateNow(); needEval = false;
  // On a tall portrait screen the default tilt spends a third of the frame on
  // ground. Tilt up so the horizon sits near the bottom edge instead.
  if (!elFromHash && H > W) {
    var vHalf = Math.atan(Math.tan(S.fov * DEG / 2) * H / W) / DEG;
    S.el = clamp(vHalf - 12, 25, 60);
  }
  if (autoAim) {
    var az = P.ringAzimuth(R.e.hist[primary()], S.fov);
    if (az !== null) S.az = az;
  }
  updatePanels(); updateTimeReadout();
  startCurve();
  writeHash();
  requestAnimationFrame(tick);
  window.__odc = { S: S, get R() { return R; }, get curve() { return curve; }, floatOK: function () { return floatOK; } };
})();
