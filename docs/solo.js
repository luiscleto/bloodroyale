// The arena for one, off the page's thread.
import { wake } from './blood.js'

let b, handle, said, due, awake = true
const SPAN = 1000 / 30

function tick() {
  const now = performance.now()
  if (!awake) { due = now + SPAN; return setTimeout(tick, 200) }
  if (now - due > SPAN * 6) due = now
  let spent = 0, steps = 0
  while (due <= now && steps < 6) {
    const t = performance.now()
    const n = b.x.solo_step(handle, BigInt(Math.floor(Date.now() / 1000)))
    if (n) {
      if (!said || said.n < n) { said?.free(); said = b.room(Uint8Array, n * 2) }
      b.x.solo_said(handle, said.at, said.n)
      const frame = said.now.slice(0, n)
      postMessage({ frame, ms: performance.now() - t }, [frame.buffer])
    }
    spent += performance.now() - t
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
    handle = b.lend(new TextEncoder().encode(data.hall), (at, n) => b.x.solo_open(BigInt(data.seed), data.souls, at, n))
    due = performance.now()
    tick()
    setInterval(hall, 3000)
  }
  if (!b) return
  if (data.say) b.lend(data.say, (at, n) => b.x.solo_hear(handle, at, n))
  if (data.watch) b.x.solo_watch(handle)
  if (data.bless) b.x.solo_bless(handle, data.bless)
  if (data.summon) b.x.solo_summon(handle, data.summon, +!!data.kneel)
  if (data.awake !== undefined) awake = data.awake
}
