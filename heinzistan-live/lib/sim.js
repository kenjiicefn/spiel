// Simulator: erfundene Zuschauer, Chat, Geschenke, Follows, Likes – ohne TikTok.
import { EventEmitter } from 'node:events';

const NAMES = ['Lena', 'Ali_99', 'Max der Große', 'xX_Kevin_Xx', 'Sophie🌸', 'Tayler', 'Mia', 'Jonas', 'Elif', 'Ben',
  'Döner_Fan_2010', 'Paula', 'Noah', 'Emma', 'Luca', 'Hannah', 'Finn', 'Lina', 'Elias', 'Mila', 'Aylin', 'Juri',
  'Greta', 'Navid', 'Maik', 'Fabian', 'Markus', 'Shadow', 'DaMil_26', 'Lie', 'Sherman', 'SuperLangerNameDerNichtPasst123',
  '🔥🔥🔥', 'Oma Gertrud', 'Heinz-Fan', 'Batheinz Jr.', 'Kassenwart', 'Ronja', 'Theo', 'Ida'];
const CHAT = ['a', 'B', 'b!', 'Option a', '1', '2', '🔥 A 🔥', 'ich nehme B', 'definitiv A!!', 'a oder b?', '​b​', 'bbb', 'verhandeln', 'hallo', 'Döner!!', 'wer ist der verräter', 'lol', 'Heinzistan 💚', 'moin', 'don sero raus', 'A', 'a'];

export class Simulator extends EventEmitter {
  constructor(rng = Math.random) { super(); this.rng = rng; this.timer = null; this.users = []; this.speed = 1; }
  pick(a) { return a[Math.floor(this.rng() * a.length)]; }
  user() {
    if (this.users.length < 8 || this.rng() < 0.25) {
      const n = this.pick(NAMES) + (this.rng() < .5 ? '' : Math.floor(this.rng() * 99));
      const u = { id: 'sim' + Math.floor(this.rng() * 1e9), name: n };
      this.users.push(u);
      return u;
    }
    return this.pick(this.users);
  }
  step() {
    const r = this.rng();
    const u = this.user();
    if (r < 0.40) this.emit('chat', { user: u, text: this.pick(CHAT) });
    else if (r < 0.55) this.emit('like', { user: u, count: 1 + Math.floor(this.rng() * 15) });
    else if (r < 0.68) this.emit('join', { user: u });
    else if (r < 0.80) this.emit('follow', { user: u });
    else if (r < 0.84) this.emit('share', { user: u });
    else {
      this.emit('gift', { user: u, name: 'Rose' });
    }
  }
  start(perSec = 1.5) {
    this.stop();
    this.timer = setInterval(() => { const n = Math.random() < (perSec % 1) ? Math.ceil(perSec) : Math.floor(perSec); for (let i = 0; i < n; i++) this.step(); }, 1000);
    this.emit('status', { state: 'simulator', text: 'Simulator läuft (erfundene Zuschauer)' });
  }
  stop() { clearInterval(this.timer); this.timer = null; }
}
