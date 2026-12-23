"""
Check the browser version against the Python, number for number.

Runs the same cases through both: the Python modules in this repository and
docs/physics.js under Node, loading the exported layout in docs/data.js. Every
count in the app should match what the Python prints for the same inputs.

    python3 validate_web.py          # needs node on the PATH

The mitigated case is checked with both measured models behind it: the Gen2 Mini
(Mallama et al. 2023, "mini", the default) and Starlink V3 (Mallama et al. 2026, "v3").
Today's Starlink ("sl", lsm.build_starlink) and China's CTC filings ("ctcq", lsm.build_ctc,
drawn as Qianfan; the Guowang basis is checked through the count beside it) are checked in
every case, and so are the
counts brighter than the IAU research limit (sky_view.bright_count) and the other measured model's count,
which the app's charts draw beside the one shown.

Exits non-zero if anything disagrees by more than MAX_DIFF satellites.
"""

import json
import os
import subprocess
import sys
import tempfile

import numpy as np

import lsm as L
import pano as P
import sky_view as SV
import solar
import skymodel as SK
import twilight as T

HERE = os.path.dirname(os.path.abspath(__file__))
MAX_DIFF = 2          # satellites; floating-point ties at a threshold

CASES = []
for m in (0, 30, 45, 62, 70, 80, 106, 120, 150, 198):
    CASES.append(dict(date=(2026, 9, 22), lat=37.2, mins=m, dusk=True))
for m in (80, 92, 120, 200):
    CASES.append(dict(date=(2026, 12, 21), lat=37.2, mins=m, dusk=True))
CASES += [
    dict(date=(2026, 6, 21), lat=37.2, mins=80, dusk=True),
    dict(date=(2026, 9, 22), lat=37.2, mins=80, dusk=False),
    dict(date=(2026, 12, 21), lat=37.2, mins=100, dusk=False),
    dict(date=(2026, 9, 22), lat=37.2, mins=70, dusk=True, bortle=4),
    dict(date=(2026, 9, 22), lat=37.2, mins=70, dusk=True, bortle=8),
    dict(date=(2026, 9, 22), lat=37.2, mins=80, dusk=True, spread=30),
    dict(date=(2026, 12, 21), lat=37.2, mins=90, dusk=True, spread=30),
    dict(date=(2026, 9, 22), lat=37.2, mins=70, dusk=True, n_sats=100000),
    dict(date=(2026, 12, 21), lat=55.0, mins=90, dusk=True),
    dict(date=(2026, 12, 21), lat=-33.9, mins=80, dusk=True),
    dict(date=(2027, 3, 1), lat=51.5, mins=75, dusk=True, bortle=5),
]
# the full filing, both halves (lsm.build_full), as the app shows by default
for d, lat, m, extra in (((2026, 9, 22), 37.2, 80, {}), ((2026, 9, 22), 37.2, 150, {}),
                         ((2026, 12, 21), 37.2, 90, {}), ((2026, 6, 21), 37.2, 90, {}),
                         ((2026, 9, 22), 0.0, 70, {}), ((2026, 12, 21), 28.0, 75, {}),
                         ((2026, 9, 22), 37.2, 80, {"spread": 30}),
                         ((2026, 9, 22), 37.2, 70, {"bortle": 6}),
                         ((2026, 12, 21), -33.9, 80, {})):
    CASES.append(dict(date=d, lat=lat, mins=m, dusk=True, full=True, **extra))


# Starmind over 10 minutes (sky_view.seen_count against physics.seenCount), every 60 s: three cases
for i in (4, 18, 25):
    CASES[i]["seen_sm"] = True
# python3 validate_web.py i/n: every n-th case from the i-th, to run the parts side by side
if len(sys.argv) > 1:
    _i, _n = map(int, sys.argv[1].split("/"))
    CASES = CASES[_i::_n]


def python_side():
    cons_by_spread, full_by_spread = {}, {}
    sl = L.build_starlink()
    sl_parts = [(sl, L.STARLINK_TOTAL / L.total_of(sl))]
    ctc = L.build_ctc()
    ctc_parts = [(ctc, L.CTC_TOTAL / L.total_of(ctc))]
    out = []
    for c in CASES:
        spread = c.get("spread", 10)
        if c.get("full"):
            # each half counted with its own scale, then added, as the app does
            if spread not in full_by_spread:
                full_by_spread[spread] = L.build_full(relax_deg=float(spread))
            parts = full_by_spread[spread]
        else:
            if spread not in cons_by_spread:
                cons_by_spread[spread] = L.build_sso(500_000, relax_deg=float(spread))
            parts = [SV.subsample(cons_by_spread[spread], c.get("n_sats", 500_000))]
        every = [g for cons, _ in parts for g in cons]
        y, mo, d = c["date"]
        bortle = c.get("bortle", 1)
        dec, ra = solar.sun(y, mo, d)
        ss = solar.sunset_lst(c["lat"], dec)
        ref = ss if c["dusk"] else solar.sunrise_lst(c["lat"], dec)
        signed = c["mins"] if c["dusk"] else -c["mins"]
        lst = ref + signed / 60.0
        r = dict(case=c, lst=lst, dec=dec, ra=ra)
        for model in ("boley", "mini", "v3"):
            each = [SV.whole_sky_count(cons, scale, y, mo, d, c["lat"], c["mins"],
                                       c["dusk"], bortle, model) for cons, scale in parts]
            r["whole_" + model] = sum(each)
            if c.get("full"):
                r["i30_" + model] = each[1]
            r["drawn_" + model] = 0.0
            for cons, scale in parts:
                sat, star = P.visible_altaz(cons, c["lat"], dec, ra, ref, signed,
                                            90.0, bortle, model)
                r["drawn_" + model] += len(sat[0]) * scale
            r["drawn_stars"] = len(star[0])
            r["ring90_" + model] = SV.ring_azimuth(
                every, y, mo, d, c["lat"], c["mins"], c["dusk"], model, bortle, 90.0)
        for model, pp in (("boley", parts), ("mini", parts), ("sl", sl_parts), ("ctcq", ctc_parts)):
            r["iau_" + model] = sum(SV.bright_count(cons, scale, y, mo, d, c["lat"], c["mins"],
                                                   c["dusk"], model) for cons, scale in pp)
        r["whole_sl"] = sum(SV.whole_sky_count(cons, scale, y, mo, d, c["lat"], c["mins"],
                                               c["dusk"], bortle, "sl") for cons, scale in sl_parts)
        r["seen_sl"] = SV.seen_count(sl, y, mo, d, c["lat"], c["mins"], c["dusk"], bortle)
        r["drawn_sl"] = sum(len(P.visible_altaz(cons, c["lat"], dec, ra, ref, signed, 90.0,
                                                bortle, "sl")[0][0]) * scale
                            for cons, scale in sl_parts)
        if c.get("seen_sm"):
            for model in ("boley", "mini"):
                r["seen_" + model] = sum(SV.seen_count(cons, y, mo, d, c["lat"], c["mins"], c["dusk"],
                                                       bortle, model, step=60) * scale
                                         for cons, scale in parts)
        for model in ("ctcq", "ctcg"):
            r["whole_" + model] = sum(SV.whole_sky_count(cons, scale, y, mo, d, c["lat"], c["mins"],
                                                         c["dusk"], bortle, model) for cons, scale in ctc_parts)
        r["drawn_ctcq"] = sum(len(P.visible_altaz(cons, c["lat"], dec, ra, ref, signed, 90.0,
                                                  bortle, "ctcq")[0][0]) * scale
                              for cons, scale in ctc_parts)
        r["stars"] = SV.star_counts_zenith(c["lat"], dec, ra, ref, signed, bortle)[1]
        r["sun_el"] = float(L.sun_elevation(c["lat"], lst, dec))
        out.append(r)
    return out


JS = r"""
const fs = require("fs"), vm = require("vm"), path = require("path");
const docs = process.argv[2];
const ODC = require(path.join(docs, "physics.js"));
const box = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(docs, "data.js"), "utf8"), box);
const man = box.window.ODC_MANIFEST, buf = ODC.decodeBase64(box.window.ODC_BLOB);
const stars = ODC.loadStars(man, buf);
const consBy = {}, fullBy = {}, sl = ODC.loadConstellation(man, buf, "sl");
const ctc = ODC.loadConstellation(man, buf, "ctc");
// what the drawn satellites stand for: the second half of the full filing has its own scale
function drawn(g, e) {
  const m = g.mark >= 0 ? g.mark : g.n;
  return m / 4 * e.scale + (g.n - m) / 4 * e.scale2;
}
const cases = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const out = [];
for (const r of cases) {
  const c = r.case, spread = String(c.spread || 10);
  if (!consBy[spread]) consBy[spread] = ODC.loadConstellation(man, buf, spread);
  if (c.full && !fullBy[spread])
    fullBy[spread] = ODC.combine(consBy[spread], ODC.loadConstellation(man, buf, "i30"));
  const cons = c.full ? fullBy[spread] : consBy[spread];
  const sub = ODC.subsample(cons, c.full ? 1000000 : (c.n_sats || 500000));
  const art = ODC.BORTLE[c.bortle || 1];
  const opts = { lat: c.lat, lst: r.lst, dec: r.dec, t: 0, art: art, sub: sub, local: true };
  const t0 = Date.now();
  const e = ODC.withOthers(ODC.evaluate(cons, opts), sl, ctc, opts);
  const ms = Date.now() - t0;
  const st = ODC.evaluateStars(stars, { lat: c.lat, lst: r.lst, dec: r.dec, raSun: r.ra, art: art });
  // the mitigated case measured on Starlink V3 (Mallama et al. 2026) instead of the Gen2 Mini
  const o3 = Object.assign({}, opts, { emp: "v3" }), e3 = ODC.evaluate(cons, o3);
  const sm = c.seen_sm ? ODC.seenCount(cons, sub, opts, 60) : { boley: null, mini: null };
  // a thinner sample estimates the same count: within 3%
  const th = c.seen_sm ? ODC.seenCount(cons, ODC.thinSub(cons, sub, 0.1), opts, 60) : null;
  out.push({
    seen_boley: sm.boley, seen_mini: sm.mini,
    thin_ok: !th || (Math.abs(th.boley - sm.boley) <= 0.03 * sm.boley + 30 && Math.abs(th.mini - sm.mini) <= 0.03 * sm.mini + 30),
    whole_boley: e.count.boley, whole_mini: e.count.mini,
    drawn_boley: drawn(e.draw.boley, e), drawn_mini: drawn(e.draw.mini, e),
    drawn_stars: st.draw.n / 4, stars: st.count, sun_el: e.sunEl,
    ring90_boley: ODC.ringAzimuth(e.hist.boley, 90), ring90_mini: ODC.ringAzimuth(e.hist.mini, 90),
    i30_boley: e.parts ? e.parts.i30.boley : null, i30_mini: e.parts ? e.parts.i30.mini : null,
    whole_v3: e3.count.mini, drawn_v3: drawn(e3.draw.mini, e3), ring90_v3: ODC.ringAzimuth(e3.hist.mini, 90),
    i30_v3: e3.parts ? e3.parts.i30.mini : null,
    boley_same: e3.count.boley === e.count.boley,
    whole_sl: e.count.sl, seen_sl: ODC.slSeen(sl, opts), drawn_sl: e.draw.sl.n / 4 * e.slScale,
    iau_boley: e.overIau.boley, iau_mini: e.overIau.mini, iau_sl: e.overIau.sl, iau_ctcq: e.overIau.ctc,
    whole_ctcq: e.count.ctc, whole_ctcg: e.ctcEmps.ctcg, drawn_ctcq: e.draw.ctc.n / 4 * e.ctcScale,
    ctc_same: e.ctcEmps.ctcq === e.count.ctc,
    // the other measured model, counted alongside: must equal its own evaluation
    emps_same: e.emps.mini23 === e.count.mini && e.emps.v3 === e3.count.mini &&
               e3.emps.v3 === e3.count.mini && e3.emps.mini23 === e.count.mini,
    ms: ms
  });
}
console.log(JSON.stringify(out));
"""


def main():
    py = python_side()
    with tempfile.TemporaryDirectory() as tmp:
        cases_f = os.path.join(tmp, "cases.json")
        js_f = os.path.join(tmp, "run.js")
        with open(cases_f, "w") as f:
            json.dump([{k: v for k, v in r.items() if k in ("case", "lst", "dec", "ra")}
                       for r in py], f)
        with open(js_f, "w") as f:
            f.write(JS)
        res = subprocess.run(["node", js_f, os.path.join(HERE, "docs"), cases_f],
                             capture_output=True, text=True, check=True)
        js = json.loads(res.stdout)

    keys = ("whole_boley", "whole_mini", "whole_v3", "drawn_boley", "drawn_mini", "drawn_v3",
            "stars", "drawn_stars", "whole_sl", "seen_sl", "drawn_sl", "iau_boley", "iau_mini", "iau_sl",
            "whole_ctcq", "whole_ctcg", "drawn_ctcq", "iau_ctcq")
    worst, bad = 0.0, 0
    print("%-34s %-12s %9s %9s %6s" % ("case", "quantity", "python", "browser", "diff"))
    for p, j in zip(py, js):
        c = p["case"]
        tag = "%04d-%02d-%02d %5.1fN %3d min %s%s%s%s%s" % (
            *c["date"], c["lat"], c["mins"], "eve" if c["dusk"] else "mrn",
            " FULL" if c.get("full") else "",
            " B%d" % c["bortle"] if "bortle" in c else "",
            " sp%d" % c["spread"] if "spread" in c else "",
            " n%dk" % (c["n_sats"] // 1000) if "n_sats" in c else "")
        for k in keys + (("i30_boley", "i30_mini", "i30_v3") if c.get("full") else ()) \
                + (("seen_boley", "seen_mini") if c.get("seen_sm") else ()):
            diff = j[k] - p[k]
            worst = max(worst, abs(diff))
            flag = "" if abs(diff) <= MAX_DIFF else "  <-- MISMATCH"
            bad += bool(flag)
            print("%-34s %-12s %9.0f %9.0f %6.0f%s" % (tag, k, p[k], j[k], diff, flag))
            tag = ""
        if not j["boley_same"]:
            print("  the no-mitigation count changed with the measured model")
            bad += 1
        if not j["thin_ok"]:
            print("  the thinned 10-minute Starmind count is more than 3% from the full one")
            bad += 1
        if not j["ctc_same"]:
            print("  the CTC count beside the chosen basis differs from it")
            bad += 1
        if not j["emps_same"]:
            print("  the measured models counted alongside differ from their own evaluations")
            bad += 1
        for m in ("boley", "mini", "v3"):
            a, b = p["ring90_" + m], j["ring90_" + m]
            if (a is None) != (b is None) or (a is not None and abs(a - b) > 2.01):
                print("%-34s %-12s %9s %9s  <-- MISMATCH" % ("", "ring90_" + m, a, b))
                bad += 1
        if abs(p["sun_el"] - j["sun_el"]) > 1e-9:
            print("  sun elevation differs: %.12f vs %.12f" % (p["sun_el"], j["sun_el"]))
            bad += 1
    print("\nlargest disagreement: %.0f satellites or stars; %d mismatches"
          % (worst, bad))
    print("browser evaluate() time per instant: median %d ms under Node"
          % int(np.median([j["ms"] for j in js])))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
