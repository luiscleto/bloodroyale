import { music } from './music.js'

// Plays what din/ made, and the score. Loops never stop; they only get quieter.
const LOOPS = { drone: 0, drums: 1, frenzy: 2, rite: 16, tide: 20 }

// Two ways to the speaker, each as loud as the player likes. What the fight does is pressed flat by itself, so that a
// hundred axes don't push the music down; the last stage only stops both together from crackling.
export function mixer(ctx, loud) {
  const press = ctx.createDynamicsCompressor(), top = ctx.createDynamicsCompressor(), all = ctx.createGain(), fx = ctx.createGain(), tune = ctx.createGain(), din = ctx.createGain()
  top.threshold.value = -4; top.knee.value = 4; top.ratio.value = 20; top.attack.value = .002; top.release.value = .12
  din.gain.value = .55; din.connect(press).connect(fx).connect(all); tune.connect(all); all.connect(top).connect(ctx.destination)
  fx.gain.value = FX * loud.fx ** 2; tune.gain.value = TUNE * loud.tune ** 2
  return { all, din, fx, tune }
}
const FX = 1, TUNE = 1.2

export function ears() {
  const kept = (k, d) => { const v = parseFloat(localStorage[k]); return v >= 0 && v <= 1 ? v : d }
  let ctx, out, all, fx, score, tune, much = kept('royaleMusic', .8), din = kept('royaleDin', .7), loops = {}, on = localStorage.royaleSound !== 'off'
  const sounds = []
  function start() {
    if (ctx) { ctx.resume(); return }
    ctx = new AudioContext();
    ({ all, din: out, fx, tune } = mixer(ctx, { fx: din, tune: much }))
    all.gain.value = on ? 1 : 0; score = music(ctx, tune)
    const w = new Worker('din.js', { type: 'module' })
    w.onmessage = ({ data: { i, samples } }) => {
      const b = ctx.createBuffer(1, samples.length, 32000)
      b.copyToChannel(samples, 0); sounds[i] = b
      if (!Object.values(LOOPS).every(k => sounds[k]) || loops.drone) return
      const at = ctx.currentTime + .1
      for (const [name, k] of Object.entries(LOOPS)) {
        const s = ctx.createBufferSource(), g = ctx.createGain()
        s.buffer = sounds[k]; s.loop = true; g.gain.value = 0
        s.connect(g).connect(out); s.start(at); loops[name] = g.gain
      }
    }
    w.postMessage(0)
  }
  return {
    start,
    get on() { return on },
    toggle() { on = !on; localStorage.royaleSound = on ? 'on' : 'off'; if (ctx) all.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .05); return on },
    get much() { return much },
    set much(v) { much = v; localStorage.royaleMusic = v; if (ctx) tune.gain.setTargetAtTime(TUNE * v * v, ctx.currentTime, .05) },
    get din() { return din },
    set din(v) { din = v; localStorage.royaleDin = v; if (ctx) fx.gain.setTargetAtTime(FX * v * v, ctx.currentTime, .05) },
    // Whether there is music now, for which the drums make room.
    mood(to) { if (!score || !on || !much || ctx.state !== 'running') return false; score.mood(to); return score.heard },
    quiet(q) { if (ctx) q ? ctx.suspend() : ctx.resume() },
    levels(l) { if (loops.drone) for (const k in l) loops[k].setTargetAtTime(l[k], ctx.currentTime, .4) },
    play(i, gain, pan, rate) {
      if (!ctx || !on || !sounds[i] || ctx.state !== 'running') return
      const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner()
      s.buffer = sounds[i]; s.playbackRate.value = rate; g.gain.value = gain; p.pan.value = pan
      s.connect(g).connect(p).connect(out); s.start()
    }
  }
}
