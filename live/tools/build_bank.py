# -*- coding: utf-8 -*-
"""Schneidet die Rohaufnahmen (ElevenLabs, ganze Satzbank) in einzelne Satz-Clips: public/clips/<voice>_<kategorie>_<nr>.mp3
und schreibt public/clips/lines.json. Grenzen kommen aus proj/src/autoalign.py (Pausen + Textlaenge), Pruefung per Whisper (sherpa-onnx)."""
import difflib, glob, json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "..", "proj", "src")))
import autoalign  # noqa: E402

RAW = os.path.join(HERE, "raw")
OUT = os.path.abspath(os.path.join(HERE, "..", "public", "clips"))
os.makedirs(OUT, exist_ok=True)
src = json.load(open(os.path.join(HERE, "lines.src.json"), encoding="utf-8"))
order = {**json.load(open(os.path.join(RAW, "order.json"))), **json.load(open(os.path.join(RAW, "order_mama.json")))}
voices = {"max1": "max", "max2": "max", "mama": "mama"}

rec = None
try:
    import sherpa_onnx
    d = glob.glob("/tmp/claude-0/*/*/scratchpad/m/sherpa-onnx-whisper-small/")[0]
    rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=d + "small-encoder.int8.onnx", decoder=d + "small-decoder.int8.onnx",
                                                      tokens=d + "small-tokens.txt", language="de", task="transcribe", num_threads=4)
except Exception as e:
    print("Whisper nicht verfuegbar:", e)


def norm(t):
    t = t.lower().replace("ß", "ss")
    return re.sub(r"[^a-zäöü0-9 ]", "", re.sub(r"\[[^\]]*\]", "", t)).strip()


bank, report = {}, []
for raw, voice in voices.items():
    mp3 = os.path.join(RAW, raw + ".mp3")
    rng, lines = autoalign.align(mp3, os.path.join(RAW, raw + ".txt"))
    x = autoalign.load(mp3)
    for (a, b), (cat, i) in zip(rng, order[raw]):
        text = re.sub(r"\[[^\]]*\]", "", src[voice][cat][i]).strip()
        t0, t1 = max(0, a - 0.06), b + 0.12
        fn = f"{voice}_{cat}_{i}.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t0:.3f}", "-to", f"{t1:.3f}", "-i", mp3, "-af",
                        "afade=t=in:d=0.02,afade=t=out:st=%.3f:d=0.08" % (t1 - t0 - 0.08), "-ac", "1", "-b:a", "96k", os.path.join(OUT, fn)], check=True)
        sim = None
        if rec:
            s = rec.create_stream(); s.accept_waveform(autoalign.SR, x[int(t0 * autoalign.SR):int(t1 * autoalign.SR)]); rec.decode_stream(s)
            sim = difflib.SequenceMatcher(None, norm(text), norm(s.result.text)).ratio()
            report.append((sim, fn, text, s.result.text))
        bank.setdefault(cat, []).append({"file": fn, "text": text, "voice": voice, "dur": round(t1 - t0, 2)})
json.dump(bank, open(os.path.join(OUT, "lines.json"), "w"), ensure_ascii=False, indent=1)
bad = [r for r in report if r[0] < 0.72]
print("Clips:", sum(len(v) for v in bank.values()), "| unsichere Zuordnung (<0.72):", len(bad))
for sim, fn, text, got in sorted(report)[:25]:
    print(f"{sim:4.2f} {fn:28s} {text[:42]:42s} | {got[:42]}")
