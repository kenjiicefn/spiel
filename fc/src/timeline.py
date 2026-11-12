# -*- coding: utf-8 -*-
import re
import story
from capalign import token_times

WPS = 2.75      # Sprechtempo (Woerter/Sekunde) fuer die Schaetzung
LEAD = 0.25
GAP = 0.18
TIME_KEYS = {"t", "until", "at", "flash", "t0", "t1", "pts", "hl", "up", "jump", "delay", "wave"}
PAT = re.compile(r"l(\d+)(?:#(\d+))?(?:([+-][\d.]+))?$")


def words(s):
    s = re.sub(r"\[[^\]]*\]", "", s)
    return len(s.split())


def line_dur(line):
    if "dur" in line:           # echte Audio-Dauer (Phase B)
        return line["dur"]
    return 0.35 + words(line["say"]) / WPS


def build(tag, variant="A", overrides=None):
    """Liefert Episode mit absoluten Zeiten pro Shot/Zeile."""
    ep = story.get(tag, variant)
    t = 0.0
    for sh in ep["shots"]:
        cur = LEAD
        for i, ln in enumerate(sh["lines"]):
            ln["id"] = f"{sh['id']}.{i}"
            if overrides and ln["id"] in overrides:
                ov = overrides[ln["id"]]
                ln["dur"] = ov["dur"]
                ln["w"] = ov.get("w")
                ln["wt"] = ov.get("wt")
                ln["src"] = ov.get("src")
            ln["t0"] = cur
            ln["d"] = line_dur(ln)
            cur += ln["d"] + GAP

        def res1(x):
            m = PAT.match(x)
            if int(m.group(1)) >= len(sh["lines"]):      # Zeile existiert nicht -> Ende der letzten Zeile
                last = sh["lines"][-1]
                return last["t0"] + last["d"] + float(m.group(3) or 0)
            i = int(m.group(1))
            ln_ = sh["lines"][i]
            base = ln_["t0"]
            if m.group(2) is not None:
                st_, _ = token_times(ln_)
                base += st_[min(int(m.group(2)), len(st_) - 1)]
            return base + float(m.group(3) or 0)

        def res(x):
            if isinstance(x, str) and PAT.match(x):
                return res1(x)
            if isinstance(x, (list, tuple)):
                return type(x)(res(v) for v in x)
            return x

        for o in sh.get("ov", []):
            for k in list(o.keys()):
                if k in TIME_KEYS:
                    o[k] = res(o[k])
        for a in sh.get("actors", []):
            for k in list(a.keys()):
                if k in TIME_KEYS:
                    a[k] = res(a[k])
        if isinstance(sh.get("dimfx"), (list, tuple)):
            sh["dimfx"] = tuple(res(v) if isinstance(v, str) else v for v in sh["dimfx"])
        if isinstance(sh.get("wcheer"), (list, tuple)):
            sh["wcheer"] = res(sh["wcheer"])
        if isinstance(sh.get("grass"), (list, tuple)):
            sh["grass"] = res(sh["grass"])
        for _n, _o in sh.get("wact", {}).items():
            for k in list(_o.keys()):
                _o[k] = res(_o[k])
        if sh.get("crowd"):
            for k in list(sh["crowd"].keys()):
                if k in TIME_KEYS:
                    sh["crowd"][k] = res(sh["crowd"][k])
        sh["hud_events"] = [(res(te), v) for (te, v) in sh.get("hud_events", [])]
        sh["sfx"] = [(res(te), d) for (te, d) in sh.get("sfx", [])]
        need = cur + sh.get("hold", 0)
        for o in sh.get("ov", []):
            need = max(need, o.get("t", 0) + (1.6 if o["kind"] in ("word",) else 2.0))
        for (te, _) in sh.get("hud_events", []):
            need = max(need, te + 1.2)
        sh["t0"] = t
        sh["dur"] = need
        t += need
    ep["total"] = t
    return ep


if __name__ == "__main__":
    for tag, v in story.JOBS:
        ep = build(tag, v)
        wc = sum(words(l["say"]) for s in ep["shots"] for l in s["lines"])
        print(f"Tag {tag}{v}: {ep['total']:.1f}s  {wc} Woerter")
