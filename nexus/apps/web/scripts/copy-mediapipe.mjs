// Kopiert die MediaPipe-WASM-Dateien (Video-Hintergründe) nach public/, damit Nexus sie selbst ausliefert.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
// Paket-Wurzel von @mediapipe/tasks-vision über den Einstiegspunkt finden (package.json ist nicht exportiert)
const tpEntry = require.resolve("@livekit/track-processors");
let vision = path.dirname(createRequire(tpEntry).resolve("@mediapipe/tasks-vision"));
while (!fs.existsSync(path.join(vision, "wasm"))) vision = path.dirname(vision);
const out = path.resolve("public/mediapipe/wasm");
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(path.join(vision, "wasm"))) fs.copyFileSync(path.join(vision, "wasm", f), path.join(out, f));
console.log("MediaPipe-WASM kopiert:", out);
