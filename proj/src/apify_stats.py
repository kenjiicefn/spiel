# -*- coding: utf-8 -*-
"""Echte TikTok-Zahlen per Apify holen (Follower, Aufrufe, Likes, Shares, Kommentare je Video).

  python src/apify_stats.py [account] [--force]   (Standard: obdachlosodermillion; max. 1 Abruf je 6 h)

NUR AUF KOMMANDO DES NUTZERS AUSFUEHREN (Nutzungslimit). Nutzt den Apify-Task 'obdachlosodermillion'
(clockworks/tiktok-scraper; Fallback: Actor direkt) ueber die Apify-API (api.apify.com; der API-Token liegt als
Netzwerk-Secret im Cloud-Environment, es ist kein Token im Code). Schreibt community.json:
  followers_total, "stats": {Video-ID: {...}} und druckt eine Uebersicht.
"""
import json
import os
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE = os.path.join(ROOT, "community.json")


TASK_ID = "eObRk61acrWHiF172"      # Apify-Task "obdachlosodermillion" (clockworks/tiktok-scraper, Videos der letzten 24 h)


def fetch(account="obdachlosodermillion", n=12):
    """Bevorzugt der gespeicherte Apify-Task des Nutzers (eigene Einstellungen), sonst der Actor direkt."""
    p = subprocess.run(["curl", "-sS", "-m", "170", "-X", "POST",
                        f"https://api.apify.com/v2/actor-tasks/{TASK_ID}/run-sync-get-dataset-items?timeout=150"],
                       capture_output=True, text=True)
    try:
        items = json.loads(p.stdout)
        if isinstance(items, list):
            return items
    except ValueError:
        pass
    body = json.dumps({"profiles": [account], "resultsPerPage": n, "profileScrapeSections": ["videos"],
                       "profileSorting": "latest", "shouldDownloadVideos": False, "shouldDownloadCovers": False,
                       "shouldDownloadSubtitles": False})
    p = subprocess.run(["curl", "-sS", "-m", "170", "-X", "POST",
                        "https://api.apify.com/v2/acts/clockworks~tiktok-scraper/run-sync-get-dataset-items?timeout=150",
                        "-H", "Content-Type: application/json", "-d", body], capture_output=True, text=True)
    return json.loads(p.stdout)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    account = args[0] if args else "obdachlosodermillion"
    d = json.load(open(FILE, encoding="utf-8"))
    # Nutzungslimit schonen: hoechstens ein Abruf alle 6 Stunden, ausser mit --force
    st = d.get("stand", "")
    if "--force" not in sys.argv and st.startswith("Apify "):
        try:
            age_h = (time.time() - time.mktime(time.strptime(st[6:], "%Y-%m-%d %H:%M"))) / 3600
        except ValueError:
            age_h = 99
        if age_h < 6:
            print(f"Letzter Abruf vor {age_h:.1f} h ({st}). Nichts abgerufen (mit --force erzwingen).")
            for v in sorted(d.get("stats", {}).values(), key=lambda s: s["created"]):
                print(f"{v['created']}  {v['views']:>7} Aufrufe  {v['likes']:>5} Likes  {v['shares']:>5} Shares  {v['caption'][:48]}")
            print(f"Follower gesamt: {d.get('followers_total')}")
            return
    items = fetch(account)
    stats = {}
    fans = None
    for x in items:
        fans = (x.get("authorMeta") or {}).get("fans", fans)
        stats[str(x.get("id"))] = {
            "caption": (x.get("text") or "").split("#")[0].strip(), "created": (x.get("createTimeISO") or "")[:16],
            "views": x.get("playCount"), "likes": x.get("diggCount"), "shares": x.get("shareCount"),
            "comments": x.get("commentCount"), "url": x.get("webVideoUrl")}
    if fans is not None:
        d["followers_total"] = int(fans)
    d.setdefault("stats", {}).update(stats)          # aeltere Videos behalten
    stats = d["stats"]
    d["stand"] = "Apify " + time.strftime("%Y-%m-%d %H:%M")
    json.dump(d, open(FILE, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"Follower gesamt: {fans}")
    for v in sorted(stats.values(), key=lambda s: s["created"]):
        print(f"{v['created']}  {v['views']:>7} Aufrufe  {v['likes']:>5} Likes  {v['shares']:>5} Shares  {v['comments']:>4} Komm.  {v['caption'][:48]}")


if __name__ == "__main__":
    main()
