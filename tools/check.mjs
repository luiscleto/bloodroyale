// Checks the page's own WebAssembly, without a page.
import { readFileSync } from 'node:fs'

const wake = async name => {
  const { instance: { exports: x } } = await WebAssembly.instantiate(readFileSync(new URL(`../docs/${name}.wasm`, import.meta.url)), {})
  x.__wasm_call_ctors?.()
  const room = n => Number(x.blood_alloc(n, 16)) >>> 0
  const lend = (bytes, f) => { const at = room(bytes.length || 1); new Uint8Array(x.memory.buffer, at, bytes.length).set(bytes); try { return f(at, bytes.length) } finally { x.blood_free(at, bytes.length || 1) } }
  const take = (n, f) => { const at = room(n), k = f(at, n), out = new Uint8Array(x.memory.buffer, at, k).slice(); x.blood_free(at, n); return out }
  return { x, room, lend, take }
}
const must = (what, ok) => { console.log(`${ok ? 'ok' : 'FAILED'}: ${what}`); if (!ok) process.exitCode = 1 }
const view = await wake('view'), solo = await wake('solo')

// The numbers a native build gets are in view/view_tests.blood.
const want = [...readFileSync(new URL('../view/view_tests.blood', import.meta.url), 'utf8').matchAll(/rock_sum\((\d+)\) == (\d+)/g)]
must('bedrock is the same here as on a server', want.length > 0 && want.every(([, seed, sum]) => view.x.view_rock(BigInt(seed)) >>> 0 === +sum))

// One player, from the first word to the Hall and the next world.
const say = new TextEncoder(), hear = new TextDecoder()
const arena = solo.lend(new Uint8Array(), (at, n) => solo.x.solo_open(5n, 60, at, n)), eyes = view.x.view_open(1n)
const step = when => {
  const n = solo.x.solo_step(arena, BigInt(when))
  if (n) view.lend(solo.take(n, (at, k) => solo.x.solo_said(arena, at, k)), (at, k) => view.x.view_heard(eyes, at, k))
}
const rise = () => solo.lend(view.take(8, (at, n) => view.x.view_say(2, at, n)), (at, n) => solo.x.solo_hear(arena, at, n))
const hall = () => hear.decode(solo.take(65536, (at, n) => solo.x.solo_hall(arena, at, n)))
step(0); step(0)
const joined = view.lend(say.encode('Luis'), (at, n) => view.take(64, (to, k) => view.x.view_join(at, n, to, k)))
solo.lend(joined, (at, n) => solo.x.solo_hear(arena, at, n))
const F = n => ({ at: view.room(n * 4), n, get now() { return new Float32Array(view.x.memory.buffer, this.at, n) } })
const R = { now: F(11), uni: F(96), land: F(12000), souls: F(40000), cubes: F(128000), fx: F(36000), cues: F(96), said: F(272) }
// The biggest demon in front of the camera is the player.
const self = u => {
  const s = R.souls.now, n = R.said.now.slice(40, 68).reduce((a, c) => a + c, 0)
  let best = [u[16], u[17]], size = 0
  for (let i = 0; i < n * 16; i += 16) if (s[i + 4] > size && Math.hypot(s[i] - u[16], s[i + 1] - u[17]) < 45) { size = s[i + 4]; best = [s[i], s[i + 1]] }
  return best
}
let god = '', seconds = 0, before = 1e9, round = 0, side = 1, titles = new Set()
for (let t = 0; t < 30 * 400 && !god; t++) {
  step(1700000000)
  // Walks to the altar, which is straight ahead once the camera looks at it.
  const u = R.uni.now, [x, y] = self(u), dx = 256 - x, dy = 256 - y, far = Math.hypot(dx, dy), goal = Math.atan2(dy, dx) + (round-- > 0 ? 1.4 * side : 0), yaw = Math.atan2(u[29], u[28])
  const off = Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw))
  // Round whatever is in the way.
  if (round > 0) before = far
  else if (round % 45 === 0) { if (far > 20 && before - far < 2) { round = 40 + (t * 7) % 90; side = (t >> 3) % 2 ? 1 : -1 }; before = far }
  R.now.now.set([1 / 30, 1, 100, 60, .2, 0, far > 12 ? 1 : 0, -off * .3, 0, 1 | (t % 40 < 2 ? 32 : 0), 0])
  if (R.said.now[15] === 0 && t > 5) rise()
  if (R.said.now[15] === 2 && t > 60) solo.x.solo_bless(arena, 9000)
  view.x.view_frame(eyes, R.now.at, 11, R.uni.at, 96, R.land.at, R.land.n, R.souls.at, R.souls.n, R.cubes.at, R.cubes.n, R.fx.at, R.fx.n, R.cues.at, R.cues.n, R.said.at, 272)
  const words = hear.decode(view.take(65536, (at, n) => view.x.view_words(eyes, at, n)))
  titles.add(words.match(/^title\t(.*)$/m)[1])
  const packet = view.take(64, (at, n) => view.x.view_act(eyes, at, n))
  if (packet.length) solo.lend(packet, (at, n) => solo.x.solo_hear(arena, at, n))
  god = hall(); seconds = t / 30
}
must(`a player with enough blood holds the altar and ascends (after ${seconds.toFixed(0)} s: ${god.trim()})`, / Luis$/.test(god.trim()))
must('and was told what to do on the way', titles.has('the altar calls') && titles.has('hold the altar'))
for (let t = 0; t < 30 * 20; t++) step(1700000000)
const words = hear.decode(view.take(65536, (at, n) => view.x.view_words(eyes, at, n)))
must('then the world begins again, with the god in its Hall', words.includes('the world begins again') && hear.decode(view.take(65536, (at, n) => view.x.view_hall(eyes, at, n))).includes('Luis') && /^rank\tBeast$/m.test(words))

// A room with a password and three places, one of them its host's.
const pit = solo.lend(new Uint8Array(), (at, n) => solo.x.solo_open(6n, 200, at, n)), to = (s, bytes) => solo.lend(new Uint8Array(bytes), (at, n) => solo.x.solo_guest(pit, s, at, n))
solo.lend(say.encode('pit'), (at, n) => solo.lend(say.encode('key'), (at2, n2) => solo.x.solo_let(pit, at, n, at2, n2, 3)))
solo.lend(new Uint8Array([1, 65]), (at, n) => solo.x.solo_hear(pit, at, n))
const key = [6, ...say.encode('key')], [g1, g2, g3] = [1, 2, 3].map(() => solo.x.solo_enter(pit))
must('a room asks for its password', to(g1, [1, 66]) === 1 && to(g1, [6, 1]) === 1 && to(g1, key) === 0 && to(g1, [1, 66]) === 0)
must('and is full when it is full', to(g2, key) === 0 && to(g2, [3, 67]) === 0 && to(g3, key) === 0 && to(g3, [1, 68]) === 2)
let told = 0
for (let t = 0; t < 60; t++) if (solo.x.solo_step(pit, 0n)) told += solo.x.solo_tell(pit, g1) > 100
must('its guests are told as often as its host', told === 30)
to(g1, [8, 2, 0]); const nobody = solo.x.solo_thrown(pit)
solo.lend(new Uint8Array([8, 1, 0]), (at, n) => solo.x.solo_hear(pit, at, n))
must('only the host throws people out', nobody === 0 && solo.x.solo_thrown(pit) === g1 + 1 && solo.x.solo_thrown(pit) === 0)
solo.x.solo_gone(pit, g1)
must('which makes room for the next', to(g3, [1, 68]) === 0)

// What the page does with words and frames from others.
const { called, isFrame, plain, some } = await import('../docs/guard.js')
must('words from elsewhere are one plain line', plain('\u202eabc\u200b\n\tdef\u0000') === 'abcdef' && plain('x'.repeat(1e6)).length === 200 && plain(null) === '' && plain('Straße 💀 é') === 'Straße 💀 é')
must('only a frame is a frame', isFrame(new ArrayBuffer(9)) && !isFrame('1000000000') && !isFrame(new ArrayBuffer(5e6)) && !isFrame(undefined))
must('nobody is called the owner who is not', called('Bob, owner', 0) === '"Bob, owner"' && called('Bob (you)', 4) === '"Bob (you)", watching' && called('Bob', 3) === 'Bob (you), owner')
must('a list from elsewhere is short, and a list', some({ length: 9 }, 5).length === 0 && some(Array(1e5).fill({}), 300).length === 300 && some([null, 1, 'a'], 9).length === 1)
const rules = readFileSync(new URL('../host/http.blood', import.meta.url), 'utf8').match(/PAGE_RULES: str = "(.*)"/)[1]
must('the page and the server keep the same rules', readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8').includes(`http-equiv="Content-Security-Policy" content="${rules}"`))

// Whoever stands in a room's door and never says who they are has to go. The arena's own worker, without a browser.
const heard = []
Object.assign(globalThis, { onmessage: null, postMessage: m => heard.push(m), fetch: async f => new Response(readFileSync(new URL(`../docs/${f}`, import.meta.url)), { headers: { 'Content-Type': 'application/wasm' } }) })
const clock = performance.now.bind(performance); let ahead = 0
performance.now = () => clock() + ahead
await import('../docs/solo.js')
await onmessage({ data: { open: true, seed: '7', souls: 100, hall: '', room: { name: 'pit', password: 'key', most: 8 } } })
for (const n of [0, 1, 2]) onmessage({ data: { enter: n } })
onmessage({ data: { from: 1, say: new Uint8Array(key) } }); onmessage({ data: { from: 1, say: new Uint8Array([1, 66]) } })
onmessage({ data: { from: 2, say: new Uint8Array(key) } })
const left = () => heard.filter(m => m.bye !== undefined).map(m => m.bye).sort().join()
await new Promise(r => setTimeout(r, 300)); const early = left()
ahead = 11000; await new Promise(r => setTimeout(r, 300))
must('nobody stands in the door of a room for ever', early === '' && left() === '0,2')
process.exit()
