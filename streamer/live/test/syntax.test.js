"use strict";
const test = require("node:test"), assert = require("node:assert");
const { execFileSync } = require("child_process"), fs = require("fs"), path = require("path");
test("Alle JavaScript-Dateien haben gueltige Syntax", () => {
  const root = path.join(__dirname, "..");
  const files = [...fs.readdirSync(path.join(root, "lib")).map(f => "lib/" + f), "server.js", "sim.js", "check-tiktok.js", "public/overlay.js"].filter(f => f.endsWith(".js"));
  for (const f of files) assert.doesNotThrow(() => execFileSync(process.execPath, ["--check", path.join(root, f)]), f);
});
