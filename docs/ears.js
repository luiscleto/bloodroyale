import { music } from './music.js'

// Plays what din/ made, and the score. Loops never stop; they only get quieter.
const LOOPS = { drone: 0, drums: 1, frenzy: 2, rite: 16, tide: 20 }

export function ears() {
  let ctx, out, score, tune, much = +(localStorage.royaleMusic ?? .7), loops = {}, on = localStorage.royaleSound !== 'off'
  const sounds = []
  function start() {
    if (ctx) { ctx.resume(); return }
    ctx = new AudioContext()
    const press = ctx.createDynamicsCompressor()
    out = ctx.createGain(); out.gain.value = on ? .55 : 0
    out.connect(press).connect(ctx.destination)
    tune = ctx.createGain(); tune.gain.value = much; tune.connect(out); score = music(ctx, tune)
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
    toggle() { on = !on; localStorage.royaleSound = on ? 'on' : 'off'; if (ctx) out.gain.setTargetAtTime(on ? .55 : 0, ctx.currentTime, .05); return on },
    get much() { return much },
    set much(v) { much = v; localStorage.royaleMusic = v; if (ctx) tune.gain.setTargetAtTime(v, ctx.currentTime, .05) },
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
