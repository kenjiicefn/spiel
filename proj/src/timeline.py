# -*- coding: utf-8 -*-
import re
import story
from capalign import token_times

WPS = 2.75      # Sprechtempo (Woerter/Sekunde) fuer die Schaetzung
LEAD = 0.25
GAP = 0.18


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
    gap, lead = ep.get("gap", GAP), ep.get("lead", LEAD)
    for sh in ep["shots"]:
        cur = sh.get("lead", lead)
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
            cur += ln["d"] + gap
        def res(x):
            if isinstance(x, str):
                m = re.match(r"l(\d+)(?:#(\d+))?(?:([+-][\d.]+))?$", x)
                i = min(int(m.group(1)), len(sh["lines"]) - 1)
                ln_ = sh["lines"][i]
                base = ln_["t0"]
                if m.group(2) is not None:
                    st_, _ = token_times(ln_)
                    base += st_[min(int(m.group(2)), len(st_) - 1)]
                return base + float(m.group(3) or 0)
            return x
        for o in sh.get("ov", []):
            o["t"] = res(o["t"])
            if "at" in o:
                o["at"] = [res(x) for x in o["at"]]
            if "until" in o:
                o["until"] = res(o["until"])
        sh["hud_events"] = [(res(te), v) for (te, v) in sh.get("hud_events", [])]
        sh["sfx"] = [(res(te), d) for (te, d) in sh.get("sfx", [])]
        sh["char_at"] = [(res(te), v) for (te, v) in sh.get("char_at", [])]
        need = cur + sh.get("hold", 0)
        for o in sh.get("ov", []):
            need = max(need, o.get("t", 0) + (1.6 if o["kind"] in ("konto_pop", "stamp") else 2.0))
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
