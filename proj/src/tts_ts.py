# -*- coding: utf-8 -*-
"""Stimmen per ElevenLabs mit Zeitstempeln: python3 src/tts_ts.py <tag>. Kostet Guthaben: NUR nach Ja des Nutzers.
Liest tag-XX/elevenlabs/lines.json, schreibt audio/<sprecher>.mp3, align-A.json und <sprecher>-words.json (exakte Wortzeiten).
Vorhandene MP3 werden nie neu erzeugt. Schluessel setzt der Proxy ein."""
import base64, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tag = int(sys.argv[1]); d = f"{ROOT}/tag-{tag:02d}"
V = json.load(open(f"{ROOT}/voices.json", encoding="utf-8"))
L = json.load(open(f"{d}/elevenlabs/lines.json", encoding="utf-8")); L.pop("_drop", None)
align = {}
ONLY = sys.argv[2:]
for spk, lines in L.items():
    if ONLY and spk not in ONLY: continue
    raw = f"{d}/elevenlabs/{spk}-raw.json"; txt = "\n\n".join(lines)
    if not os.path.exists(raw):
        body = json.dumps({"text": txt, "model_id": V["model"]})
        p = subprocess.run(["curl", "-sS", "-m", "300", "-X", "POST", "-H", "Content-Type: application/json", "-d", body,
             f"https://api.elevenlabs.io/v1/text-to-speech/{V['voices'][spk]['voice_id']}/with-timestamps?output_format=mp3_44100_128"], capture_output=True, text=True)
        j = json.loads(p.stdout)
        if "audio_base64" not in j:
            sys.exit(f"{spk}: {p.stdout[:400]}")
        open(f"{d}/audio/{spk}.mp3", "wb").write(base64.b64decode(j.pop("audio_base64")))
        json.dump(j, open(raw, "w"))
        print(spk, len(txt), "Zeichen")
    a = json.load(open(raw))["alignment"]
    ch, st, en = a["characters"], a["character_start_times_seconds"], a["character_end_times_seconds"]
    s = "".join(ch); assert s == txt, (spk, s[:80])
    pos, rng, words = 0, [], []
    for ln in lines:
        b = s.index(ln, pos); pos = b + len(ln); ws = []
        blank = re.sub(r"\[[^\]]*\]", lambda m: " " * len(m.group(0)), ln)
        for m in re.finditer(r"\S+", blank):
            ws.append([m.group(0), st[b + m.start()], en[b + m.end() - 1]])
        rng.append([ws[0][1], ws[-1][2]]); words += ws
    align[spk] = rng
    json.dump(words, open(f"{d}/audio/{spk}-words.json", "w"), ensure_ascii=False)
json.dump(align, open(f"{d}/audio/align-A.json", "w"), indent=1)
if not ONLY:
    import cutfix
    cutfix.main(tag)      # Pflicht: Schnitte an echte Pausen legen
