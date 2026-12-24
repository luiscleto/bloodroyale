// Ties it together: an arena (a worker of this page, or a server) talks to view/, and view/ says what to draw.
import { dresser } from './dress.js'
import { wake, text } from './blood.js'
import { painter } from './paint.js'
import { hands } from './hands.js'
import { ears } from './ears.js'
import { host, visit, LOCKED, REBORN } from './rooms.js'
import { called, isFrame, plain, some } from './guard.js'

const $ = s => document.querySelector(s), ask = new URLSearchParams(location.search)
const phone = matchMedia('(pointer: coarse)').matches
// What is said of keys, for whoever has none.
const touched = s => phone ? s.replace(/: right click$/, ': press wave').replace(/: E$/, ': press slam') : s
const TICK = 1 / 30
const b = await wake('view.wasm')
let view = 0n, paint
// A new arena is seen with new eyes.
function look() { if (view) b.x.view_close(view); view = b.x.view_open(BigInt(Date.now())); tilesDue = true }
try { paint = painter($('#hell'), b) } catch (e) { $('#fail').textContent = `${e.message} Try another browser, or turn on hardware acceleration.`; $('#fail').hidden = false; throw e }
const sound = ears()
let state = 'menu', arena = null
const touch = hands($('#hell'), $('#thumbs'), () => state === 'play')

// Rooms the module writes into, made once.
const R = Object.fromEntries(Object.entries({ now: 12, uni: 96, land: 4 * 3000, souls: 16 * 2500, cubes: 8 * 16000, fx: 12 * 3000, cues: 4 * 24, said: 272 }).map(([k, n]) => [k, b.room(Float32Array, n)]))
R.ids = b.room(Uint32Array, 256); R.px = b.room(Uint32Array, 256 * 256); R.map = b.room(Uint32Array, 160 * 160); R.words = b.room(Uint8Array, 65536)

// Arenas
// ------
const secure = location.protocol === 'https:'
function address(a) {
  if (/^wss?:/.test(a)) return a
  a = a.replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  const near = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(a)
  return `${near && !secure ? 'ws' : near && /^(localhost|127\.)/.test(a) ? 'ws' : 'wss'}://${a}/arena`
}
function hear(frame) { b.lend(new Uint8Array(frame), (at, n) => b.x.view_heard(view, at, n)) }

// An arena of this browser's own. With a room, others may come in.
function solo(room) {
  const w = new Worker('solo.js', { type: 'module' })
  let door
  w.onmessage = ({ data }) => {
    if (data.to !== undefined) return door?.send(data.to, data.frame)
    if (data.frame) { hear(data.frame); stats.arena = data.ms }
    if (data.seat !== undefined) door.seated(data.guest, data.seat)
    if (data.bye !== undefined) door.bye(data.bye, data.code, data.why, data.barred)
    if (data.ready && room) door = host(address(room.home).replace(/arena$/, 'rooms'), { ...room, souls, version: SPEAKS, locked: !!room.password }, w, room)
    if (data.hall !== undefined && data.hall !== localStorage.royaleHall) localStorage.royaleHall = data.hall
  }
  w.onerror = e => fail(`The arena broke: ${e.message}`)
  const seed = ask.get('seed') ?? Math.floor(Math.random() * 2 ** 48)
  const souls = +(ask.get('souls') ?? (phone ? 1000 : 2500))
  w.postMessage({ open: true, seed: String(seed), souls, hall: localStorage.royaleHall ?? '', room: room && { name: room.name, password: room.password, most: room.most } })
  const awake = () => w.postMessage({ awake: !document.hidden })
  document.addEventListener('visibilitychange', awake)
  return { kind: room ? 'host' : 'solo', get door() { return door }, say: m => w.postMessage({ say: m }), leave: () => room ? home() : w.postMessage({ watch: true }), close() { door?.close(); setTimeout(() => w.terminate(), door ? 500 : 0); document.removeEventListener('visibilitychange', awake) }, bless: p => w.postMessage({ bless: p }), summon: (kind, kneel) => w.postMessage({ summon: kind, kneel }) }
}

// As VERSION in hell/wire.blood.
const SPEAKS = 5
let asked = -1e9
// Which moment of the arena a frame shows, as a packet that says so. It lets the arena judge a blow by what was on screen.
function seen(data) {
  const v = new DataView(data)
  for (let o = 0; o + 8 <= v.byteLength; o += 4 + (v.getUint32(o, true) >>> 8)) if (v.getUint8(o) === 2) { const m = new Uint8Array(5); m[0] = 10; m.set(new Uint8Array(data, o + 4, 4), 1); return m }
}
// Somebody else at this address was quicker. That passes by itself.
const SOON = /^Wait three/
function far(where, first, retry, again) {
  const s = new WebSocket(address(where))
  s.binaryType = 'arraybuffer'
  let open = false, closed = false, missed = 0
  asked = performance.now()
  s.onopen = () => { open = true; for (const m of first) s.send(m) }
  s.onmessage = e => {
    if (!isFrame(e.data)) { closed = true; s.close(); fail('That arena makes no sense.'); return home() }
    // The first word is a hello, and says which words the arena speaks.
    const b = new Uint8Array(e.data)
    if (b[0] === 1 && b[4] !== SPEAKS) { closed = true; s.close(); fail(`That arena runs another version of the game. Try its own page: ${where}`); return home() }
    hear(e.data)
    // Says how far it got, so that a server sends a thin line less, and not later.
    const got = seen(e.data)
    if (got && s.bufferedAmount < 256) s.send(got)
  }
  s.onclose = e => { if (!closed && open && (e.code === REBORN || ending || performance.now() < reborn_)) { closed = true; again() } else if (!closed && (e.code === LOCKED || SOON.test(e.reason))) { closed = true; home(); retry(e.reason) } else if (!closed) { fail(e.reason || (open ? 'The arena is gone.' : `Nobody answers at ${where}.`)); home() } }
  return { kind: 'far', say: m => {
    if (s.readyState !== 1) return
    // A stuck line gets the newest want, and every button that was pushed, but not all the wants in between.
    if (m[0] === 2) { if (s.bufferedAmount > 256) { missed |= m[8]; return } m[8] |= missed; missed = 0 }
    if (s.bufferedAmount < 4096) s.send(m)
  }, leave() { closed = true; s.close(); home() }, close() { closed = true; s.close() } }
}
// 0 and 1 look through other eyes, 2 rises from the dead.
const word = what => { const r = b.room(Uint8Array, 8), m = r.now.slice(0, b.x.view_say(what, r.at, r.n)); r.free(); return m }
const join = name => b.lend(new TextEncoder().encode(name), (at, n) => { const r = b.room(Uint8Array, 64), k = b.x.view_join(at, n, r.at, r.n), m = r.now.slice(0, k); r.free(); return m })

// Says what to be. It counts from the next life on, or at once if this one has just begun.
const dressed = () => { const r = b.room(Uint8Array, 8), m = r.now.slice(0, b.x.view_dress(dress.guise, r.at, r.n)); r.free(); return m }

// Words in a packet: 3 comes in only to watch, 6 is the password, 7 says something, 9 is the owner's key.
const tell = (kind, words) => b.lend(new TextEncoder().encode(words), (at, n) => { const r = b.room(Uint8Array, 256), k = b.x.view_tell(kind, at, n, r.at, r.n), m = r.now.slice(0, k); r.free(); return m })
const cast = who => { const r = b.room(Uint8Array, 8), m = r.now.slice(0, b.x.view_throw(who, r.at, r.n)); r.free(); return m }
const tidy = s => b.lend(new TextEncoder().encode(s), (at, n) => { const r = b.room(Uint8Array, 256), m = text(r.now.slice(0, b.x.view_clean(at, n, r.at, r.n))); r.free(); return m })

function take(a) { arena?.close(); look(); arena = a(); document.body.dataset.company = arena.kind === 'solo' ? 0 : 1; $('#leave').textContent = arena.kind === 'host' ? 'close the room' : 'leave'; $('#invite').hidden = true; $('#said').replaceChildren(); crew = '' }
function home() { take(solo); if (/arena=|room=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); go('menu'); list() }
function fail(m) { const f = $('#fail'); f.textContent = plain(m); f.hidden = false; clearTimeout(fail.t); fail.t = setTimeout(() => { f.hidden = true }, 6000) }

function go(to) {
  if (to !== 'play') talk(false)
  state = to
  document.body.dataset.state = to
  touch.forget()
  if (to !== 'play' && document.pointerLockElement) document.exitPointerLock()
}
const sleep = ms => new Promise(r => setTimeout(r, ms))
const status = s => put($('#here'), s)
function begin() { localStorage.royaleName = $('#name').value.trim(); sound.start(); $('#fail').hidden = true }
// Fullscreen falls back to the phone's own rotation setting, so the way it was held is kept. Only a fullscreen page may; iPhones have neither.
async function widen() {
  const held = innerWidth > innerHeight ? 'landscape' : 'portrait'
  try { await document.documentElement.requestFullscreen(); await screen.orientation.lock(held) } catch {}
}
function dive() {
  go('play')
  if (phone) widen(); else $('#hell').requestPointerLock?.()?.catch?.(() => {})
}
const first = (watch, password) => { const name = $('#name').value.trim(); return [...password ? [tell(6, password)] : [], ...watch ? [tell(3, name)] : [join(name), dressed()]] }
// Comes in, or changes from a watcher into a demon.
const come = () => { arena.say(join($('#name').value.trim())); arena.say(dressed()) }

// Nowhere is an arena of one's own.
async function descend(where, watch, password, tries = 0) {
  waiting++
  begin()
  if (!where) { if (!watch) come(); return dive() }
  const { room, at, meeting } = place(where)
  if (room) return enter(room, meeting, watch, password)
  // A server wants three seconds between one try and the next.
  await sleep(asked + 3100 - performance.now())
  take(() => far(at, first(watch, password), async why => {
    if (SOON.test(why)) { if (tries > 4) return fail(why); status('waiting for a turn...'); await sleep(500 + Math.random() * 2500); return state === 'menu' && descend(where, watch, password, tries + 1) }
    const p = await password_(why); if (p) descend(where, watch, p)
  }, () => reborn(at, said[34] === 2, password)))
  status('')
  location.hash = `arena=${at}`
  dive()
}

// The arena made way for a new version. Waits for it, and goes back in. A server's own page is new as well.
let reborn_ = 0, waiting = 0
async function reborn(at, watch, password) {
  const turn = ++waiting
  ending = ''; reborn_ = performance.now() + 60000
  home(); status('A new version is starting. You rejoin automatically...')
  // Not everybody at once.
  await sleep(4000 + Math.random() * 3000)
  for (let k = 0; k < 60 && turn === waiting && state === 'menu'; k++) {
    if ((await ask1(`${site(at)}/arena.json`))?.most) {
      if (turn !== waiting || state !== 'menu') return
      if (at !== location.host) return descend(at, watch, password)
      sessionStorage.royaleBack = JSON.stringify({ at, watch, password, by: Date.now() + 60000 })
      return location.reload()
    }
    await sleep(1500 + Math.random() * 1000)
  }
  if (turn === waiting && state === 'menu') { status(''); fail('The arena has not come back. Try again later.') }
}

let going = null
async function enter(code, meeting, watch, password, tries = 0) {
  waiting++
  if (!meeting) return fail('Rooms need a meeting place, and this page has none.')
  going?.close()
  status(`knocking at ${code}...`)
  await sleep(asked + 3100 - performance.now())
  asked = performance.now()
  const g = going = visit(address(meeting).replace(/arena$/, 'rooms'), code, {
    async room({ name, locked, version }) {
      if (version !== SPEAKS) { g.close(); status(''); fail('That room runs another version of the game. Reload the page, or ask its host to.'); return false }
      if (locked && !password) { password = await password_(`${tidy(name)} has a password.`); if (!password) { g.close(); status(''); return false } }
      status(`finding a way to ${tidy(name)}...`)
      return true
    },
    open() {
      status('')
      take(() => ({ kind: 'guest', say: g.say, leave() { g.close(); home() }, close: g.close }))
      for (const m of first(watch, password)) g.say(m)
      location.hash = `room=${code}${meeting === meets() ? '' : `&home=${meeting}`}`
      dive()
    },
    frame(data) { if (!isFrame(data)) { g.close(); home(); return fail('That room makes no sense.') } hear(data); const got = seen(data); if (got) g.say(got) },
    async lost(why, n) {
      status('')
      if (arena.say === g.say) home()
      if (SOON.test(why) && tries < 5) { status('waiting for a turn...'); await sleep(500 + Math.random() * 2500); if (going === g && state === 'menu') enter(code, meeting, watch, password, tries + 1) }
      else if (n === LOCKED) { const p = await password_(why); if (p) enter(code, meeting, watch, p) } else fail(why || 'The room is gone.')
    }
  })
}

function password_(why) {
  const d = $('#lock'), i = $('#key')
  put($('#why'), plain(why)); i.value = ''; d.returnValue = ''; d.showModal(); i.focus()
  return new Promise(r => { d.onclose = () => r(d.returnValue === 'ok' ? i.value : '') })
}

// Rooms
// -----
// Where rooms are listed: the page's own server, or the one it was told of.
const hash = new URLSearchParams(location.hash.slice(1))
// Undefined until the page knows whether a server handed it out.
let here
// A server's own page uses that server. The name in the page is for one that comes from elsewhere.
const given = ask.get('home'), usual = document.querySelector('meta[name=royale-home]').content
const meets = () => given ?? (here?.rooms ? location.host : usual)
const site = a => address(a).replace(/^ws/, 'http').replace(/\/arena$/, '')

// What somebody typed or was sent: a link, a room's code, or an address.
function place(s) {
  s = s.trim()
  const p = new URLSearchParams(s.includes('#') ? s.slice(s.indexOf('#') + 1) : '')
  if (p.get('room')) return { room: p.get('room'), meeting: p.get('home') ?? (meets() || hash.get('home')) }
  if (p.get('arena')) return { at: p.get('arena') }
  if (/^[a-z]+-[a-z0-9]{6}$/i.test(s)) return { room: s.toLowerCase(), meeting: hash.get('home') ?? meets() }
  return { at: s }
}

const ask1 = (url, ms = 4000) => fetch(url, { signal: AbortSignal.timeout(ms), credentials: 'omit' }).then(r => r.ok ? r.json() : null).catch(() => null)
// The public arena, while it lets anybody in.
let pit = null
async function list() {
  if (here === undefined && !given) return
  const at = meets()
  $('#host').hidden = !at
  if (!at || document.hidden || state !== 'menu') return
  const [mine, all] = await Promise.all([ask1(`${site(at)}/arena.json`), ask1(`${site(at)}/rooms.json`)])
  const far = await Promise.all(some(all?.arenas, 30).filter(a => typeof a === 'string' && a !== at).map(async a => [a, await ask1(`${site(a)}/arena.json`)]))
  if (at !== meets()) return
  pit = mine?.version === SPEAKS && !mine.locked && mine.players < mine.most ? at : null
  const rows = [[at, mine], ...far].filter(([, a]) => a && a.most).map(([where, a]) => ({ ...a, where, kind: 'server' })).concat(some(all?.rooms, 300).map(r => ({ ...r, where: r.code, kind: 'room' })))
  fill($('#rooms'), rows, r => {
    const li = document.createElement('li'), go = document.createElement('button'), look = document.createElement('button'), what = document.createElement('span'), name = document.createElement('b')
    name.textContent = tidy(plain(r.name)); what.textContent = `${+r.players} of ${+r.most}${r.locked ? ', password' : ''}${r.kind === 'room' ? ", in somebody's browser" : ''}`
    go.textContent = 'join'; look.textContent = 'watch'
    const no = r.version !== SPEAKS || r.players >= r.most
    if (r.version !== SPEAKS) what.textContent += ', another version'
    go.disabled = look.disabled = no
    go.onclick = () => asMe(() => descend(r.where)); look.onclick = () => descend(r.where, true)
    li.append(name, what, go, look); return li
  })
}
setInterval(list, 10000)

const invitation = code => `${location.origin}${location.pathname}#room=${code}${ask.has('home') ? `&home=${meets()}` : ''}`
$('#host').onclick = () => { $('#rname').value ||= `${$('#name').value.trim() || 'Nameless'}'s pit`; $('#open').showModal() }
$('#openform').onsubmit = e => {
  if (e.submitter?.value !== 'ok') return
  begin()
  const d = $('#ready'), box = $('#link')
  box.value = ''; put($('#readywhat'), 'Opening the gates...'); $('#goin').disabled = true; d.showModal()
  take(() => solo({
    home: meets(), name: $('#rname').value.trim(), password: $('#rkey').value, most: Math.max(2, Math.min(50, +$('#rmost').value || 8)), listed: $('#rlisted').checked,
    code(c) {
      box.value = $('#link2').value = invitation(c); $('#invite').hidden = false; $('#goin').disabled = false
      put($('#readywhat'), 'Send this to whoever you want to fight. The arena runs in this browser: keep the tab open.')
    },
    trouble(why) { d.close(); home(); fail(why) }
  }))
  $('#rkey').value = ''
}
$('#ready').onclose = () => { if (arena.kind !== 'host') return; if ($('#goin').disabled) return home(); asMe(() => { come(); dive() }) }
document.querySelectorAll('.copy').forEach(e => { e.onclick = async () => { const i = e.parentElement.querySelector('input'); try { await navigator.clipboard.writeText(i.value) } catch { i.select(); document.execCommand('copy') }; e.textContent = 'copied'; setTimeout(() => { e.textContent = 'copy' }, 1500) } })
addEventListener('beforeunload', e => { if (arena?.door?.guests) e.preventDefault() })
addEventListener('pagehide', () => arena?.close())

// Company
// -------
let crew = '', typing = false
function talk(on) {
  if (typing === on) return
  typing = on; touch.forget()
  document.body.classList.toggle('typing', on)
  if (on) $('#say').focus(); else { $('#say').blur(); $('#say').value = '' }
}
function line(name, words, kind = '') {
  const li = document.createElement('li'), who = document.createElement('b'), at = $('#said')
  li.className = kind; who.textContent = name; li.append(...name ? [who, ' ', words] : [words])
  at.append(li); while (at.children.length > 60) at.firstChild.remove()
  at.scrollTop = at.scrollHeight
  setTimeout(() => li.classList.add('old'), 14000)
}
$('#sayform').onsubmit = e => {
  e.preventDefault()
  const s = $('#say').value.trim()
  if (/^\/owner\s+/.test(s)) arena.say(tell(9, s.replace(/^\/owner\s+/, '')))
  else if (s.startsWith('/')) line('', 'The only command is /owner, with the key the server printed.', 'note')
  else if (s) arena.say(tell(7, s))
  talk(false)
}
$('#say').onblur = () => talk(false)
$('#chat').onclick = () => talk(!typing)
function company() {
  const news = text(R.words.now.slice(0, b.x.view_talk(view, R.words.at, R.words.n)))
  if (arena.kind === 'solo') return
  for (const l of news.split('\n')) { const [from, name, words] = l.split('\t'); if (words) line(+from === 65535 ? '' : name, words, +from === 65535 ? 'note' : '') }
  const now = text(R.words.now.slice(0, b.x.view_room(view, R.words.at, R.words.n)))
  if (now === crew) return
  crew = now
  const [head, ...all] = now.split('\n').filter(Boolean).map(l => l.split('\t'))
  if (!head) return
  arena.door?.players(+head[2])
  put($('#crewname'), `${head[3]}: ${head[2]} here`)
  fill($('#crew'), all, ([n, bits, name]) => {
    const li = document.createElement('li'), who = document.createElement('span')
    who.textContent = called(name, bits)
    li.append(who)
    if (head[0] === '1' && !(bits & 3)) { const out = document.createElement('button'); out.textContent = 'throw out'; out.onclick = () => { if (out.textContent === 'sure?') arena.say(cast(+n)); else { out.textContent = 'sure?'; setTimeout(() => { out.textContent = 'throw out' }, 3000) } }; li.append(out) }
    return li
  })
}

// The dead, and those who only came to watch, press the same keys for other things.
let watching = 0, since = 0, before = 0
function ask_(what) { if (what === 2 && said[34] === 2) asMe(come); else arena.say(word(what)) }
function spectate(s, t) {
  if (said[34] !== watching) { watching = said[34]; since = t; document.body.dataset.watch = watching; document.querySelectorAll('.again').forEach(e => put(e, watching === 2 ? 'join in' : 'rise again')) }
  const now = (s[4] & 32 ? 4 : 0) | (s[4] & 1 || !phone && s[0] > .5 ? 2 : 0) | (s[4] & 2 || !phone && s[0] < -.5 ? 1 : 0), fresh = now & ~before
  before = now
  // Whoever was jumping when they died didn't ask for anything.
  if (!watching || state !== 'play' || t - since < 500) return
  if (fresh & 4) ask_(2); else if (fresh & 2) ask_(1); else if (fresh & 1) ask_(0)
}
document.querySelectorAll('[data-say]').forEach(e => { e.onclick = () => ask_(+e.dataset.say) })

// Pictures
// --------
const stats = { arena: 0, frame: 16, view: 0 }
// Thumbs get help with aiming, unless told not to.
const helped = +(ask.get('help') ?? (phone ? 1 : 0))
let ending = ''
let quality = +(ask.get('quality') ?? localStorage.royaleQuality ?? (phone ? .45 : 1)), sure = 0, last = performance.now(), owed = 0, tilesDue = true, words = '', heads = [], beat = 0
const fixed = ask.has('quality'), said = new Float32Array(272)

function frame(t) {
  requestAnimationFrame(frame)
  const dt = Math.min((t - last) / 1000, .1)
  if (dt <= 0) return
  last = t
  // Draws less when it can't keep up, and tries for more now and then.
  stats.frame += (dt * 1000 - stats.frame) * .05
  if (!fixed && !document.hidden && t - sure > 1500) {
    if (stats.frame > 24 && quality > .15) { quality = Math.max(.15, quality * .82); sure = t; localStorage.royaleQuality = quality }
    else if (stats.frame < 17.6 && quality < 1 && t - sure > 9000) { quality = Math.min(1, quality * 1.08); sure = t }
  }
  const began = performance.now(), scale = Math.min(devicePixelRatio, 2) * (.5 + .5 * quality), cap = Math.min(1, 2200 / (Math.max(innerWidth, innerHeight) * scale))
  paint.size(Math.round(innerWidth * scale * cap), Math.round(innerHeight * scale * cap), quality > .6 ? 4 : 0)

  const s = touch.read(dt)
  spectate(s, t)
  if (state !== 'play') { s.fill(0); s[2] = state === 'dress' ? 0 : dt * .07 }
  R.now.now.set([dt, Math.min(owed / TICK, 1), innerWidth, innerHeight, quality, ...s, helped])
  owed += dt
  if (state === 'play') {
    while (owed >= TICK) {
      owed -= TICK
      const n = b.x.view_act(view, R.words.at, 64)
      if (n) arena.say(R.words.now.slice(0, n))
    }
  } else owed = TICK
  b.x.view_frame(view, R.now.at, 12, R.uni.at, 96, R.land.at, R.land.n, R.souls.at, R.souls.n, R.cubes.at, R.cubes.n, R.fx.at, R.fx.n, R.cues.at, R.cues.n, R.said.at, 272)
  said.set(R.said.now)
  if (!said[24]) return
  document.body.classList.add('ready')
  for (let k = 0; k < (tilesDue ? 16 : 2); k++) {
    const n = b.x.view_tiles(view, R.ids.at, 256, R.px.at, 65536)
    if (n) paint.tiles(R.ids.now, new Uint8Array(b.x.memory.buffer, R.px.at, 65536 * 4), n)
    if (n < 256) { tilesDue = false; break }
  }
  const counts = [...said.slice(40, 104)], souls = counts.reduce((a, c) => a + c)
  paint.ready(counts)
  paint.draw({
    u: R.uni.now, landData: R.land.now.subarray(0, (said[5] + said[6]) * 4), seen: said[5], shaded: said[6], soulData: R.souls.now.subarray(0, souls * 16), counts, arms: said.subarray(104, 272),
    cubeData: R.cubes.now.subarray(0, said[4] * 8), cubeCount: said[4], fxData: R.fx.now.subarray(0, said[7] * 12), fxCount: said[7]
  })
  const cues = R.cues.now
  for (let k = 0; k < said[22]; k++) sound.play(...cues.subarray(k * 4, k * 4 + 4))
  hud(t)
  stats.view += (performance.now() - began - stats.view) * .05
}

// Words
// -----
const el = Object.fromEntries(['rank', 'blood', 'next', 'title', 'sub', 'relic', 'crowd', 'foe'].map(k => [k, $(`#${k}`)]))
const put = (e, s) => { if (e.holds !== s) { e.holds = s; write(e, s) } }
// Names of demons nobody plays come with a mark, which becomes a small picture.
function write(e, s) {
  const [first, ...rest] = s.split('⚙')
  e.textContent = first
  for (const r of rest) { const i = document.createElement('span'); i.className = 'bot'; i.role = 'img'; i.ariaLabel = 'bot'; e.append(i, r) }
}
const glass = $('#map').getContext('2d'), mapped = glass.createImageData(160, 160)
let drawn = 0
// What the music should be. A frenzy goes on for a while once it begins, and after a long one there is a rest from it.
let until = 0, onset = 0, rest = 0
function mood(h) {
  if (state === 'menu') return 'menu'
  if (said[16] > 0) return 'altar'
  if (h > until) onset = h
  if (h - onset > 38) { until = 0; rest = h + 25 }
  if (said[15] === 2 && h > rest && (said[33] >= 5 || said[8] < .3)) until = h + 7
  return h < until ? 'frenzy' : 'battle'
}
function hud(t) {
  const style = document.documentElement.style
  style.setProperty('--hp', said[8]); style.setProperty('--full', said[9]); style.setProperty('--rite', said[16])
  style.setProperty('--foe', Math.max(said[31], 0)); style.setProperty('--steed', said[32])
  style.setProperty('--from', `${said[35]}rad`); style.setProperty('--struck', said[36])
  $('#wave').style.setProperty('--wait', said[10]); $('#slam').style.setProperty('--wait', said[11]); $('#dash').style.setProperty('--wait', said[12])
  const h = t / 1000, slow = said[8] < .35 && said[15] === 2
  if (slow && h - beat > .85) { beat = h; sound.play(10, .35, 0, 1.6) }
  const heard = sound.mood(mood(h))
  sound.levels({ drone: heard ? .2 : .55, drums: heard ? 0 : state === 'play' ? .25 + .3 * said[21] : .22, frenzy: !heard && state === 'play' ? Math.max(0, said[21] - .35) * .9 : 0, rite: said[16] > 0 ? heard ? .25 : .75 : 0, tide: said[26] * .5 })
  for (const e of heads) { const at = e.at; e.style.transform = `translate(${at[0] * innerWidth}px,${at[1] * innerHeight}px)` }
  if (t - drawn < 90) return
  drawn = t
  document.body.dataset.rank = said[13]; document.body.dataset.life = said[15]; document.body.dataset.relic = said[14]; document.body.dataset.ride = said[30]
  document.body.classList.toggle('hunted', said[31] >= 0)
  document.body.classList.toggle('praying', said[16] > 0)
  const now = text(R.words.now.slice(0, b.x.view_words(view, R.words.at, R.words.n)))
  if (now !== words) {
    words = now
    const notes = [], lords = []
    ending = ''
    for (const line of now.split('\n')) {
      const [k, ...v] = line.split('\t')
      if (el[k]) put(el[k], k === 'sub' ? touched(v[0]) : v[0])
      else if (k === 'ending') ending = v[0]
      else if (k === 'note' || k === 'mine') notes.push([k, v[0]])
      else if (k.startsWith('lord')) lords.push([k, ...v])
    }
    $('#title').parentElement.classList.toggle('up', !!el.title.textContent)
    $('#ending').hidden = !ending
    if (ending) put($('#ending'), `New version in ${Math.floor(ending / 60)}:${String(ending % 60).padStart(2, '0')}. Everybody starts over, and you rejoin automatically.`)
    fill($('#notes'), notes, ([k, s]) => { const p = document.createElement('p'); p.className = k; write(p, s); return p })
    fill($('#lords'), lords, ([k, n, r, p]) => { const li = document.createElement('li'); li.className = `${k} ${r}`; for (const s of [n, p]) { const i = document.createElement('span'); write(i, s); li.append(i) } return li })
  }
  names()
  company()
  b.x.view_map(view, 160, R.map.at, 25600)
  new Uint32Array(mapped.data.buffer).set(R.map.now); glass.putImageData(mapped, 0, 0)
  if (ask.has('stats')) put($('#stats'), `${(1000 / stats.frame).toFixed(0)} fps, page ${stats.view.toFixed(1)} ms, arena ${stats.arena.toFixed(1)} ms, quality ${quality.toFixed(2)}, demons ${[0, 7, 14, 21].map(k => said.slice(40 + k, 47 + k).reduce((a, c) => a + c)).join('/')}, beasts ${said.slice(68, 104).reduce((a, c) => a + c)}, bits ${said[4]}, ground ${said[5]}+${said[6]}`)
}
function fill(at, rows, make) { at.replaceChildren(...rows.map(make)) }
function names() {
  const lines = state === 'play' ? text(R.words.now.slice(0, b.x.view_heads(view, R.words.at, R.words.n))).split('\n').filter(Boolean) : []
  while (heads.length < lines.length) { const e = document.createElement('div'); e.innerHTML = '<b></b><i></i>'; $('#heads').append(e); heads.push(e) }
  while (heads.length > lines.length) heads.pop().remove()
  lines.forEach((l, i) => {
    const [at, name] = l.split('\t'), [x, y, hp, rank, player] = at.split(' ').map(Number), e = heads[i]
    e.at = [x / 1e4, y / 1e4]; e.className = `r${rank}${player ? ' player' : ''}`
    put(e.firstChild, name); e.lastChild.style.setProperty('--hp', hp / 100)
  })
}

function hall() {
  const list = $('#gods'), gods = text(R.words.now.slice(0, b.x.view_hall(view, R.words.at, R.words.n))).split('\n').filter(Boolean).map(l => l.match(/^(\d+) (\d+) (\d+) (\d+) (\d+) (.*)$/)?.slice(1)).filter(Boolean)
  $('#hall').showModal()
  fill(list, gods, g => {
    const li = document.createElement('li'), name = document.createElement('b'), rest = document.createElement('span')
    name.textContent = g[g.length - 1]
    rest.textContent = `${new Date(+g[0] * 1000).toLocaleDateString(undefined, { dateStyle: 'medium' })}, after ${Math.round(+g[1] / 60)} min and ${g[2]} kills among ${g[3]} souls`
    li.append(name, rest); return li
  })
  $('#nogods').hidden = gods.length > 0
}

// Who to be
// ---------
let came = 'menu', next = null
// Whoever plays for the first time says who they are before they come in.
function asMe(f) { if (dress.chosen) return f(); next = f; came = state; go('dress'); dress.open() }
const dress = dresser($('#dress'), {
  pack: l => b.x.view_guise(...l), mirror: (...a) => b.x.view_mirror(view, ...a),
  done() {
    dress.close(); held(); if (said[34] !== 2 && arena?.kind) arena.say(dressed()); go(came)
    const f = next; next = null
    if (f) f(); else if (came === 'play' && !phone) $('#hell').requestPointerLock?.()?.catch?.(() => {})
  },
  // Rather not.
  back() { dress.close(); next = null; if (came === 'menu' && arena.kind === 'host') home(); else go(came) }
})
const held = () => { document.querySelectorAll('.who').forEach(e => put(e, !dress.chosen ? 'choose your demon' : `${dress.name}, with ${/^[aeiou]/i.test(dress.arm) ? 'an' : 'a'} ${dress.arm.toLowerCase()}: change`)); const arm = dress.arm.split(' ').at(-1), push = $('#thumbs [data-push="1"]'); push.textContent = arm; push.style.fontSize = arm.length > 7 ? '15px' : ''; put($('#armed'), dress.arm.toLowerCase()) }
document.querySelectorAll('.who').forEach(e => { e.onclick = () => { came = state; go('dress'); dress.open() } })
held()

// Doors
// -----
$('#name').value = localStorage.royaleName ?? ''
$('#alone').onclick = () => asMe(() => descend())
$('#look').onclick = () => descend(pit, true)
// Among others if there is a way in, else alone.
$('#fight').onclick = () => asMe(async () => {
  if (!pit) { status('looking for the public arena...'); await known; await list(); status('') }
  if (state === 'play') return
  const at = pit
  descend(at)
  if (!at) fail('The public arena can\'t be reached. You are alone with the demons.')
})
$('#enter').onsubmit = e => { e.preventDefault(); const a = $('#where').value.trim(); if (a) e.submitter?.value === 'watch' ? descend(a, true) : asMe(() => descend(a)); else $('#where').focus() }
document.querySelectorAll('.hall').forEach(e => { e.onclick = hall })
$('#back').onclick = () => { go('play'); if (!phone) $('#hell').requestPointerLock?.()?.catch?.(() => {}) }
$('#leave').onclick = () => { arena.leave(); go('menu'); list() }
for (const k of ['much', 'din']) { const all = document.querySelectorAll(`.tune .${k}`); all.forEach(e => { e.value = sound[k]; e.oninput = () => { sound[k] = +e.value; all.forEach(o => { o.value = e.value }) } }) }
const mute = () => document.querySelectorAll('.mute').forEach(e => { e.textContent = sound.on ? 'sound on' : 'sound off' })
document.querySelectorAll('.mute').forEach(e => { e.onclick = () => { sound.start(); sound.toggle(); mute() } }); mute()
$('#pause').onclick = () => go('pause')
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return
  if (e.code === 'Escape' && state === 'play') go('pause')
  if (e.code === 'Escape' && state === 'dress') dress.leave()
  if ((e.code === 'Enter' || e.code === 'KeyT') && state === 'play' && arena.kind !== 'solo') { e.preventDefault(); talk(true) }
  if (e.code === 'KeyM') { sound.toggle(); mute() }
  if (e.code === 'KeyH' && state !== 'play' && state !== 'dress' && !$('#hall').open) hall()
})
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && !phone) go('pause') })
document.addEventListener('visibilitychange', () => sound.quiet(document.hidden))

// A server that hands out this page is an arena too, and a meeting place.
const wanted = hash.get('arena'), invited = hash.get('room')
if (wanted) $('#where').value = wanted
if (invited) { $('#where').value = invited; $('#menu').classList.add('invited'); status('You are invited. Say who you are, and join.') }
const link = location.hash
home()
if (wanted || invited) history.replaceState(null, '', link)
requestAnimationFrame(frame)
const known = ask1('arena.json').then(a => { here = a?.most ? a : null; if (here) { if (!wanted && !invited) $('#where').value = location.host } list() })
const back = JSON.parse(sessionStorage.royaleBack ?? 'null')
delete sessionStorage.royaleBack
if (back && back.by > Date.now()) {
  descend(back.at, back.watch, back.password)
}
// A browser keeps a page silent until it is touched.
for (const k of ['pointerup', 'keydown']) addEventListener(k, () => sound.start(), { once: true })
globalThis.royale = { stats, said, get arena() { return arena }, get state() { return state }, b, get view() { return view }, R, paint }
