# -*- coding: utf-8 -*-
"""Echte TikTok-Zahlen per Apify holen (Follower, Aufrufe, Likes, Shares, Kommentare je Video).

  python src/apify_stats.py [account]     (Standard: obdachlosodermillion)

Nutzt den Apify-Actor clockworks/tiktok-scraper ueber die Apify-API (api.apify.com; der API-Token liegt als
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


def fetch(account="obdachlosodermillion", n=12):
    body = json.dumps({"profiles": [account], "resultsPerPage": n, "profileScrapeSections": ["videos"],
                       "profileSorting": "latest", "shouldDownloadVideos": False, "shouldDownloadCovers": False,
                       "shouldDownloadSubtitles": False})
    p = subprocess.run(["curl", "-sS", "-m", "170", "-X", "POST",
                        "https://api.apify.com/v2/acts/clockworks~tiktok-scraper/run-sync-get-dataset-items?timeout=150",
                        "-H", "Content-Type: application/json", "-d", body], capture_output=True, text=True)
    return json.loads(p.stdout)


def main():
    account = sys.argv[1] if len(sys.argv) > 1 else "obdachlosodermillion"
    items = fetch(account)
    d = json.load(open(FILE, encoding="utf-8"))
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
    d["stats"] = stats
    d["stand"] = "Apify " + time.strftime("%Y-%m-%d %H:%M")
    json.dump(d, open(FILE, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"Follower gesamt: {fans}")
    for v in sorted(stats.values(), key=lambda s: s["created"]):
        print(f"{v['created']}  {v['views']:>7} Aufrufe  {v['likes']:>5} Likes  {v['shares']:>5} Shares  {v['comments']:>4} Komm.  {v['caption'][:48]}")


if __name__ == "__main__":
    main()
