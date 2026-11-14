# -*- coding: utf-8 -*-
"""Sprachaufnahme per ElevenLabs API (mit Zeitstempeln). Eine Variante pro Zeile, bestehende Dateien werden nicht neu erzeugt."""
import os, sys, json, base64, requests
sys.path.insert(0, os.path.dirname(__file__))
import lines

AUDIO = os.path.join(os.path.dirname(__file__), "..", "tag-01", "audio")


def gen(lid, who, text):
    mp3 = os.path.join(AUDIO, lid + ".mp3")
    js = os.path.join(AUDIO, lid + ".json")
    if os.path.exists(mp3) and os.path.exists(js):
        return False
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{lines.VOICES[who]}/with-timestamps?output_format=mp3_44100_128"
    r = requests.post(url, json={"text": text, "model_id": lines.MODEL}, timeout=180)
    if r.status_code != 200:
        raise SystemExit(f"{lid}: HTTP {r.status_code} {r.text[:300]}")
    d = r.json()
    open(mp3, "wb").write(base64.b64decode(d["audio_base64"]))
    json.dump(d.get("alignment") or d.get("normalized_alignment"), open(js, "w"))
    return True


if __name__ == "__main__":
    os.makedirs(AUDIO, exist_ok=True)
    only = sys.argv[1:]
    for lid, who, text, cap in lines.LINES:
        if only and lid not in only:
            continue
        print(lid, who, len(text), "neu" if gen(lid, who, text) else "vorhanden", flush=True)
