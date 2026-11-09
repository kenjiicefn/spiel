# -*- coding: utf-8 -*-
import os, re, sys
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
    if k == "note": return "Zettel: " + " ".join(o["text"])
    if k == "math": return "Rechen-Karte: " + " | ".join(r[0] for r in o["rows"])
    if k == "chat": return "Chat-Fenster " + o["title"]
    if k == "poll": return f"Umfrage-Karte: A {o['a'][0]} {o['a'][1]}% / B {o['b'][0]} {o['b'][1]}%"
    if k == "choice": return f"A/B-End-Card: {o['q']}  A={o['a'][0]}  B={o['b'][0]}"
    if k == "rule": return "Regel-Karte: 1 LIKE = 1 €, 1 FOLLOWER = 5 €"
    if k == "konto_pop": return f"Konto-Pop {o['text']}"
    return k


def episode_docs(tag, variant):
    ep = timeline.build(tag, variant)
    d = os.path.join(ROOT, f"tag-{tag:02d}")
    suf = f"-{variant}" if tag > 1 else ""
    # script.md
    out = [f"# {story.SERIES} – Tag {tag}: {ep['title']}" + (f" (Variante {variant})" if tag > 1 else ""),
           f"\nGeschätzte Länge: **{ep['total']:.0f} s** (wird in Phase B mit echtem Audio exakt)\n",
           f"HUD-Start: Konto {ep['hud0']['konto']:.2f} €, Rauswurf {ep['hud0']['rw']} %\n"]
    for sh in ep["shots"]:
        out.append(f"\n## {mmss(sh['t0'])} · Shot `{sh['id']}` · Hintergrund: {sh['bg']}")
        ch = sh.get("char")
        out.append(f"- Max: {ch['pose']} / {ch['face']}" + (f" / Prop: {ch['prop']}" if ch.get('prop') else "") if ch else "- (kein Max, Vollbild-Karte)")
        h = sh["hud"]
        out.append(f"- HUD: Konto {h['konto']:.2f} €, Rauswurf {h['rw']} %")
        for (te, hv) in sh.get("hud_events", []):
            out.append(f"  - +{te:.1f}s HUD-Änderung: {hv}")
        if sh.get("slam"):
            out.append(f"- Titel-Slam: {' '.join(sh['slam'])}")
        for o in sh.get("ov", []):
            out.append(f"- +{o['t']:.1f}s Einblendung: {ov_desc(o)}")
        for ln in sh["lines"]:
            out.append(f"- **{ln['who'].upper()}** ({mmss(sh['t0'] + ln['t0'])}): {ln['say']}")
            out.append(f"  - Untertitel: {ln['cap'].replace('*', '')}")
        for (te, s) in sh.get("sfx", []):
            out.append(f"- SFX {mmss(sh['t0'] + te)}: {s}")
    w(os.path.join(d, f"script{suf}.md"), "\n".join(out) + "\n")

    # ElevenLabs-Texte pro Sprecher
    by = {}
    for sh in ep["shots"]:
        for ln in sh["lines"]:
            key = story.VOICES[ln["who"]][0]
            by.setdefault(key, []).append(ln)
    for key, lines in by.items():
        if key == "neben":
            body = "\n\n".join(f"{story.VOICES[l['who']][1].split(':')[0].upper()}: {l['say']}" if False else l["say"] for l in lines)
            # Nebenrollen einzeln, mit Rollenhinweis als Kommentar-Datei
            txt = "\n\n".join(f"# {story.VOICES[l['who']][1]}\n{l['say']}" for l in lines)
            w(os.path.join(d, "elevenlabs", f"neben{suf}.txt"),
              "# NEBENROLLEN – jede Zeile separat generieren (Zeilen mit # nicht einsprechen lassen)\n\n" + txt + "\n")
        else:
            w(os.path.join(d, "elevenlabs", f"{key}{suf}.txt"), "\n\n".join(l["say"] for l in lines) + "\n")

    # SFX
    sf = ["# SFX-Prompts für ElevenLabs Sound Effects (Zeit = Start im Video)\n"]
    for sh in ep["shots"]:
        for (te, s) in sh.get("sfx", []):
            sf.append(f"{mmss(sh['t0'] + te)}  |  {s}")
    sf.append("\n# MUSIKBETT (durchgehend, leise unter der Stimme, -22 dB):")
    sf.append("Upbeat Comedy-Underscore, Lo-Fi-Beat, Pizzicato-Streicher, leicht nervös, 100 BPM, Loop, ohne Gesang")
    w(os.path.join(d, f"sfx{suf}.txt"), "\n".join(sf) + "\n")

    # Caption
    w(os.path.join(d, f"caption{suf}.txt"),
      f"CAPTION:\n{ep['caption']}\n\nHASHTAGS:\n{ep['tags']}\n\nANGEPINNTER KOMMENTAR:\n{ep['pinned']}\n")


def main():
    for tag, v in story.JOBS:
        episode_docs(tag, v)
    print("docs ok")


if __name__ == "__main__":
    main()
