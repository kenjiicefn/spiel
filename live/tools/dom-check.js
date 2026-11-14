'use strict';
// Prueft das gerenderte DOM waehrend einer Simulation auf verbotene Woerter (Regel-Check im Browser).
// Aufruf: 1) PORT=3013 node server.js --sim   2) node tools/dom-check.js 7   (Minuten; braucht Playwright: npm i -D playwright)
// Ergebnis: tools/dom-check.result.json. Dank-Saetze nach einem Geschenk sind ausgenommen (erlaubt), alles andere darf kein Sperrwort und keinen Geschenk-Namen enthalten.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const rules = require('../rules.js');
const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'clips', 'lines.json'), 'utf8'));
const dank = new Set(rules.DANK_CATS.flatMap(c => (bank[c] || []).map(x => x.text.trim())));
const MINUTES = Number(process.argv[2] || 7), B = 'http://localhost:3013';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const page = await (await br.newContext({ viewport: { width: 1080, height: 1920 } })).newPage();
  await page.goto(B + '/overlay.html?panel=0');
  const seen = new Map(), hits = [], feat = { ticker: new Set(), help: new Set(), pop: new Set(), act: new Set(), thx: new Set(), bubbles: new Set() };
  const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < MINUTES * 60000) {
    const snap = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('#stage *')) {
        const own = [...el.childNodes].filter(c => c.nodeType === 3).map(c => c.nodeValue.trim()).filter(Boolean).join(' ');
        if (own) out.push({ id: el.id || el.className || el.tagName, t: own });
        for (const a of ['title', 'alt', 'aria-label', 'placeholder']) if (el.getAttribute && el.getAttribute(a)) out.push({ id: el.id + '@' + a, t: el.getAttribute(a) });
      }
      return { out, said: document.getElementById('said') && document.getElementById('said').textContent,
        ticker: document.getElementById('noticet').textContent, help: [...document.querySelectorAll('#slides .slide')].map(e => e.textContent), helpOn: !document.getElementById('help').classList.contains('off'),
        pop: document.getElementById('ptit') && document.getElementById('pop').classList.contains('on') ? document.getElementById('ptag').textContent + ' | ' + document.getElementById('ptit').textContent + ' | ' + document.getElementById('ptxt').textContent : '',
        act: document.getElementById('act').classList.contains('on') ? document.getElementById('atag').textContent + ' | ' + document.getElementById('atit').textContent : '',
        thx: document.getElementById('thx').classList.contains('on') ? document.getElementById('thx').textContent : '' };
    });
    n++;
    for (const e of snap.out) {
      const k = e.id + '|' + e.t; if (seen.has(k)) continue; seen.set(k, 1);
      if (e.id === 'said' && dank.has(e.t)) continue;               // erlaubter Dank-Satz nach einem Geschenk
      if (e.id === 'said' && /^@\S+: /.test(e.t) && dank.has(e.t.replace(/^@\S+: /, ''))) continue;
      const m = rules.find(e.t) || rules.findGamble(e.t) || (/\b(Rose|Löwe|Universum|Raumschiff|Diamant)/i.test(e.t) ? 'Geschenkname' : null);
      if (m) hits.push({ id: e.id, text: e.t.slice(0, 100), match: m });
    }
    snap.ticker && feat.ticker.add(snap.ticker); if (snap.helpOn) snap.help.forEach(h => feat.help.add(h)); snap.pop && feat.pop.add(snap.pop.split(' | ')[0]); snap.act && feat.act.add(snap.act.split(' | ')[0]); snap.thx && feat.thx.add(snap.thx.slice(0, 22)); snap.said && feat.bubbles.add(snap.said);
    await sleep(600);
  }
  const res = { minutes: MINUTES, samples: n, distinctTexts: seen.size, hits, ticker: [...feat.ticker], helpSlides: [...feat.help].length, pops: [...feat.pop], acts: [...feat.act], thx: [...feat.thx].slice(0, 12), bubbles: feat.bubbles.size };
  fs.writeFileSync(path.join(__dirname, 'dom-check.result.json'), JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1)); await br.close(); process.exit(res.hits.length ? 1 : 0);
})();
