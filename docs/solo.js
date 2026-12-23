// The arena in the browser, off the page's thread: for one, or for whoever its host lets in.
import { wake } from './blood.js'

let b, handle, said, due, awake = true, open = false
const SPAN = 1000 / 30, guests = new Map(), text = new TextEncoder()
// As on a server: how long somebody may stand in the door without a word of who they are.
const DOOR = 10000
const why = { 1: ['This room has a password, and that is not it.', 4001], 2: ['The room is full.', 0], 3: ['', 0] }

function take(n, more) {
  if (!said || said.n < n) { said?.free(); said = b.room(Uint8Array, n * 2) }
  b.x.solo_said(handle, said.at, said.n)
  const frame = said.now.slice(0, n)
  postMessage({ frame, ...more }, [frame.buffer])
}

function tick() {
  const now = performance.now()
  // Nobody watches a hidden page, unless there are guests.
  if (!awake && !open) { due = now + SPAN; return setTimeout(tick, 200) }
  if (now - due > SPAN * 6) due = now
  for (const [seat, g] of guests) if (now > g.by && !g.out) { g.out = true; g.in = false; postMessage({ bye: seat, code: 0, why: 'You never said who you are.' }) }
  let steps = 0
  while (due <= now && steps < 6) {
    const t = performance.now()
    const n = b.x.solo_step(handle, BigInt(Math.floor(Date.now() / 1000)))
    if (n) {
      take(n, { ms: performance.now() - t })
      for (const [seat, g] of guests) {
        // Two frames on their way are enough.
        if (!g.in || g.away >= 2) continue
        const k = b.x.solo_tell(handle, seat)
        if (k) { g.away++; take(k, { to: seat }) }
      }
    }
    for (let out; (out = b.x.solo_thrown(handle));) postMessage({ bye: out - 1, code: 0, why: 'You were thrown out.', barred: true })
    due += SPAN; steps++
  }
  setTimeout(tick, Math.max(0, due - performance.now()))
}

function hall() {
  const r = b.room(Uint8Array, 65536), n = b.x.solo_hall(handle, r.at, r.n)
  postMessage({ hall: new TextDecoder().decode(r.now.slice(0, n)) })
  r.free()
}

onmessage = async ({ data }) => {
  if (data.open) {
    b = await wake('solo.wasm')
    handle = b.lend(text.encode(data.hall), (at, n) => b.x.solo_open(BigInt(data.seed), data.souls, at, n))
    if (data.room) {
      open = true
      b.lend(text.encode(data.room.name), (at, n) => b.lend(text.encode(data.room.password), (to, k) => b.x.solo_let(handle, at, n, to, k, data.room.most)))
    }
    due = performance.now()
    tick()
    setInterval(hall, 3000)
    postMessage({ ready: true })
  }
  if (!b) return
  if (data.from !== undefined) {
    const g = guests.get(data.from)
    if (!g || g.out) return
    const no = b.lend(data.say, (at, n) => b.x.solo_guest(handle, data.from, at, n))
    if (no) { g.out = true; g.in = false; postMessage({ bye: data.from, why: why[no][0], code: why[no][1] }) } else { g.in = true; if (data.say[0] === 1 || data.say[0] === 3) g.by = Infinity }
  } else if (data.say) b.lend(data.say, (at, n) => b.x.solo_hear(handle, at, n))
  if (data.enter !== undefined) { const seat = b.x.solo_enter(handle); guests.set(seat, { away: 0, by: performance.now() + DOOR }); postMessage({ seat, guest: data.enter }) }
  if (data.gone !== undefined && guests.delete(data.gone)) b.x.solo_gone(handle, data.gone)
  if (data.sent !== undefined) { const g = guests.get(data.sent); if (g) g.away-- }
  if (data.watch) b.x.solo_watch(handle)
  if (data.bless) b.x.solo_bless(handle, data.bless)
  if (data.summon) b.x.solo_summon(handle, data.summon, +!!data.kneel)
  if (data.awake !== undefined) awake = data.awake
}
