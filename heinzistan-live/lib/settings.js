// Einstellungen aus dem Control Panel (http://localhost:3000/panel.html).
// Standard = Werte aus config.json. Geändertes wird in data/settings.json gespeichert
// und beim nächsten Start wieder geladen. Alles wird geprüft und begrenzt.

const num = (v, def, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def; };
const bool = (v, def) => (typeof v === 'boolean' ? v : def);
const text = (v, def, max) => (typeof v === 'string' ? v.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, max) : def);

export function defaultSettings(cfg) {
  const [pMin, pMax] = cfg.sprache?.dauerredenPauseSek || [7, 14];
  return {
    ablauf: {
      pauseSek: cfg.ablauf.pauseSek, ansageSek: cfg.ablauf.ansageSek, abstimmungSek: cfg.ablauf.abstimmungSek, ergebnisSek: cfg.ablauf.ergebnisSek,
      stimmenModus: cfg.ablauf.stimmenModus || 'last', autoAbstimmung: true,
    },
    sprache: { dauerreden: true, pauseMin: pMin, pauseMax: pMax, lautstaerke: cfg.sprache?.lautstaerke ?? 1 },
    laufband: (cfg.laufband || []).slice(),
    laufbandWechselSek: cfg.laufbandWechselSek ?? 8,
    geschenk: {
      dankAbklingSek: cfg.geschenk?.dankAbklingSek ?? 15,
      grosserDank: false,      // großes Banner statt kleinem Hinweis
      nameZeigen: false,       // Name des Geschenks beim Dank zeigen
      bonusSpielgeld: cfg.geschenk?.bonusSpielgeld ?? 0, // fester Spielgeld-Betrag je Geschenk im Konto (0 = aus), unabhängig vom Wert
      baupunkte: 0,            // Baupunkte fürs Haus je Dank (0 = aus)
      hinweisAlleMin: 0,       // Geschenk-Hinweis alle X Minuten (0 = aus, mindestens 3)
      hinweisText: 'Danke fürs Unterstützen!',
      hinweisUnterzeile: 'Geschenke sind freiwillig 💚',
      hinweisNurBeiChat: true, // nur zeigen, wenn im Chat gerade etwas los ist
    },
  };
}

/** Eingabe (vom Panel oder aus der Datei) prüfen; Fehlendes kommt aus def. */
export function sanitizeSettings(input, def) {
  const i = input && typeof input === 'object' ? input : {};
  const a = i.ablauf || {}, s = i.sprache || {}, g = i.geschenk || {};
  const pauseMin = num(s.pauseMin, def.sprache.pauseMin, 3, 600);
  const hin = num(g.hinweisAlleMin, def.geschenk.hinweisAlleMin, 0, 120);
  return {
    ablauf: {
      pauseSek: Math.round(num(a.pauseSek, def.ablauf.pauseSek, 10, 1800)),
      ansageSek: Math.round(num(a.ansageSek, def.ablauf.ansageSek, 5, 120)),
      abstimmungSek: Math.round(num(a.abstimmungSek, def.ablauf.abstimmungSek, 15, 600)),
      ergebnisSek: Math.round(num(a.ergebnisSek, def.ablauf.ergebnisSek, 5, 120)),
      stimmenModus: a.stimmenModus === 'first' || a.stimmenModus === 'last' ? a.stimmenModus : def.ablauf.stimmenModus,
      autoAbstimmung: bool(a.autoAbstimmung, def.ablauf.autoAbstimmung),
    },
    sprache: {
      dauerreden: bool(s.dauerreden, def.sprache.dauerreden),
      pauseMin,
      pauseMax: Math.max(pauseMin, num(s.pauseMax, def.sprache.pauseMax, 3, 900)),
      lautstaerke: num(s.lautstaerke, def.sprache.lautstaerke, 0, 1),
    },
    laufband: Array.isArray(i.laufband) ? i.laufband.map(t => text(t, '', 70)).filter(Boolean).slice(0, 20) : def.laufband.slice(),
    laufbandWechselSek: Math.round(num(i.laufbandWechselSek, def.laufbandWechselSek, 4, 120)),
    geschenk: {
      dankAbklingSek: Math.round(num(g.dankAbklingSek, def.geschenk.dankAbklingSek, 0, 600)),
      grosserDank: bool(g.grosserDank, def.geschenk.grosserDank),
      nameZeigen: bool(g.nameZeigen, def.geschenk.nameZeigen),
      bonusSpielgeld: Math.round(num(g.bonusSpielgeld, def.geschenk.bonusSpielgeld, 0, 1000)),
      baupunkte: Math.round(num(g.baupunkte, def.geschenk.baupunkte, 0, 50)),
      // Nie öfter als alle 3 Minuten: eine Dauerschleife ist genau das, was TikTok „mechanisch“ nennt
      hinweisAlleMin: hin > 0 ? Math.max(3, Math.round(hin)) : 0,
      hinweisText: text(g.hinweisText, def.geschenk.hinweisText, 26) || def.geschenk.hinweisText,
      hinweisUnterzeile: text(g.hinweisUnterzeile, def.geschenk.hinweisUnterzeile, 60),
      hinweisNurBeiChat: bool(g.hinweisNurBeiChat, def.geschenk.hinweisNurBeiChat),
    },
  };
}

const GIFT_WORDS = /geschenk|schenk|rose\b|münze|\bspende|diamant|gift/i;

/** Einschätzung fürs Panel: wie sehr sieht die Einstellung nach „Betteln um Geschenke“ aus? */
export function riskOf(s) {
  const why = []; let p = 0;
  const g = s.geschenk;
  if (g.hinweisAlleMin > 0) { p += g.hinweisAlleMin < 10 ? 3 : 2; why.push(`Geschenk-Hinweis alle ${g.hinweisAlleMin} Min (automatisch wiederholt)`); }
  if (g.hinweisAlleMin > 0 && !g.hinweisNurBeiChat) { p += 1; why.push('Hinweis läuft auch, wenn im Chat nichts los ist'); }
  if (g.baupunkte > 0) { p += 3; why.push('Geschenk lässt das Haus wachsen (Gegenleistung)'); }
  if (g.bonusSpielgeld > 0) { p += 2; why.push('Geschenk bringt Spielgeld (Gegenleistung)'); }
  if (g.grosserDank) { p += 1; why.push('Großes Dank-Banner'); }
  if (g.nameZeigen) { p += 1; why.push('Name des Geschenks wird gezeigt'); }
  const bad = s.laufband.filter(t => GIFT_WORDS.test(t));
  if (bad.length) { p += 3; why.push(`Laufband nennt Geschenke (${bad.length} Zeile${bad.length > 1 ? 'n' : ''}, läuft in Dauerschleife)`); }
  // Hinweis ohne Punkte: hat nichts mit Geschenken zu tun, kann aber als „nicht interaktiv“ gelten
  if (s.sprache.dauerreden && s.sprache.pauseMin < 10) why.push('Hinweis: Präsident redet fast ohne Pause (kann als nicht interaktiv gelten) – längere Pause einstellen oder selbst mitreden');
  return { punkte: p, stufe: p === 0 ? 'niedrig' : p <= 3 ? 'mittel' : 'hoch', gruende: why };
}
