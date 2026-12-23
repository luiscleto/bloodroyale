// Where the bytes go: players walk and fight for a while, and every byte is counted by kind of message.
//   node tools/bytes.mjs [players] [souls] [seconds] [upload, Mbit/s]
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { deflateRawSync, constants } from 'node:zlib'
const [N, SOULS, SECS] = [40, 3000, 45].map((d, i) => Number(process.argv[2 + i] ?? d)), PORT = 8790 + Number(process.argv[5] ?? 0) % 100, CAP = process.argv[5] ?? '0'
const KINDS = ['?', 'hello', 'souls', 'columns', 'tiles', 'events', 'board', 'names', 'hall', 'shots']
const dir = mkdtempSync('/tmp/royale-bytes-')
const srv = spawn('./bloodroyale', ['--port', PORT, '--souls', SOULS, '--players', N + 10, '--upload', CAP, '--hall', dir + '/hall.txt'], { stdio: ['ignore', 'pipe', 'inherit'] })
let log = ''; srv.stdout.on('data', d => { log += d })
for (let i = 0; i < 100; i++) { try { await fetch(`http://127.0.0.1:${PORT}/arena.json`); break } catch { await new Promise(r => setTimeout(r, 100)) } }
const spans = []; let raw = 0, small = 0, sampled = 0
let inall = 0, shut = {}
const span = t => spans[Math.floor(t / 1000 / (SECS / 3))] ??= { bytes: new Float64Array(16), most: 0, frames: 0 }
const t0 = Date.now(), socks = []
for (let i = 0; i < N; i++) {
  const s = new WebSocket(`ws://127.0.0.1:${PORT}/arena`, { headers: { 'X-Forwarded-For': `10.1.${i >> 8}.${i & 255}` } }); s.binaryType = 'arraybuffer'
  s.onopen = () => s.send(new Uint8Array([1, ...new TextEncoder().encode('P' + i)]))
  s.onclose = e => { shut[e.reason] = (shut[e.reason] ?? 0) + 1 }
  s.onmessage = e => {
    inall += e.data.byteLength
    const b = new Uint8Array(e.data), o = span(Date.now() - t0); if (!o) return
    o.frames++; o.most = Math.max(o.most, b.length)
    for (let p = 0; p + 4 <= b.length;) { const n = b[p + 1] | b[p + 2] << 8 | b[p + 3] << 16; o.bytes[b[p]] += n + 4; p += 4 + n }
    if (i < 4) { raw += b.length; small += deflateRawSync(b, { level: 1 }).length; sampled++ }
  }
  let yaw = i, seq = 0
  socks.push(s, setInterval(() => { if (s.readyState !== 1) return; yaw += Math.sin(seq / 40 + i) * .05; const o = new Uint8Array(9), v = new DataView(o.buffer); o[0] = 2; v.setUint16(1, ++seq & 65535, true); o[3] = 128 + 127 * Math.cos(yaw); o[4] = 128 + 127 * Math.sin(yaw); v.setUint16(5, ((yaw / 6.28318 % 1 + 1) % 1) * 65535, true); o[7] = 40; o[8] = seq % 15 < 8 ? 1 : 0; s.send(o) }, 33))
}
await new Promise(r => setTimeout(r, SECS * 1000))
const done = spans.slice(0, 3)
console.log(`${N} players, ${SOULS} souls. KB/s each, by thirds of ${SECS} s`)
for (let k = 1; k < 10; k++) console.log(KINDS[k].padEnd(8), done.map(o => (o.bytes[k] / N / (SECS / 3) / 1024).toFixed(1).padStart(7)).join(''))
console.log('all'.padEnd(8), done.map(o => (o.bytes.reduce((a, c) => a + c) / N / (SECS / 3) / 1024).toFixed(1).padStart(7)).join(''), ' frames/s', done.map(o => (o.frames / N / (SECS / 3)).toFixed(1)).join(' '))
if (Object.keys(shut).length) console.log('turned away', shut)
console.log((inall * 8 / 1e6 / SECS).toFixed(0), 'Mbit/s in all')
console.log('deflate would leave', (small / raw * 100).toFixed(0) + '%')
srv.kill('SIGINT'); await new Promise(r => srv.on('exit', r)); console.log(log.trim().split('\n').at(-1)); rmSync(dir, { recursive: true }); process.exit()
