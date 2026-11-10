# -*- coding: utf-8 -*-
"""Erzeugt pro Folge: script.md, elevenlabs/max.txt, sfx.txt, caption.txt  + ELEVENLABS_ALLE_TEXTE.md"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import story, timeline

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def w(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def mmss(t):
    return f"{int(t // 60):02d}:{t % 60:04.1f}"


def ov_desc(o):
    k = o["kind"]
    m = {
        "tickets": lambda: "Dauerkarten: " + ", ".join(t for _, t in o["items"]),
        "banner": lambda: "Ultra-Fahne FCG ULTRAS",
        "stamp": lambda: "Stempel " + o.get("text", ""),
        "search": lambda: "Such-Karte: " + " / ".join(o["items"]),
        "profile": lambda: f"Profil-Karte: FC Grätsche, {o.get('fans')} Follower (1 Follow = 1 Fan)",
        "fans": lambda: f"Fan-Zähler {o['n0']} → {o['n1']}",
        "kasse": lambda: f"Kassen-Karte {o['v0']} € → {o['v1']} €",
        "tag": lambda: f"Namensschild: {o['name']} ({o['role']})",
        "signing": lambda: f"{o['label']}-Karte: {o['name']} · {o['price']}",
        "comment": lambda: f"Kommentar-Karte: „{o['text']}“",
        "score": lambda: f"Spielstand {o['min']}' FCG {o['hs']}:{o['as']} {o['away']}",
        "vs": lambda: f"{o['title']}: {o['home']} vs {o['away']}",
        "choice3": lambda: f"A/B/C-End-Card: {o['q']}",
        "chips": lambda: "Chips: " + " / ".join(o["items"]),
        "pass": lambda: f"Dauerkarte: {o.get('title')} {o.get('sub')}",
        "word": lambda: f"Torschrei-Slam: {o['text']}",
        "ball": lambda: "Ball fliegt Richtung Tor",
        "headline": lambda: "Headline: " + " ".join(t for t, _ in o["lines"]),
        "rule": lambda: "Regel-Karte: 1 LIKE = 1 €, 1 FOLLOWER = 5 € (für den Verein)",
        "math": lambda: "Rechen-Karte: " + " | ".join(r[0] for r in o["rows"]),
    }
    return m.get(k, lambda: k)()


def clean(s):
    import re
    return re.sub(r"\[[^\]]*\]", "", s).strip()


def episode_docs(tag, variant):
    ep = timeline.build(tag, variant)
    d = os.path.join(ROOT, f"tag-{tag:02d}")
    suf = f"-{variant}" if tag >= 2 else ""
    out = [f"# {story.SERIES} – Tag {tag}: {ep['title']}" + (f" (Variante {variant})" if tag >= 2 else ""),
           f"\nGeschätzte Länge: **{ep['total']:.0f} s** (wird in Phase B mit echtem Audio exakt)\n",
           f"HUD-Start: Fans {ep['hud0']['fans']}, Vereinskasse {ep['hud0']['kasse']} €\n"]
    for sh in ep["shots"]:
        out.append(f"\n## {mmss(sh['t0'])} · Shot `{sh['id']}` · Hintergrund: {sh['bg']}")
        ch = sh.get("char")
        out.append(f"- Max: {ch['pose']} / {ch['face']}" + (f" / Prop: {ch['prop']}" if ch.get('prop') else "") if ch else "- (Max nicht im Bild)")
        names = [a["n"] for a in sh.get("actors", []) if a["n"] != "goal"]
        if names:
            out.append("- Mannschaft im Bild: " + ", ".join(names))
        if sh.get("crowd"):
            out.append(f"- Tribüne gefüllt: {int(round(sh['crowd'].get('to', sh['crowd'].get('level', 0)) * 100))} %")
        for (te, hv) in sh.get("hud_events", []):
            out.append(f"  - +{te:.1f}s HUD-Änderung: {hv}")
        if sh.get("slam"):
            out.append(f"- Titel-Slam: {' '.join(sh['slam'])}")
        for o in sh.get("ov", []):
            out.append(f"- +{o['t']:.1f}s Einblendung: {ov_desc(o)}")
        for ln in sh["lines"]:
            out.append(f"- **MAX** ({mmss(sh['t0'] + ln['t0'])}): {ln['say']}")
            out.append(f"  - Untertitel: {ln['cap'].replace('*', '')}")
        for (te, s) in sh.get("sfx", []):
            out.append(f"- SFX {mmss(sh['t0'] + te)}: {s}")
    w(os.path.join(d, f"script{suf}.md"), "\n".join(out) + "\n")

    lines = [l for sh in ep["shots"] for l in sh["lines"]]
    w(os.path.join(d, "elevenlabs", f"max{suf}.txt"), "\n\n".join(l["say"] for l in lines) + "\n")

    sf = ["# SFX-Prompts für ElevenLabs Sound Effects (Zeit = Start im Video)\n"]
    for sh in ep["shots"]:
        for (te, s) in sh.get("sfx", []):
            sf.append(f"{mmss(sh['t0'] + te)}  |  {s}")
    sf.append("\n# MUSIKBETT (durchgehend, leise unter der Stimme, -22 dB):")
    sf.append("Upbeat Fußball-Comedy-Underscore, Stadion-Atmosphäre, Blasmusik-Tuba und Snare, leicht schief, 110 BPM, Loop, ohne Gesang")
    w(os.path.join(d, f"sfx{suf}.txt"), "\n".join(sf) + "\n")

    w(os.path.join(d, f"caption{suf}.txt"),
      f"CAPTION:\n{ep['caption']}\n\nHASHTAGS:\n{ep['tags']}\n\nANGEPINNTER KOMMENTAR:\n{ep['pinned']}\n")
    return ep, lines


def main():
    allx = ["# ELEVENLABS – ALLE TEXTE (eine Stimme: Max)\n",
            "Modell: **Eleven v3**. Pro Folge die ganze Datei einfügen (Zeilen durch Leerzeilen getrennt). Tags in [eckigen Klammern] sind Regieanweisungen.\n"]
    for tag, v in story.JOBS:
        ep, lines = episode_docs(tag, v)
        allx.append(f"\n---\n\n## TAG {tag}{'-' + v if tag >= 2 else ''}: {ep['title']}  (≈ {ep['total']:.0f} s)\n")
        allx.append("\n\n".join(l["say"] for l in lines))
    w(os.path.join(ROOT, "ELEVENLABS_ALLE_TEXTE.md"), "\n".join(allx) + "\n")
    print("docs ok")


if __name__ == "__main__":
    main()
