"""
Export the constellation and star catalog for the browser version (docs/).

The browser app does not regenerate the constellation. It loads the exact
layout that lsm.build_sso produces here, for the same seed, so every count it
shows is the count this repository reports. Regenerating it in JavaScript with
a different random number generator would give a statistically equivalent sky
and different numbers: at an equinox the mitigated count moves by about 30%
between plane realisations (raan_sensitivity.py), which is too much to leave
to chance in something people will compare against the README.

Encoding. Within a plane the satellites sit at

    th0[p, k] = 2 pi k / per + offset[p] + jitter[p, k]

so each plane stores one float64 offset and each satellite one int16 jitter
with a least significant bit of 1e-7 rad. Reconstruction error is under
5e-8 rad, about 0.4 m along track. Two bytes per satellite.

Two variants of the sun-synchronous half are exported: the +/- 10 degree node
spread used everywhere in this repository, and the +/- 30 degree tolerance
SpaceX filed. Since December 2026 the ~30 degree half (lsm.build_i30) is
exported too, as variant "i30"; the app adds it to either. It is appended
after everything else, so the earlier offsets do not move. In the committed
docs/data.js the bytes before it are the earlier export's, kept verbatim: a
re-export on another machine differed from them in 28 bytes, last-bit
differences in the plane vectors that change no count.

Today's Starlink (lsm.build_starlink, December 2026) is variant "sl", and
China's CTC-1 and CTC-2 filings (lsm.build_ctc) are variant "ctc", appended the
same way. `--append` adds both to the committed docs/data.js, or replaces them
there, leaving every byte before them as it is.

    python3 export_web_data.py           # writes docs/data.js
    python3 export_web_data.py --append  # (re)adds today's Starlink and the CTC filings only
"""

import base64
import json
import os

import numpy as np

import lsm as L

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "docs", "data.js")
SEED = 5
SPREADS = (10.0, 30.0)
LSB = 1e-7                                    # rad per jitter count
LSB_I30 = 2e-6                                # the same, for the ~30 degree shells
LSB_SL = 2e-4                                 # today's Starlink: few satellites per plane
LSB_CTC = 1e-4                                # the CTC filings: phases as filed, some planes unevenly filled


def pack_constellation(relax, lsb=LSB, cons=None):
    if cons is None:
        cons = L.build_sso(500_000, relax_deg=relax, seed=SEED)
    groups, blobs = [], []
    worst = 0.0
    for c in cons:
        n_planes, per = c["th0"].shape
        lin = 2 * np.pi * np.arange(per) / per
        resid = c["th0"] - lin[None, :]
        off = np.median(resid, axis=1)
        jit = resid - off[:, None]
        q = np.round(jit / lsb)
        if np.abs(q).max() > 32767:
            raise SystemExit("jitter overflow in int16; raise LSB")
        rec = lin[None, :] + off[:, None] + q * lsb
        worst = max(worst, float(np.abs(rec - c["th0"]).max()))
        planes = np.concatenate([c["node"], c["m"], c["a"][:, None],
                                 c["n"][:, None], off[:, None]], axis=1)
        groups.append(dict(n_planes=int(n_planes), per=int(per)))
        blobs.append((planes.astype("<f8").tobytes(), q.astype("<i2").tobytes()))
    return groups, blobs, worst


def main():
    manifest = {"seed": SEED, "lsb": LSB, "variants": {}}
    chunks = []

    def add(b):
        off = sum(len(x) for x in chunks)
        # keep every array 8-byte aligned so typed-array views are legal
        pad = (-off) % 8
        if pad:
            chunks.append(b"\0" * pad)
            off += pad
        chunks.append(b)
        return off

    for relax in SPREADS:
        groups, blobs, worst = pack_constellation(relax)
        for g, (pl, jq) in zip(groups, blobs):
            g["planes_offset"] = add(pl)
            g["jitter_offset"] = add(jq)
        manifest["variants"][str(int(relax))] = {"groups": groups}
        print("spread +/-%2d: %s satellites, max reconstruction error %.1e rad"
              % (relax, format(sum(g["n_planes"] * g["per"] for g in groups), ","),
                 worst))

    here = os.path.dirname(os.path.abspath(__file__))
    d = np.load(os.path.join(here, "hyg_naked_eye.npz"))
    keep = d["mag"] > -20                                  # drop the Sun
    stars = np.stack([d["ra"][keep], d["dec"][keep], d["mag"][keep],
                      d["ci"][keep]], axis=1).astype("<f4")
    manifest["stars"] = {"n": int(keep.sum()), "offset": add(stars.tobytes())}
    print("stars: %d" % keep.sum())

    # The ~30 degree half, appended after the stars so that every offset
    # above is what it was before December 2026. Fewer satellites per plane
    # means larger jitter in radians, hence its own LSB (1e-6 rad error, 7 m).
    groups, blobs, worst = pack_constellation(
        None, lsb=LSB_I30, cons=L.build_i30(500_000, seed=SEED))
    for g, (pl, jq) in zip(groups, blobs):
        g["planes_offset"] = add(pl)
        g["jitter_offset"] = add(jq)
    manifest["variants"]["i30"] = {"groups": groups, "lsb": LSB_I30}
    print("30 deg shells: %s satellites, max reconstruction error %.1e rad"
          % (format(sum(g["n_planes"] * g["per"] for g in groups), ","), worst))

    add_starlink(manifest, add)
    add_ctc(manifest, add)

    blob = b"".join(chunks)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        f.write("// Generated by export_web_data.py. Do not edit.\n")
        f.write("// Exact constellation layout from lsm.build_sso(seed=%d), "
                "lsm.build_i30(seed=%d) and the HYG naked-eye catalog (CC BY-SA).\n"
                % (SEED, SEED))
        f.write("window.ODC_MANIFEST = %s;\n" % json.dumps(manifest))
        f.write("window.ODC_BLOB = \"%s\";\n" % base64.b64encode(blob).decode())
    print("wrote %s, %.2f MB" % (OUT, os.path.getsize(OUT) / 1e6))


def add_starlink(manifest, add):
    groups, blobs, worst = pack_constellation(None, lsb=LSB_SL, cons=L.build_starlink(seed=SEED))
    for g, (pl, jq) in zip(groups, blobs):
        g["planes_offset"] = add(pl)
        g["jitter_offset"] = add(jq)
    manifest["variants"]["sl"] = {"groups": groups, "lsb": LSB_SL, "n_real": L.STARLINK_TOTAL}
    print("today's Starlink: %s satellites in %d shells (standing for %s), max error %.1e rad"
          % (format(sum(g["n_planes"] * g["per"] for g in groups), ","), len(groups),
             format(L.STARLINK_TOTAL, ","), worst))


def add_ctc(manifest, add):
    groups, blobs, worst = pack_constellation(None, lsb=LSB_CTC, cons=L.build_ctc(seed=SEED))
    for g, (pl, jq) in zip(groups, blobs):
        g["planes_offset"] = add(pl)
        g["jitter_offset"] = add(jq)
    manifest["variants"]["ctc"] = {"groups": groups, "lsb": LSB_CTC, "n_real": L.CTC_TOTAL}
    print("CTC-1 and CTC-2: %s satellites in %d groups, max error %.1e rad"
          % (format(sum(g["n_planes"] * g["per"] for g in groups), ","), len(groups), worst))


def append_starlink():
    """Add (or replace) variants "sl" and "ctc" at the end of the committed docs/data.js."""
    text = open(OUT).read()
    lines = text.split("\n")
    mi = next(i for i, x in enumerate(lines) if x.startswith("window.ODC_MANIFEST = "))
    bi = next(i for i, x in enumerate(lines) if x.startswith("window.ODC_BLOB = "))
    manifest = json.loads(lines[mi][len("window.ODC_MANIFEST = "):-1])
    blob = base64.b64decode(lines[bi][len('window.ODC_BLOB = "'):-2])
    olds = [manifest["variants"].pop(k, None) for k in ("sl", "ctc")]
    firsts = [min(g["planes_offset"] for g in o["groups"]) for o in olds if o]
    if firsts:                                # cut the old ones off: they were the last things
        blob = blob[:min(firsts)]
    chunks = [blob]

    def add(b):
        off = sum(len(x) for x in chunks)
        pad = (-off) % 8
        if pad:
            chunks.append(b"\0" * pad)
            off += pad
        chunks.append(b)
        return off

    add_starlink(manifest, add)
    add_ctc(manifest, add)
    new = b"".join(chunks)
    assert new[:len(blob)] == blob
    lines[mi] = "window.ODC_MANIFEST = %s;" % json.dumps(manifest)
    lines[bi] = "window.ODC_BLOB = \"%s\";" % base64.b64encode(new).decode()
    if not any("build_starlink" in x for x in lines[:4]):
        lines.insert(2, "// Today's Starlink (variant sl) from lsm.build_starlink(seed=%d), "
                        "starlink_shells.csv (CelesTrak elements)." % SEED)
    if not any("build_ctc" in x for x in lines[:5]):
        lines.insert(3, "// CTC-1 and CTC-2 (variant ctc) from lsm.build_ctc(seed=%d), "
                        "ctc_planes.csv (ITU filings)." % SEED)
    open(OUT, "w").write("\n".join(lines))
    print("wrote %s, %.2f MB" % (OUT, os.path.getsize(OUT) / 1e6))


if __name__ == "__main__":
    import sys
    if "--append" in sys.argv or "--append-starlink" in sys.argv:
        append_starlink()
    else:
        main()
