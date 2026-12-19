import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Transform, type Readable } from "node:stream";
import { config } from "./config.js";

/**
 * Local-disk object storage. Files live in DATA_DIR/objects/<key>.
 * Mount a large volume (Hetzner Storage Box / Volume) at DATA_DIR on the server.
 */
export const objectsDir = path.join(config.dataDir, "objects");
fs.mkdirSync(objectsDir, { recursive: true });

export const objectPath = (key: string) => path.join(objectsDir, key.slice(0, 2), key);

export async function createEmpty(key: string) {
  const p = objectPath(key);
  await fsp.mkdir(path.dirname(p), { recursive: true });
  await (await fsp.open(p, "w")).close();
}

/** Writes a chunk at an offset; rejects if it would exceed maxBytes. Returns bytes written. */
export async function writeChunk(key: string, offset: number, body: Readable, maxBytes: number): Promise<number> {
  let n = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      n += chunk.length;
      if (n > maxBytes) cb(new Error("CHUNK_TOO_LARGE")); else cb(null, chunk);
    },
  });
  await pipeline(body, limiter, fs.createWriteStream(objectPath(key), { flags: "r+", start: offset }));
  return n;
}

export async function truncate(key: string, size: number) {
  await fsp.truncate(objectPath(key), size);
}

export async function remove(key: string) {
  await fsp.rm(objectPath(key), { force: true });
}

export async function readText(key: string, maxBytes = 512 * 1024): Promise<string> {
  const fh = await fsp.open(objectPath(key), "r");
  try {
    const buf = Buffer.alloc(maxBytes);
    const { bytesRead } = await fh.read(buf, 0, maxBytes, 0);
    return buf.subarray(0, bytesRead).toString("utf8");
  } finally { await fh.close(); }
}

export async function writeWhole(key: string, data: Buffer | string) {
  const p = objectPath(key);
  await fsp.mkdir(path.dirname(p), { recursive: true });
  await fsp.writeFile(p, data);
}

export async function diskUsage(): Promise<{ free: number; total: number }> {
  const s = await fsp.statfs(objectsDir);
  return { free: s.bavail * s.bsize, total: s.blocks * s.bsize };
}
