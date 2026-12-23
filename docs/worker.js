// The heavy arithmetic, off the page's own thread, so drawing and dragging stay smooth while it
// runs: the night curve, the year strip, and the satellites while they move. It runs the same
// physics.js on the same data.js as the page; app.js falls back to doing all of it on the page
// where a worker cannot start (a page opened from a file, for one).
//
// Messages in: { id, kind, ... } with kind
//   "eval"   one instant, opts as physics.evaluate takes them (sub made here from n)
//   "seen"   different Starlinks visible over the next 10 minutes (physics.slSeen), opts likewise;
//            with what: "sm", Starmind in both cases on a thinner sample (physics.seenCount): keep, step
//   "night"  points of the night curve: { pts: [{ lat, lst, dec, ra, art }] }
//   "month"  one month of the year strip: { lat, year, month, day, art, emp }
// Today's Starlink (variant "sl") and the CTC filings (variant "ctc") are added to each of them
// (physics.withOthers); "month" also carries ctc, the CTC brightness basis.
// each with { spread, full, n } for the constellation. Messages out: { id, result } or { id, error }.
self.window = self;
var v = self.location.search;            // the page's ?v=, so the scripts match the page's
importScripts("data.js" + v, "physics.js" + v);

var P = self.ODC, man = self.ODC_MANIFEST, buf = P.decodeBase64(self.ODC_BLOB);
self.ODC_BLOB = null;
var stars = P.loadStars(man, buf), spreads = {}, fulls = {};
var sl = man.variants.sl ? P.loadConstellation(man, buf, "sl") : null;
var ctc = man.variants.ctc ? P.loadConstellation(man, buf, "ctc") : null;

function cons(q) {
  var k = String(q.spread);
  if (!spreads[k]) spreads[k] = P.loadConstellation(man, buf, k);
  if (!q.full) return spreads[k];
  if (!fulls[k]) fulls[k] = P.combine(spreads[k], P.loadConstellation(man, buf, "i30"));
  return fulls[k];
}

// buffers to hand over without copying
function transfers(e) {
  var out = [];
  [e.draw, e.vel, e.glint && { g: e.glint.draw }].forEach(function (set) {
    if (!set) return;
    Object.keys(set).forEach(function (k) { if (set[k] && set[k].a) out.push(set[k].a.buffer); });
  });
  return out;
}

self.onmessage = function (ev) {
  var q = ev.data;
  try {
    var c = cons(q), sub = P.subsample(c, q.n), result, tr = [];
    if (q.kind === "eval") {
      q.opts.sub = sub;
      result = P.withOthers(P.evaluate(c, q.opts), sl, ctc, q.opts);
      tr = transfers(result);
    } else if (q.kind === "seen") {
      result = q.what === "sm" ? P.seenCount(c, P.thinSub(c, sub, q.keep), q.opts, q.step) : P.slSeen(sl, q.opts);
    } else if (q.kind === "night") {
      result = q.pts.map(function (o) { return P.nightPoint(c, sub, stars, o, sl, ctc); });
    } else if (q.kind === "month") {
      result = P.monthPeak(c, sub, stars, q.lat, q.year, q.month, q.day, q.art, q.emp, sl, ctc, q.ctc, q.slt);
    }
    self.postMessage({ id: q.id, result: result }, tr);
  } catch (err) {
    self.postMessage({ id: q.id, error: String(err && err.stack || err) });
  }
};
self.postMessage({ ready: true });
