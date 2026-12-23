import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const SOULS = Number(process.env.SOULS ?? 3000);
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS ?? 200);
const JOIN_PLAYERS = Number(process.env.PLAYERS ?? 50);
const WALK_MS = Number(process.env.WALK_MS ?? 10000);
const BIN = path.resolve(process.cwd(), "bloodroyale");

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

function rawHttpGet(port, reqPath) {
  return new Promise((resolve, reject) => {
    const sock = net.connect(port, "127.0.0.1");
    let data = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => {
      sock.write(`GET ${reqPath} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n`);
    });
    sock.on("data", (chunk) => { data += chunk; });
    sock.on("end", () => resolve(data));
    sock.on("error", reject);
  });
}

// Hits, clangs, drinks, rot and pickups are told in fewer bytes.
const LIGHT = new Set([1, 2, 4, 13, 11, 14, 15, 17, 19]);

let chats = 0;
function parseServerFrame(buf, expectedSouls) {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let off = 0;
  let messages = 0;
  let helloId = null;

  while (off < buf.byteLength) {
    if (off + 4 > buf.byteLength) return { ok: false, err: `truncated msg header at ${off}` };
    const kind = buf[off];
    const len = buf[off + 1] | (buf[off + 2] << 8) | (buf[off + 3] << 16);
    off += 4;
    if (off + len > buf.byteLength) return { ok: false, err: `truncated msg body kind=${kind} len=${len}` };

    if (kind === 1) { // M_HELLO
      if (len !== 21) return { ok: false, err: `M_HELLO len=${len}` };
      const ver = buf[off];
      const id = view.getUint32(off + 1, true);
      const souls = view.getUint32(off + 17, true);
      if (ver !== 5) return { ok: false, err: `M_HELLO version=${ver}` };
      if (souls !== expectedSouls) return { ok: false, err: `M_HELLO souls=${souls}` };
      helloId = id;
    } else if (kind === 2) { // M_SNAP
      if (len < 129) return { ok: false, err: `M_SNAP len=${len}` };
      let p = off + 129, next = 0;
      while (p < off + len) {
        let i = next + buf[p++];
        if (buf[p - 1] === 255) { i = view.getUint16(p, true); p += 2; }
        const how = buf[p++];
        p += [0, 2, 4, 3][how & 3] + (how & 128 ? 2 : 0);
        for (const bit of [4, 8, 16, 32, 64]) if (how & bit) p++;
        if (i >= expectedSouls || i < next) return { ok: false, err: `M_SNAP soul=${i}` };
        next = i + 1;
      }
      if (p !== off + len) return { ok: false, err: `M_SNAP overrun` };
    } else if (kind === 3) { // M_COLUMNS
      let p = off;
      while (p < off + len) {
        if (view.getUint16(p, true) >= 4096) return { ok: false, err: `M_COLUMNS tile` };
        let n = buf[p + 2] + 1; p += 3;
        for (; n > 0; n--) { const c = buf[p + 1]; p += c === 63 || (c > 63 && !(c & 63)) ? 3 : 2; }
      }
      if (p !== off + len) return { ok: false, err: `M_COLUMNS overrun` };
    } else if (kind === 4) { // M_TILE
      if (len < 2) return { ok: false, err: `M_TILE len=${len}` };
      const t = view.getUint16(off, true);
      if (t >= 4096) return { ok: false, err: `M_TILE index=${t}` };
      let cols = 0;
      for (let p = 2; p < len; p++) {
        const c = buf[off + p];
        if (c < 63) cols += c + 1;
        else { cols++; if (c === 63 || !(c & 63)) p++; }
      }
      if (cols !== 256) return { ok: false, err: `M_TILE cols=${cols}` };
    } else if (kind === 5) { // M_EVENTS
      let p = off;
      while (p < off + len) p += LIGHT.has(buf[p]) ? 15 : 19;
      if (p !== off + len) return { ok: false, err: `M_EVENTS overrun` };
    } else if (kind === 6) { // M_BOARD
      if (len < 112 || (len - 112) % 7 !== 0) return { ok: false, err: `M_BOARD len=${len}` };
    } else if (kind === 7) { // M_NAMES
      let p = 0;
      while (p < len) {
        if (p + 3 > len) return { ok: false, err: `M_NAMES truncated entry` };
        const nlen = buf[off + p + 2];
        p += 3 + nlen;
      }
      if (p !== len) return { ok: false, err: `M_NAMES overrun p=${p} len=${len}` };
    } else if (kind === 8) { // M_HALL
      new TextDecoder("utf-8", { fatal: true }).decode(buf.subarray(off, off + len));
    } else if (kind === 10) { // M_RIDES
      if (len % 4 !== 0) return { ok: false, err: `M_RIDES len=${len}` };
    } else if (kind === 9) { // M_SHOTS
      if (len % 7 !== 0) return { ok: false, err: `M_SHOTS len=${len}` };
    } else if (kind === 11) { // M_CHAT
      if (len < 3 || 3 + buf[off + 2] > len) return { ok: false, err: `M_CHAT len=${len}` };
      new TextDecoder("utf-8", { fatal: true }).decode(buf.subarray(off + 3, off + len));
      chats += 1;
    } else if (kind === 12) { // M_ROOM
      let p = off + 4 + buf[off + 3];
      while (p < off + len) p += 4 + buf[p + 3];
      if (p !== off + len) return { ok: false, err: `M_ROOM overrun` };
    } else {
      return { ok: false, err: `unknown msg kind=${kind}` };
    }

    off += len;
    messages += 1;
  }

  return { ok: true, messages, helloId };
}

function encodeJoin(name) {
  const nameBytes = new TextEncoder().encode(name);
  const out = new Uint8Array(1 + nameBytes.length);
  out[0] = 1; // P_JOIN
  out.set(nameBytes, 1);
  return out;
}

function encodeWant(seq, mx, my, yaw, far, buttons) {
  const out = new Uint8Array(9);
  const view = new DataView(out.buffer);
  out[0] = 2; // P_WANT
  view.setUint16(1, seq & 0xffff, true);
  out[3] = Math.max(0, Math.min(255, Math.round(Math.max(-1, Math.min(1, mx)) * 127 + 128)));
  out[4] = Math.max(0, Math.min(255, Math.round(Math.max(-1, Math.min(1, my)) * 127 + 128)));
  const normYaw = ((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  view.setUint16(5, Math.round((normYaw / (Math.PI * 2)) * 65535), true);
  out[7] = Math.max(0, Math.min(255, Math.round(far * 4)));
  out[8] = buttons & 0xff;
  return out;
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bloodroyale-try-"));
const docsDir = path.join(tmpDir, "docs");
const hallFile = path.join(tmpDir, "hall.txt");
fs.mkdirSync(docsDir);

const staticSamples = [
  ["index.html", "<!doctype html><h1>Blood Royale</h1>", "text/html"],
  ["app.js", "console.log('ok');", "text/javascript"],
  ["hell.wasm", "\x00asm\x01\x00\x00\x00", "application/wasm"],
  ["icon.png", "PNG", "image/png"],
  ["logo.svg", "<svg></svg>", "image/svg+xml"],
  ["clip.mp4", "MP4", "video/mp4"],
  ["font.woff2", "wOF2", "font/woff2"],
  ["data.json", "{\"ok\":true}", "application/json"],
];
for (const [file, content] of staticSamples) {
  fs.writeFileSync(path.join(docsDir, file), content);
}

let server = null;
const stdoutLines = [];
const stderrLines = [];

try {
  server = spawn(BIN, [
    "--port", "0",
    "--souls", String(SOULS),
    "--players", String(MAX_PLAYERS),
    "--docs", docsDir,
    "--hall", hallFile,
    "--name", "Try Arena",
  ], { stdio: ["ignore", "pipe", "pipe"] });

  let readyResolve;
  const readyPromise = new Promise((r) => { readyResolve = r; });
  let outBuf = "";
  server.stdout.setEncoding("utf8");
  server.stdout.on("data", (chunk) => {
    outBuf += chunk;
    let nl;
    while ((nl = outBuf.indexOf("\n")) !== -1) {
      const line = outBuf.slice(0, nl).trim();
      outBuf = outBuf.slice(nl + 1);
      if (line.length > 0) {
        stdoutLines.push(line);
        if (stdoutLines.length === 1) readyResolve(line);
      }
    }
  });
  server.stderr.setEncoding("utf8");
  server.stderr.on("data", (chunk) => stderrLines.push(chunk));

  const readyLine = await Promise.race([
    readyPromise,
    new Promise((_, rej) => setTimeout(() => rej(new Error("server did not start in 10s")), 10000)),
  ]);
  const m = readyLine.match(/^http:\/\/127\.0\.0\.1:(\d+)\/$/);
  assert(m, `unexpected ready line: ${readyLine}`);
  const port = Number(m[1]);
  const baseUrl = `http://127.0.0.1:${port}`;

  // 1. Check HTTP routes
  const rRoot = await fetch(`${baseUrl}/`);
  assert(rRoot.status === 200, `GET / status ${rRoot.status}`);
  assert(rRoot.headers.get("content-type")?.includes("text/html"), `GET / content-type ${rRoot.headers.get("content-type")}`);
  assert(rRoot.headers.get("cache-control") === "no-cache", `GET / cache-control`);
  const rootBody = await rRoot.text();
  assert(rootBody === staticSamples[0][1], `GET / body mismatch`);
  assert(Number(rRoot.headers.get("content-length")) === Buffer.byteLength(rootBody), `GET / content-length`);

  const rHead = await fetch(`${baseUrl}/`, { method: "HEAD" });
  assert(rHead.status === 200, `HEAD / status ${rHead.status}`);
  assert(Number(rHead.headers.get("content-length")) === Buffer.byteLength(rootBody), `HEAD / content-length`);
  assert((await rHead.text()) === "", `HEAD / body should be empty`);

  for (const [file, content, mime] of staticSamples.slice(1)) {
    const r = await fetch(`${baseUrl}/${file}`);
    assert(r.status === 200, `GET /${file} status ${r.status}`);
    assert(r.headers.get("content-type")?.includes(mime), `GET /${file} mime ${r.headers.get("content-type")}`);
    assert(r.headers.get("cache-control") === "no-cache", `GET /${file} cache-control`);
    assert((await r.text()) === content, `GET /${file} body`);
  }

  const rMissing = await fetch(`${baseUrl}/does-not-exist.txt`);
  assert(rMissing.status === 404, `GET missing status ${rMissing.status}`);

  const rPost = await fetch(`${baseUrl}/`, { method: "POST" });
  assert(rPost.status === 405, `POST / status ${rPost.status}`);

  const rawEsc1 = await rawHttpGet(port, "/../etc/passwd");
  assert(rawEsc1.startsWith("HTTP/1.1 404"), `path escape 1: ${rawEsc1.slice(0, 30)}`);
  const rawEsc2 = await rawHttpGet(port, "/%2e%2e/etc/passwd");
  assert(rawEsc2.startsWith("HTTP/1.1 404"), `path escape 2: ${rawEsc2.slice(0, 30)}`);

  const rArena = await fetch(`${baseUrl}/arena.json`);
  assert(rArena.status === 200, `GET /arena.json status ${rArena.status}`);
  assert(rArena.headers.get("access-control-allow-origin") === "*", `CORS header missing`);
  const info0 = await rArena.json();
  assert(
    info0.name === "Try Arena" && info0.souls === SOULS && info0.players === 0 && info0.most <= MAX_PLAYERS && info0.version === 5,
    `bad /arena.json: ${JSON.stringify(info0)}`,
  );

  // 2. Join 50 players via WebSocket
  let parseErrors = 0;
  let firstParseErr = "";
  let totalMessages = 0;
  let measuring = false;

  const players = [];
  const helloPromises = [];

  for (let i = 0; i < JOIN_PLAYERS; i++) {
    let resolveHello;
    let rejectHello;
    helloPromises.push(new Promise((res, rej) => { resolveHello = res; rejectHello = rej; }));

    const p = {
      idx: i,
      id: null,
      seq: 0,
      frames: 0,
      bytes: 0,
      ws: new WebSocket(`ws://127.0.0.1:${port}/arena`, {
        headers: { "X-Forwarded-For": `10.0.0.${i + 1}` },
      }),
    };
    p.ws.binaryType = "arraybuffer";
    p.ws.addEventListener("open", () => {
      p.ws.send(encodeJoin(`Runner${i}`));
    });
    p.ws.addEventListener("message", (ev) => {
      const buf = new Uint8Array(ev.data);
      const res = parseServerFrame(buf, SOULS);
      if (!res.ok) {
        parseErrors += 1;
        if (!firstParseErr) firstParseErr = res.err;
      } else {
        totalMessages += res.messages;
        if (res.helloId !== null && p.id === null) {
          p.id = res.helloId;
          resolveHello();
        }
      }
      if (measuring) {
        p.frames += 1;
        p.bytes += buf.byteLength;
      }
    });
    p.ws.addEventListener("error", (err) => rejectHello(new Error(`ws ${i} error: ${err.message ?? err}`)));
    p.ws.addEventListener("close", (ev) => {
      if (p.id === null) rejectHello(new Error(`ws ${i} closed early code=${ev.code} reason=${ev.reason}`));
    });
    players.push(p);
  }

  await Promise.race([
    Promise.all(helloPromises),
    new Promise((_, rej) => setTimeout(() => rej(new Error("timed out waiting for everybody's M_HELLO")), 10000)),
  ]);

  const info50 = await (await fetch(`${baseUrl}/arena.json`)).json();
  // Somebody who only watches gets a picture and no body, looks around, and then joins after all.
  await new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/arena`, { headers: { "X-Forwarded-For": "10.0.9.9" } });
    let hellos = 0, frames = 0;
    ws.binaryType = "arraybuffer";
    ws.addEventListener("open", () => ws.send(new Uint8Array([3])));
    ws.addEventListener("close", (ev) => reject(new Error(`watcher closed: ${ev.reason}`)));
    ws.addEventListener("message", (ev) => {
      const res = parseServerFrame(new Uint8Array(ev.data), SOULS);
      if (!res.ok) return reject(new Error(`watcher: ${res.err}`));
      frames += 1;
      if (res.helloId !== null) {
        hellos += 1;
        if (hellos === 1 && res.helloId !== 0xffffffff) return reject(new Error("a watcher was given a body"));
        if (hellos === 2) { if (res.helloId >= SOULS) return reject(new Error("a watcher could not join")); resolve(); ws.close(); }
      }
      if (frames === 5) ws.send(new Uint8Array([5, 1]));
      if (frames === 10) ws.send(encodeJoin("Watcher"));
    });
    setTimeout(() => reject(new Error("the watcher heard too little")), 5000);
  });
  console.log("A watcher sees the arena, takes no body, and can join later: ok");

  assert(info50.players === JOIN_PLAYERS, `expected ${JOIN_PLAYERS} players in /arena.json, got ${info50.players}`);

  // 3. Walk about for 10 seconds at 30 Hz
  measuring = true;
  const walkStart = performance.now();
  const interval = setInterval(() => {
    const t = (performance.now() - walkStart) / 1000;
    for (const p of players) {
      if (p.ws.readyState !== WebSocket.OPEN) continue;
      p.seq = (p.seq + 1) & 0xffff;
      const angle = t * 1.4 + p.idx * 0.25;
      const buttons = (p.seq % 45 === 0) ? 1 : 0;
      p.ws.send(encodeWant(p.seq, Math.cos(angle), Math.sin(angle), angle, 12, buttons));
    }
  }, 33);

  await new Promise((r) => setTimeout(r, WALK_MS));
  clearInterval(interval);
  measuring = false;
  const elapsedSec = (performance.now() - walkStart) / 1000;

  for (const p of players) {
    if (p.ws.readyState === WebSocket.OPEN) p.ws.close(1000);
  }

  // Clean Ctrl+C shutdown to also collect server tick stats
  const exitPromise = new Promise((resolve) => server.on("exit", (code, sig) => resolve({ code, sig })));
  server.kill("SIGINT");
  const exitInfo = await Promise.race([
    exitPromise,
    new Promise((_, rej) => setTimeout(() => rej(new Error("server did not exit cleanly on SIGINT")), 5000)),
  ]);
  assert(exitInfo.code === 0, `server exited with code=${exitInfo.code} sig=${exitInfo.sig}`);

  const fpsList = players.map((p) => p.frames / elapsedSec);
  const fpsMin = Math.min(...fpsList);
  const fpsMax = Math.max(...fpsList);
  const fpsAvg = fpsList.reduce((a, b) => a + b, 0) / fpsList.length;
  const totalBytes = players.reduce((a, p) => a + p.bytes, 0);
  const totalBps = totalBytes / elapsedSec;
  const perPlayerBps = totalBps / players.length;

  const statsLine = [...stdoutLines].reverse().find((l) => l.includes("tick_avg_ms=")) ?? "(no stats line)";

  console.log(`HTTP routes: ok (${staticSamples.length} static types, HEAD, 404, 405, path escapes, /arena.json)`);
  console.log(`Players: ${JOIN_PLAYERS} joined, ${SOULS} souls, ${elapsedSec.toFixed(2)}s walkabout`);
  console.log(`Frames/s each: avg=${fpsAvg.toFixed(2)} min=${fpsMin.toFixed(2)} max=${fpsMax.toFixed(2)}`);
  console.log(`Bytes/s: total=${Math.round(totalBps)} (${(totalBps / 1024).toFixed(1)} KB/s), per_player=${Math.round(perPlayerBps)} (${(perPlayerBps / 1024).toFixed(1)} KB/s)`);
  console.log(`Wire parsed: ${parseErrors === 0 ? "all ok" : `FAILED (${parseErrors} errors: ${firstParseErr})`} (${totalMessages} messages)`);
  console.log(`Server tick: ${statsLine}`);

  assert(parseErrors === 0, `wire parse errors: ${parseErrors} (${firstParseErr})`);
  assert(fpsMin >= 10, `too few frames/s: min=${fpsMin.toFixed(2)}`);
  if (stderrLines.length > 0) {
    console.error("Server stderr:", stderrLines.join(""));
  }
} finally {
  if (server && server.exitCode === null) server.kill("SIGKILL");
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
