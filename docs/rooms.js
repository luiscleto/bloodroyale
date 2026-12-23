// Arenas in people's browsers. A meeting place (any Blood Royale server) introduces two browsers, which then
// talk directly, over WebRTC. It passes their first words on, and sees nothing of the game.
const NETS = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }
const PATIENCE = 20000, FULL = 65536
export const LOCKED = 4001, REBORN = 4002

function meet(url, hear, lost) {
  const s = new WebSocket(url)
  s.onmessage = e => { if (typeof e.data === 'string') hear(e.data.split('\t')) }
  s.onclose = e => lost(e.reason, e.code)
  return { say: (...words) => { if (s.readyState === 1) s.send(words.join('\t')) }, open: f => { s.onopen = f }, close() { s.onclose = null; s.close() }, get up() { return s.readyState === 1 } }
}
const flat = s => String(s).replace(/[\t\r\n]/g, ' ')

// Both ends of a connection in the making: what one says goes to the other by way of the meeting place.
function link(say) {
  const pc = new RTCPeerConnection(NETS), early = []
  let known = false, words = 0
  pc.onicecandidate = e => { if (e.candidate) say(JSON.stringify({ ice: e.candidate })) }
  return {
    pc,
    async heard(text) {
      // More than it takes. Each may name an address that this browser then calls at.
      if (++words > 80) return
      const m = JSON.parse(text)
      if (m.sdp) {
        await pc.setRemoteDescription(m.sdp); known = true
        for (const c of early.splice(0)) await pc.addIceCandidate(c).catch(() => {})
        if (m.sdp.type === 'offer') { await pc.setLocalDescription(); say(JSON.stringify({ sdp: pc.localDescription })) }
      } else if (m.ice) { if (known) await pc.addIceCandidate(m.ice).catch(() => {}); else if (early.length < 64) early.push(m.ice) }
    }
  }
}

// Lets people into the arena that `worker` runs. `on.code` hears the room's code, `on.trouble` what went wrong.
export function host(url, room, worker, on) {
  const guests = new Map(), seats = new Map()
  const secret = [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, '0')).join('')
  let line, closed = false, wait = 1000, players = 1, opened = false
  const drop = g => {
    if (guests.get(g.n) !== g) return
    guests.delete(g.n); clearTimeout(g.late)
    if (g.seat !== undefined) { seats.delete(g.seat); worker.postMessage({ gone: g.seat }) }
    g.pc.close()
  }
  function knock(n) {
    if (guests.size >= room.most + 8) return
    const { pc, heard } = link(text => line.say('word', n, text)), g = { n, pc, heard, sent: 0, since: 0 }
    guests.set(n, g)
    g.late = setTimeout(() => { if (g.seat === undefined) drop(g) }, 120000)
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') drop(g) }
    pc.ondatachannel = ({ channel: c }) => {
      if (g.c) return c.close()
      g.c = c; c.binaryType = 'arraybuffer'; c.bufferedAmountLowThreshold = FULL / 2
      const open = () => worker.postMessage({ enter: n })
      if (c.readyState === 'open') open(); else c.onopen = open
      c.onclose = () => drop(g)
      // As on a server: short words, and not too many.
      c.onmessage = e => {
        if (!(e.data instanceof ArrayBuffer) || e.data.byteLength > 256) return drop(g)
        const t = performance.now()
        if (t - g.since > 1000) { g.since = t; g.sent = 0 }
        if (++g.sent > 90) return drop(g)
        if (g.seat !== undefined) worker.postMessage({ from: g.seat, say: new Uint8Array(e.data) }); else (g.early ??= []).push(new Uint8Array(e.data))
      }
    }
  }
  function call() {
    line = meet(url, ([what, a, b]) => {
      if (what === 'room') { wait = 1000; opened = true; on.code(a); line.say('now', players) }
      else if (what === 'knock') knock(+a)
      else if (what === 'word') guests.get(+a)?.heard(b).catch(() => {})
      // Whoever is in doesn't need the meeting place any more.
      else if (what === 'gone') { const g = guests.get(+a); if (g && g.seat === undefined && !g.c) drop(g) }
    }, why => {
      if (closed) return
      if (why && !opened) return on.trouble(why, true)
      if (!opened) return on.trouble('The meeting place does not answer.', true)
      // The game goes on without it, but nobody new finds the room until it is back.
      setTimeout(() => { if (!closed) call() }, wait); wait = Math.min(wait * 2, 30000)
    })
    line.open(() => line.say('open', secret, flat(room.name), room.most, room.souls, room.locked ? 1 : 0, room.listed ? 1 : 0, room.version))
  }
  call()
  return {
    // From the worker: a guest got a seat, there is a frame for them, or they must go.
    seated(n, seat) {
      const g = guests.get(n)
      if (!g) return worker.postMessage({ gone: seat })
      g.seat = seat; seats.set(seat, g); clearTimeout(g.late)
      for (const m of g.early ?? []) worker.postMessage({ from: seat, say: m })
      g.early = null
    },
    send(seat, frame) {
      const g = seats.get(seat), done = () => worker.postMessage({ sent: seat })
      if (!g || g.c.readyState !== 'open') return
      try { g.c.send(frame) } catch { return drop(g) }
      // The arena waits for whoever is slow to take it all in, and tells them the rest later.
      if (g.c.bufferedAmount < FULL) done(); else g.c.onbufferedamountlow = () => { g.c.onbufferedamountlow = null; done() }
    },
    bye(seat, code, why, barred) {
      const g = seats.get(seat)
      if (!g) return
      if (barred) line.say('bar', g.n)
      try { g.c.send(JSON.stringify({ bye: why, code })) } catch {}
      setTimeout(() => drop(g), 400)
    },
    players(n) { if (n !== players) { players = n; line.say('now', n) } },
    get guests() { return seats.size },
    close() { closed = true; line.close(); for (const g of [...guests.values()]) { try { g.c?.send(JSON.stringify({ bye: 'The room is closed.', code: 0 })) } catch {}; setTimeout(() => drop(g), 300) } }
  }
}

// Goes into somebody's room. `on.room` hears its name, whether it is locked and which words it speaks, and says
// whether to go on; then `on.open`, `on.frame`, and `on.lost` with why and a code.
export function visit(url, code, on) {
  let c, closed = false, up = false, line
  const end = (why, n = 0) => { if (closed) return; closed = true; clearTimeout(late); line.close(); setTimeout(() => pc.close(), 100); on.lost(why, n) }
  const { pc, heard } = link(text => line.say('word', text))
  let late = 0
  line = meet(url, async ([what, a, b, v]) => {
    if (what === 'word') return heard(a).catch(() => {})
    if (what !== 'room' || !await on.room({ name: a, locked: b === '1', version: +v }) || closed) return
    late = setTimeout(() => end('No way through to that room. Its network or yours blocks direct connections.'), PATIENCE)
    c = pc.createDataChannel('hell'); c.binaryType = 'arraybuffer'
    c.onopen = () => { clearTimeout(late); up = true; on.open(); line.close() }
    c.onmessage = e => { if (typeof e.data === 'string') { let m; try { m = JSON.parse(e.data) } catch {} end(String(m?.bye ?? ''), m?.code) } else on.frame(e.data) }
    c.onclose = () => end('The room is gone. Whoever hosted it has left.')
    await pc.setLocalDescription()
    line.say('word', JSON.stringify({ sdp: pc.localDescription }))
  }, why => { if (!up) end(why || 'The meeting place does not answer.') })
  line.open(() => line.say('knock', code))
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') end(up ? 'The line to the room broke.' : 'No way through to that room. Its network or yours blocks direct connections.') }
  return { say: m => { if (c?.readyState === 'open' && c.bufferedAmount < 4096) c.send(m) }, close() { closed = true; clearTimeout(late); line.close(); pc.close() } }
}
