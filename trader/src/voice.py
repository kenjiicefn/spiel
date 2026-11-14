# -*- coding: utf-8 -*-
"""Sprachaufnahme per ElevenLabs API (mit Zeitstempeln). Eine Variante pro Zeile, bestehende Dateien werden nicht neu erzeugt."""
import os, sys, json, base64, requests
sys.path.insert(0, os.path.dirname(__file__))
import daymod
from voices import VOICES, MODEL

AUDIO = os.path.join(daymod.ROOT, "audio")


def gen(lid, who, text):
    mp3 = os.path.join(AUDIO, lid + ".mp3")
    js = os.path.join(AUDIO, lid + ".json")
    if os.path.exists(mp3) and os.path.exists(js):
        return False
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICES[who]}/with-timestamps?output_format=mp3_44100_128"
    r = requests.post(url, json={"text": text, "model_id": MODEL}, timeout=180)
    if r.status_code != 200:
        raise SystemExit(f"{lid}: HTTP {r.status_code} {r.text[:300]}")
    d = r.json()
    open(mp3, "wb").write(base64.b64decode(d["audio_base64"]))
    json.dump(d.get("alignment") or d.get("normalized_alignment"), open(js, "w"))
    return True


if __name__ == "__main__":
    os.makedirs(AUDIO, exist_ok=True)
    only = sys.argv[1:]
    for lid, who, text, cap in daymod.DAY.LINES:
        if only and lid not in only:
            continue
        print(lid, who, len(text), "neu" if gen(lid, who, text) else "vorhanden", flush=True)
