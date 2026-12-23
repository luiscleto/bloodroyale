// Ties it together: an arena (a worker of this page, or a server) talks to view/, and view/ says what to draw.
import { wake, text } from './blood.js'
import { painter } from './paint.js'
import { hands } from './hands.js'
import { ears } from './ears.js'

const $ = s => document.querySelector(s), ask = new URLSearchParams(location.search)
const phone = matchMedia('(pointer: coarse)').matches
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
const R = Object.fromEntries(Object.entries({ now: 11, uni: 96, land: 4 * 3000, souls: 16 * 2500, cubes: 8 * 16000, fx: 12 * 3000, cues: 4 * 24, said: 104 }).map(([k, n]) => [k, b.room(Float32Array, n)]))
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

function solo() {
  const w = new Worker('solo.js', { type: 'module' })
  w.onmessage = ({ data }) => {
    if (data.frame) { hear(data.frame); stats.arena = data.ms }
    if (data.hall !== undefined && data.hall !== localStorage.royaleHall) localStorage.royaleHall = data.hall
  }
  w.onerror = e => fail(`The arena broke: ${e.message}`)
  const seed = ask.get('seed') ?? Math.floor(Math.random() * 2 ** 48)
  w.postMessage({ open: true, seed: String(seed), souls: +(ask.get('souls') ?? (phone ? 1000 : 2500)), hall: localStorage.royaleHall ?? '' })
  const awake = () => w.postMessage({ awake: !document.hidden })
  document.addEventListener('visibilitychange', awake)
  return { kind: 'solo', say: m => w.postMessage({ say: m }), leave: () => w.postMessage({ watch: true }), close() { w.terminate(); document.removeEventListener('visibilitychange', awake) }, bless: p => w.postMessage({ bless: p }), summon: (kind, kneel) => w.postMessage({ summon: kind, kneel }) }
}

// As VERSION in hell/wire.blood.
const SPEAKS = 4
function far(where, first) {
  const s = new WebSocket(address(where))
  s.binaryType = 'arraybuffer'
  let open = false, closed = false
  s.onopen = () => { open = true; s.send(first) }
  s.onmessage = e => {
    // The first word is a hello, and says which words the arena speaks.
    const b = new Uint8Array(e.data)
    if (b[0] === 1 && b[4] !== SPEAKS) { closed = true; s.close(); fail(`That arena runs another version of the game. Try its own page: ${where}`); return home() }
    hear(e.data)
  }
  s.onclose = e => { if (!closed) { fail(e.reason || (open ? 'The arena is gone.' : `Nobody answers at ${where}.`)); home() } }
  return { kind: 'far', say: m => { if (s.readyState === 1 && s.bufferedAmount < 4096) s.send(m) }, leave() { closed = true; s.close(); home() }, close() { closed = true; s.close() } }
}
// 0 and 1 look through other eyes, 2 rises from the dead, 3 comes in only to watch.
const word = what => { const r = b.room(Uint8Array, 8), m = r.now.slice(0, b.x.view_say(what, r.at, r.n)); r.free(); return m }
const join = name => b.lend(new TextEncoder().encode(name), (at, n) => { const r = b.room(Uint8Array, 64), k = b.x.view_join(at, n, r.at, r.n), m = r.now.slice(0, k); r.free(); return m })

function home() { arena?.close(); look(); arena = solo(); go('menu') }
function fail(m) { const f = $('#fail'); f.textContent = m; f.hidden = false; clearTimeout(fail.t); fail.t = setTimeout(() => { f.hidden = true }, 6000) }

function go(to) {
  state = to
  document.body.dataset.state = to
  touch.forget()
  if (to !== 'play' && document.pointerLockElement) document.exitPointerLock()
}
function descend(where, watch) {
  const name = $('#name').value.trim()
  localStorage.royaleName = name
  sound.start()
  $('#fail').hidden = true
  if (where) { arena?.close(); look(); arena = far(where, watch ? word(3) : join(name)); location.hash = `arena=${where}` } else if (!watch) arena.say(join(name))
  go('play')
  if (phone) document.documentElement.requestFullscreen?.().catch(() => {}); else $('#hell').requestPointerLock?.()?.catch?.(() => {})
}

// The dead, and those who only came to watch, press the same keys for other things.
let watching = 0, since = 0, before = 0
function ask_(what) { if (what === 2 && said[34] === 2) arena.say(join($('#name').value.trim())); else arena.say(word(what)) }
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
let quality = +(ask.get('quality') ?? localStorage.royaleQuality ?? (phone ? .45 : 1)), sure = 0, last = performance.now(), owed = 0, tilesDue = true, words = '', heads = [], beat = 0
const fixed = ask.has('quality'), said = new Float32Array(104)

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
  if (state !== 'play') { s.fill(0); s[2] = dt * .07 }
  R.now.now.set([dt, Math.min(owed / TICK, 1), innerWidth, innerHeight, quality, ...s])
  owed += dt
  if (state === 'play') {
    while (owed >= TICK) {
      owed -= TICK
      const n = b.x.view_act(view, R.words.at, 64)
      if (n) arena.say(R.words.now.slice(0, n))
    }
  } else owed = TICK
  b.x.view_frame(view, R.now.at, 11, R.uni.at, 96, R.land.at, R.land.n, R.souls.at, R.souls.n, R.cubes.at, R.cubes.n, R.fx.at, R.fx.n, R.cues.at, R.cues.n, R.said.at, 104)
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
    u: R.uni.now, landData: R.land.now.subarray(0, (said[5] + said[6]) * 4), seen: said[5], shaded: said[6], soulData: R.souls.now.subarray(0, souls * 16), counts,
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
const put = (e, s) => { if (e.textContent !== s) e.textContent = s }
const glass = $('#map').getContext('2d'), mapped = glass.createImageData(160, 160)
let drawn = 0
function hud(t) {
  const style = document.documentElement.style
  style.setProperty('--hp', said[8]); style.setProperty('--full', said[9]); style.setProperty('--rite', said[16])
  style.setProperty('--foe', Math.max(said[31], 0)); style.setProperty('--steed', said[32])
  $('#wave').style.setProperty('--wait', said[10]); $('#slam').style.setProperty('--wait', said[11]); $('#dash').style.setProperty('--wait', said[12])
  const h = t / 1000, slow = said[8] < .35 && said[15] === 2
  if (slow && h - beat > .85) { beat = h; sound.play(10, .35, 0, 1.6) }
  sound.levels({ drone: .55, drums: state === 'play' ? .25 + .3 * said[21] : .22, frenzy: state === 'play' ? Math.max(0, said[21] - .35) * .9 : 0, rite: said[16] > 0 ? .75 : 0, tide: said[26] * .5 })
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
    for (const line of now.split('\n')) {
      const [k, ...v] = line.split('\t')
      if (el[k]) put(el[k], v[0])
      else if (k === 'note' || k === 'mine') notes.push([k, v[0]])
      else if (k.startsWith('lord')) lords.push([k, ...v])
    }
    $('#title').parentElement.classList.toggle('up', !!el.title.textContent)
    fill($('#notes'), notes, ([k, s]) => { const p = document.createElement('p'); p.className = k; p.textContent = s; return p })
    fill($('#lords'), lords, ([k, n, r, p]) => { const li = document.createElement('li'); li.className = `${k} ${r}`; for (const s of [n, p]) { const i = document.createElement('span'); i.textContent = s; li.append(i) } return li })
  }
  names()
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

// Doors
// -----
$('#name').value = localStorage.royaleName ?? ''
$('#alone').onclick = () => descend()
$('#look').onclick = () => descend('', true)
$('#enter').onsubmit = e => { e.preventDefault(); const a = $('#where').value.trim(); if (a) descend(a, e.submitter?.value === 'watch'); else $('#where').focus() }
document.querySelectorAll('.hall').forEach(e => { e.onclick = hall })
$('#back').onclick = () => { go('play'); if (!phone) $('#hell').requestPointerLock?.()?.catch?.(() => {}) }
$('#leave').onclick = () => { arena.leave(); go('menu') }
const mute = () => document.querySelectorAll('.mute').forEach(e => { e.textContent = sound.on ? 'sound on' : 'sound off' })
document.querySelectorAll('.mute').forEach(e => { e.onclick = () => { sound.start(); sound.toggle(); mute() } }); mute()
$('#pause').onclick = () => go('pause')
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return
  if (e.code === 'Escape' && state === 'play') go('pause')
  if (e.code === 'KeyM') { sound.toggle(); mute() }
  if (e.code === 'KeyH' && state !== 'play' && !$('#hall').open) hall()
})
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && !phone) go('pause') })
document.addEventListener('visibilitychange', () => sound.quiet(document.hidden))

// A server that hands out this page is an arena too.
const wanted = new URLSearchParams(location.hash.slice(1)).get('arena')
if (wanted) $('#where').value = wanted
else fetch('arena.json').then(r => r.ok ? r.json() : null).then(a => { if (a) { $('#where').value = location.host; put($('#here'), `${a.name}: ${a.players} of ${a.most} players, ${a.souls} souls`) } }).catch(() => {})

home()
requestAnimationFrame(frame)
globalThis.royale = { stats, said, get arena() { return arena }, get state() { return state }, b, get view() { return view }, R, paint }
