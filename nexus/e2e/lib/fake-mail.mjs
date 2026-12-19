// Mini-IMAP-/SMTP-Server nur für Tests (kein echter Anbieter!). Unterstützt: IMAP LOGIN (inkl. Literal), STARTTLS (optional),
// EXAMINE/SELECT INBOX, UID SEARCH, UID FETCH (FLAGS, RFC822.SIZE, BODY.PEEK[], BODY.PEEK[HEADER]); SMTP EHLO, STARTTLS, AUTH PLAIN/LOGIN, MAIL/RCPT/DATA.
import net from "node:net";
import tls from "node:tls";

/** Verbindungs-Gerüst: Zeilen- bzw. Byte-Modus. */
function conn(sock, onLine) {
  const c = { sock, buf: Buffer.alloc(0), need: 0, onBytes: null, onLine };
  const pump = () => {
    for (;;) {
      if (c.need > 0) { if (c.buf.length < c.need) return; const b = c.buf.subarray(0, c.need); c.buf = c.buf.subarray(c.need); c.need = 0; const f = c.onBytes; c.onBytes = null; f(Buffer.from(b)); continue; }
      const i = c.buf.indexOf("\n"); if (i < 0) return;
      const line = c.buf.subarray(0, i).toString("utf8").replace(/\r$/, ""); c.buf = c.buf.subarray(i + 1); c.onLine(line);
    }
  };
  c.attach = (s) => { c.sock = s; s.on("data", (d) => { c.buf = Buffer.concat([c.buf, d]); pump(); }); s.on("error", () => {}); };
  c.read = (n, cb) => { c.need = n; c.onBytes = cb; pump(); };
  c.write = (s) => { if (!c.sock.destroyed) c.sock.write(s); };
  c.upgrade = (opts) => { const raw = c.sock; raw.removeAllListeners("data"); const t = new tls.TLSSocket(raw, { isServer: true, ...opts }); c.attach(t); };
  c.attach(sock);
  return c;
}

export async function startFakeMail(opts = {}) {
  const users = opts.users ?? { "test@example.test": "geheim" };
  const tlsOpts = opts.tls;            // { key, cert } → STARTTLS (und implizites TLS auf den *Tls-Ports)
  const state = { messages: [], uidValidity: opts.uidValidity ?? 1000, nextUid: 1, sent: [], logins: [], failedLogins: 0 };
  /** Mail in den Posteingang legen (raw = komplette RFC-822-Nachricht als String/Buffer). */
  const addMessage = (raw, flags = []) => { const b = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw).replace(/\r?\n/g, "\r\n")); const m = { uid: state.nextUid++, raw: b, flags }; state.messages.push(m); return m.uid; };

  // ------------------------------------------------------------ IMAP
  const imapHandler = (sock, implicitTls) => {
    let user = null, selected = false, tlsOn = !!implicitTls;
    const c = conn(sock, (line) => handle(line));
    c.write("* OK [CAPABILITY IMAP4rev1] fake ready\r\n");
    let pending = null;   // Literal-Fortsetzung für LOGIN
    const handle = (line) => {
      if (pending) { const p = pending; pending = null; return p(line); }
      const m = /^(\S+) (\S+)(?: (.*))?$/.exec(line); if (!m) return c.write("* BAD\r\n");
      const [, tag, cmdRaw, rest = ""] = m; const cmd = cmdRaw.toUpperCase();
      const ok = (t = "done") => c.write(`${tag} OK ${t}\r\n`);
      if (cmd === "CAPABILITY") { c.write(`* CAPABILITY IMAP4rev1${tlsOpts && !tlsOn ? " STARTTLS" : ""}\r\n`); return ok(); }
      if (cmd === "STARTTLS") { if (!tlsOpts || tlsOn) return c.write(`${tag} BAD no\r\n`); c.write(`${tag} OK begin TLS\r\n`); tlsOn = true; return c.upgrade(tlsOpts); }
      if (cmd === "NOOP") return ok();
      if (cmd === "LOGOUT") { c.write("* BYE\r\n"); ok(); return c.sock.end(); }
      if (cmd === "LOGIN") {
        const finish = (u, p) => { if (users[u] !== undefined && users[u] === p) { user = u; state.logins.push(u); ok("LOGIN completed"); } else { state.failedLogins++; c.write(`${tag} NO [AUTHENTICATIONFAILED] invalid credentials\r\n`); } };
        const collect = (text, acc) => {
          const rx = /\s*(?:"((?:[^"\\]|\\.)*)"|\{(\d+)\}\s*$|([^\s"{]+))/g; let tk;
          while ((tk = rx.exec(text)) && tk[0].length) {
            if (tk[2]) { c.write("+ go\r\n"); return c.read(Number(tk[2]), (b) => { acc.push(b.toString("utf8")); pending = (l) => collect(l, acc); }); }
            acc.push(tk[1] !== undefined ? tk[1].replace(/\\(.)/g, "$1") : tk[3]);
          }
          finish(acc[0], acc[1]);
        };
        return collect(rest, []);
      }
      if (!user) return c.write(`${tag} NO login first\r\n`);
      if (cmd === "SELECT" || cmd === "EXAMINE") {
        selected = true; c.write(`* ${state.messages.length} EXISTS\r\n* 0 RECENT\r\n* OK [UIDVALIDITY ${state.uidValidity}] ok\r\n* OK [UIDNEXT ${state.nextUid}] ok\r\n`); return c.write(`${tag} OK [READ-ONLY] ${cmd} done\r\n`);
      }
      if (!selected) return c.write(`${tag} NO select first\r\n`);
      if (cmd === "UID") {
        const sp = rest.indexOf(" "); const sub = rest.slice(0, sp).toUpperCase(); const args = rest.slice(sp + 1);
        if (sub === "SEARCH") {
          let uids = state.messages.map((x) => x.uid);
          const r = /^UID (\d+):\*$/i.exec(args);
          if (r) { const from = Number(r[1]); const hit = uids.filter((u) => u >= from); uids = hit.length ? hit : uids.slice(-1); }
          c.write(`* SEARCH ${uids.join(" ")}\r\n`); return ok("SEARCH completed");
        }
        if (sub === "FETCH") {
          const fm = /^(\S+) \((.*)\)$/.exec(args); if (!fm) return c.write(`${tag} BAD\r\n`);
          const want = new Set(); for (const p of fm[1].split(",")) { const [a, b] = p.split(":"); if (b) { for (const x of state.messages) if (x.uid >= Number(a) && (b === "*" || x.uid <= Number(b))) want.add(x.uid); } else want.add(Number(a)); }
          const items = fm[2].toUpperCase();
          state.messages.forEach((x, i) => {
            if (!want.has(x.uid)) return;
            let out = `* ${i + 1} FETCH (UID ${x.uid}`;
            if (items.includes("FLAGS")) out += ` FLAGS (${x.flags.join(" ")})`;
            if (items.includes("RFC822.SIZE")) out += ` RFC822.SIZE ${x.raw.length}`;
            const hdr = items.includes("BODY.PEEK[HEADER]"); const full = !hdr && items.includes("BODY.PEEK[]");
            if (hdr || full) {
              let body = x.raw; if (hdr) { const e = body.indexOf("\r\n\r\n"); body = body.subarray(0, e < 0 ? body.length : e + 4); }
              c.write(out + ` BODY[${hdr ? "HEADER" : ""}] {${body.length}}\r\n`); c.write(body); c.write(")\r\n");
            } else c.write(out + ")\r\n");
          });
          return ok("FETCH completed");
        }
      }
      c.write(`${tag} BAD unknown\r\n`);
    };
  };

  // ------------------------------------------------------------ SMTP
  const smtpHandler = (sock, implicitTls) => {
    let tlsOn = !!implicitTls, authed = null, from = null, rcpts = [], mode = "cmd", authStep = null;
    const c = conn(sock, (line) => onLine(line));
    c.write("220 fake.test ESMTP ready\r\n");
    const onLine = (line) => {
      if (mode === "data") {
        if (line === ".") { mode = "cmd"; state.sent.push({ from, to: rcpts, data: dataBuf.join("\r\n") + "\r\n", user: authed }); dataBuf = []; return c.write("250 2.0.0 queued\r\n"); }
        return dataBuf.push(line.startsWith("..") ? line.slice(1) : line);
      }
      if (authStep) {
        const s = authStep; authStep = null;
        if (s.kind === "user") { s.user = Buffer.from(line, "base64").toString(); authStep = { kind: "pass", user: s.user }; return c.write("334 UGFzc3dvcmQ6\r\n"); }
        const pass = Buffer.from(line, "base64").toString(); return doAuth(s.user, pass);
      }
      const [cmdRaw, ...restA] = line.split(" "); const cmd = cmdRaw.toUpperCase(); const rest = restA.join(" ");
      if (cmd === "EHLO" || cmd === "HELO") { c.write(`250-fake.test\r\n250-SIZE 35000000\r\n${tlsOpts && !tlsOn ? "250-STARTTLS\r\n" : ""}250 AUTH PLAIN LOGIN\r\n`); return; }
      if (cmd === "STARTTLS") { if (!tlsOpts || tlsOn) return c.write("503 no\r\n"); c.write("220 go ahead\r\n"); tlsOn = true; return c.upgrade(tlsOpts); }
      if (cmd === "AUTH") {
        const [mech, init] = rest.split(" ");
        if (mech.toUpperCase() === "PLAIN") { const [, u, p] = Buffer.from(init ?? "", "base64").toString().split("\0"); return doAuth(u, p); }
        if (mech.toUpperCase() === "LOGIN") { authStep = { kind: "user" }; return c.write("334 VXNlcm5hbWU6\r\n"); }
        return c.write("504 unsupported\r\n");
      }
      if (cmd === "MAIL") { if (!authed) return c.write("530 5.7.0 Authentication required\r\n"); from = /<([^>]*)>/.exec(rest)?.[1]; rcpts = []; return c.write("250 ok\r\n"); }
      if (cmd === "RCPT") { const a = /<([^>]*)>/.exec(rest)?.[1]; if (opts.rejectRcpt && opts.rejectRcpt.includes(a)) return c.write("550 5.1.1 no such user\r\n"); rcpts.push(a); return c.write("250 ok\r\n"); }
      if (cmd === "DATA") { mode = "data"; dataBuf = []; return c.write("354 end with <CRLF>.<CRLF>\r\n"); }
      if (cmd === "RSET" || cmd === "NOOP") return c.write("250 ok\r\n");
      if (cmd === "QUIT") { c.write("221 bye\r\n"); return c.sock.end(); }
      c.write("502 unknown\r\n");
    };
    let dataBuf = [];
    const doAuth = (u, p) => { if (users[u] !== undefined && users[u] === p) { authed = u; return c.write("235 2.7.0 ok\r\n"); } state.failedLogins++; c.write("535 5.7.8 bad credentials\r\n"); };
  };

  const servers = [];
  const listen = (handler, implicit, port = 0) => new Promise((resolve) => {
    const srv = implicit ? tls.createServer({ ...tlsOpts }, (s) => handler(s, true)) : net.createServer((s) => handler(s, false));
    srv.listen(port, "127.0.0.1", () => { servers.push(srv); resolve(srv.address().port); });
  });
  const ports = {
    imap: await listen(imapHandler, false, opts.imapPort),
    smtp: await listen(smtpHandler, false, opts.smtpPort),
  };
  if (tlsOpts) { ports.imapTls = await listen(imapHandler, true); ports.smtpTls = await listen(smtpHandler, true); }
  return { ...ports, state, addMessage, close: () => Promise.all(servers.map((s) => new Promise((r) => { s.close(() => r()); s.closeAllConnections?.(); setTimeout(r, 200); }))) };
}

/** Beispielnachricht bauen. */
export function rawMail({ from = "Max Muster <max@kunde.test>", to = "test@example.test", subject = "Hallo", text = "Hallo Welt", html, messageId, inReplyTo, references, date = "Mon, 14 Dec 2026 10:00:00 +0100", extra = "" } = {}) {
  const id = messageId ?? `<${Math.random().toString(36).slice(2)}@kunde.test>`;
  const h = [`From: ${from}`, `To: ${to}`, `Subject: ${subject}`, `Date: ${date}`, `Message-ID: ${id}`, ...(inReplyTo ? [`In-Reply-To: ${inReplyTo}`] : []), ...(references ? [`References: ${references}`] : []), "MIME-Version: 1.0"];
  if (extra) h.push(extra);
  if (html) {
    const b = "BOUNDARY42";
    return [...h, `Content-Type: multipart/alternative; boundary="${b}"`, "", `--${b}`, "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: 8bit", "", text, `--${b}`, "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: 8bit", "", html, `--${b}--`, ""].join("\r\n");
  }
  return [...h, "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: 8bit", "", text, ""].join("\r\n");
}
