'use strict';
// Verbindungs-Pruefung: zeigt 60 Sekunden lang alles, was von TikTok ankommt. Starten: npm run check  (oder CHECK-TIKTOK.bat)
const cfg = require('../config.json');
const { TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector');
const opts = {};
if (process.env.SIGN_API_KEY) opts.signApiKey = process.env.SIGN_API_KEY;
console.log('Node', process.version, '· Account:', cfg.tiktokUsername, '· Euler-Key:', process.env.SIGN_API_KEY ? 'ja' : 'nein');
const conn = new TikTokLiveConnection(cfg.tiktokUsername, opts);
let n = { chat: 0, gift: 0, member: 0, like: 0, other: 0 };
const who = d => (d && d.user && (d.user.nickname || d.user.displayId || d.user.uniqueId)) || '?';
conn.on(WebcastEvent.CHAT, d => { n.chat++; console.log('CHAT  ', who(d) + ':', d.content ?? d.comment); });
conn.on(WebcastEvent.GIFT, d => { n.gift++; console.log('GIFT  ', who(d), (d.gift && d.gift.name) || (d.giftDetails && d.giftDetails.giftName), 'Diamanten:', d.gift && d.gift.diamondCount); });
conn.on(WebcastEvent.MEMBER, d => { n.member++; console.log('JOIN  ', who(d)); });
conn.on(WebcastEvent.LIKE, d => { n.like++; });
conn.on(WebcastEvent.ROOM_USER, d => console.log('ZUSCHAUER', d.viewerCount ?? d.totalUser ?? d.popularity));
const types = {};
conn.on(ControlEvent.DECODED_DATA, (t) => { types[t] = (types[t] || 0) + 1; });
conn.on(ControlEvent.CONNECTED, s => console.log('>>> VERBUNDEN. Raum-ID:', s && s.roomId));
conn.on(ControlEvent.DISCONNECTED, d => console.log('>>> GETRENNT', JSON.stringify(d)));
conn.on(ControlEvent.ERROR, e => console.log('>>> FEHLER:', e && (e.info || e.message || JSON.stringify(e))));
conn.connect().then(() => console.log('connect() ok. Schreib jetzt im Live-Chat etwas, es sollte oben als CHAT erscheinen.'))
  .catch(e => { console.log('>>> VERBINDUNG FEHLGESCHLAGEN:', e && e.message || e); if (e && e.exception) console.log('Ursache:', e.exception && e.exception.message || e.exception); if (e && e.stack) console.log(String(e.stack).split('\n').slice(0, 4).join('\n')); });
setTimeout(() => { console.log('\nZusammenfassung nach 60 s:', JSON.stringify(n), '\nAlle Ereignistypen:', JSON.stringify(types)); process.exit(0); }, 60000);
