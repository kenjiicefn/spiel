# -*- coding: utf-8 -*-
"""Schneidet Stille am Zeilenrand weg und beschleunigt leicht (Tonhoehe bleibt). python src/prep_audio.py 2 [tempo]"""
import os, sys, json, subprocess
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
tag = int(sys.argv[1]); tempo = float(sys.argv[2]) if len(sys.argv) > 2 else 1.12
A = os.path.join(ROOT, f"tag-{tag:02d}", "audio")
src = json.load(open(os.path.join(A, "align_roh.json" if os.path.exists(os.path.join(A, "align_roh.json")) else "align.json")))
json.dump(src, open(os.path.join(A, "align_roh.json"), "w"), ensure_ascii=False, indent=1)
os.makedirs(os.path.join(A, "prep"), exist_ok=True)
out = {}
for k, v in src.items():
    s0 = max(0.0, v["speech"][0] - 0.08); e0 = min(v["dur"], v["speech"][1] + 0.16)
    dst = os.path.join(A, "prep", v["file"])
    subprocess.run([FF, "-v", "error", "-y", "-i", os.path.join(A, v["file"]), "-ss", f"{s0:.3f}", "-to", f"{e0:.3f}",
                    "-af", f"atempo={tempo}", "-ac", "1", "-ar", "44100", "-q:a", "2", dst], check=True)
    d = (e0 - s0) / tempo
    out[k] = dict(file="prep/" + v["file"], who=v["who"], dur=round(d, 3),
                  speech=[round((v["speech"][0] - s0) / tempo, 3), round((v["speech"][1] - s0) / tempo, 3)], asr=v["asr"],
                  words_t=[[round((a - s0) / tempo, 3), round((b - s0) / tempo, 3), t] for a, b, t in v["words_t"]])
json.dump(out, open(os.path.join(A, "align.json"), "w"), ensure_ascii=False, indent=1)
print("Summe", round(sum(x["dur"] for x in out.values()), 1), "s")
