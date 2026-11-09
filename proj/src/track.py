# -*- coding: utf-8 -*-
"""Tracking der echten TikTok-Zahlen (Likes pro Video, Follower des Accounts) -> community.json.

  python src/track.py                      alle bekannten Videos + Follower neu abfragen
  python src/track.py --add 3 <video-url>  Video von Tag 3 eintragen (und abfragen)
  python src/track.py --lock 2             Zahlen fuer Tag 2 einfrieren (nach dem Upload von Tag 2)
  python src/track.py --set 1 40 12        Notfall: Likes(Tag-1-Video)=40, Follower gesamt=12 von Hand

Bonus fuer Tag N = Likes des Videos N-1  +  5 x (Follower gesamt - bereits ausgezahlte Follower).
Ist fuer Tag N ein Eintrag in "locked" gesetzt, bleiben seine Zahlen fest.
"""
import json
import os
import re
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE = os.path.join(ROOT, "community.json")
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/124.0 Safari/537.36")


def load():
    with open(FILE, encoding="utf-8") as f:
        return json.load(f)


def save(d):
    with open(FILE, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)


def _page(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "de-DE,de;q=0.9"})
    html = urllib.request.urlopen(req, timeout=30).read().decode("utf8", "replace")
    m = re.search(r'id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        raise RuntimeError("TikTok-Seite ohne Daten (evtl. blockiert) - mit --set von Hand eintragen.")
    return html, json.loads(m.group(1))["__DEFAULT_SCOPE__"]


def fetch_video(url):
    _, d = _page(url)
    it = d["webapp.video-detail"]["itemInfo"]["itemStruct"]
    return int(it["stats"]["diggCount"]), int(it["stats"]["playCount"]), int(it["authorStats"]["followerCount"])


def fetch_followers(account):
    _, d = _page(f"https://www.tiktok.com/@{account}")
    return int(d["webapp.user-detail"]["userInfo"]["stats"]["followerCount"])


def fetch_btc():
    """Aktueller Bitcoin-Kurs in EUR (CoinGecko, Kraken als Reserve)."""
    for u, f in (("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur", lambda j: j["bitcoin"]["eur"]),
                 ("https://api.kraken.com/0/public/Ticker?pair=XBTEUR", lambda j: float(j["result"]["XXBTZEUR"]["c"][0]))):
        try:
            req = urllib.request.Request(u, headers={"User-Agent": UA})
            return int(round(f(json.loads(urllib.request.urlopen(req, timeout=20).read().decode()))))
        except Exception:
            continue
    return None


def refresh(d):
    if "bitcoin" in d:
        k = fetch_btc()
        if k:
            d["bitcoin"]["kurs_eur"] = k
            d["bitcoin"]["stand"] = "gemessen " + time.strftime("%Y-%m-%d %H:%M")
    for tag, v in d["videos"].items():
        if tag in d["locked"]:
            continue
        lk, pl, fo = fetch_video(v["url"])
        v["likes"], v["plays"] = lk, pl
        d["followers_total"] = fo
    d["stand"] = "gemessen " + time.strftime("%Y-%m-%d %H:%M")
    return d


def payout(d, tag):
    """(likes, followers, bonus) fuer den Start von Tag `tag`."""
    if str(tag) in d["locked"]:
        x = d["locked"][str(tag)]
        return x["likes"], x["followers"], x["likes"] + 5 * x["followers"]
    likes = d["videos"].get(str(tag - 1), {}).get("likes", 0)
    paid = sum(x["followers"] for t, x in d["locked"].items() if int(t) < tag)
    fol = max(0, d["followers_total"] - paid)
    return likes, fol, likes + 5 * fol


def main():
    a = sys.argv[1:]
    d = load()
    if a[:1] == ["--add"]:
        d["videos"][a[1]] = {"url": a[2], "likes": 0, "plays": 0}
        d = refresh(d)
    elif a[:1] == ["--lock"]:
        t = int(a[1])
        lk, fo, _ = payout(d, t)
        d["locked"][str(t)] = {"likes": lk, "followers": fo}
    elif a[:1] == ["--set"]:
        d["videos"].setdefault(a[1], {"url": "", "likes": 0, "plays": 0})["likes"] = int(a[2])
        d["followers_total"] = int(a[3])
        d["stand"] = "von Hand gesetzt " + time.strftime("%Y-%m-%d %H:%M")
    else:
        d = refresh(d)
    save(d)
    for t in sorted({int(k) + 1 for k in d["videos"]}):
        lk, fo, b = payout(d, t)
        lock = "  [eingefroren]" if str(t) in d["locked"] else ""
        print(f"Tag {t}: {lk} Likes + {fo} Follower -> +{b} EUR fuer Max{lock}")
    print(f"Stand: {d['stand']}")


if __name__ == "__main__":
    main()
