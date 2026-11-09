# -*- coding: utf-8 -*-
"""Zahlen -> gesprochenes Deutsch (fuer ElevenLabs-Texte) und Untertitel-Format."""

_ONES = ["null", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn",
         "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"]
_TENS = {2: "zwanzig", 3: "dreißig", 4: "vierzig", 5: "fünfzig", 6: "sechzig", 7: "siebzig", 8: "achtzig", 9: "neunzig"}


def num_de(n, final=False):
    """0..999.999. final=True -> 'eins' statt 'ein' am Wortende."""
    n = int(n)
    if n < 20:
        return "eins" if (n == 1 and final) else _ONES[n]
    if n < 100:
        t, u = divmod(n, 10)
        return _TENS[t] if u == 0 else f"{_ONES[u]}und{_TENS[t]}"
    if n < 1000:
        h, r = divmod(n, 100)
        return f"{_ONES[h]}hundert" + ("" if r == 0 else num_de(r, final))
    th, r = divmod(n, 1000)
    return f"{num_de(th)}tausend" + ("" if r == 0 else num_de(r, final))


def eur_words(x):
    """15.47 -> 'fünfzehn Euro siebenundvierzig'; 66.0 -> 'sechsundsechzig Euro'"""
    cents = int(round(x * 100))
    e, c = divmod(abs(cents), 100)
    s = f"{num_de(e)} Euro"
    if c:
        s += " " + num_de(c, True)
    return s


def eur_cap(x):
    """15.47 -> '15,47 €' (Untertitel)"""
    cents = int(round(x * 100))
    e, c = divmod(abs(cents), 100)
    return f"{e:,}".replace(",", ".") + (f",{c:02d}" if c else "") + " €"


if __name__ == "__main__":
    for v in (15.47, 66, 81.47, 111.47, 284, 288.53, 395.47, 1.0, 101.01):
        print(v, "|", eur_words(v), "|", eur_cap(v))
