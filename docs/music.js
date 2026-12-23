// The score: four loops in one key at 150 beats a minute, so any can take over from any other in the middle of a bar.
// Each is fetched when it is first wanted and forgotten when it has long been silent. The files hold half a second more
// on both sides of the loop, so that what an encoder adds at the ends is never heard.
const BAR = 1.6, SPARE = .5
const MOODS = { menu: 24, battle: 48, frenzy: 24, altar: 48 }

export function music(ctx, out) {
  const all = {}, t0 = ctx.currentTime
  let now = ''
  function get(mood) {
    // Unpacked at 32,000 samples a second, which takes a third less memory than usual: 20 MB for the longest.
    return all[mood] ??= { ready: fetch(`music/${mood}.mp3`, { cache: 'force-cache' }).then(r => r.ok ? r.arrayBuffer() : Promise.reject(Error(r.status)))
      .then(b => new OfflineAudioContext(2, 1, 32000).decodeAudioData(b)).then(b => { all[mood].buffer = b; if (now === mood) play(mood) })
      .catch(() => { setTimeout(() => { delete all[mood] }, 20000) }) }
  }
  function play(mood) {
    const m = all[mood], long = MOODS[mood] * BAR, at = ctx.currentTime + .05
    if (!m.playing) {
      const s = ctx.createBufferSource(), g = ctx.createGain()
      s.buffer = m.buffer; s.loop = true; s.loopStart = SPARE; s.loopEnd = SPARE + long
      g.gain.value = 0; s.connect(g).connect(out); s.start(at, SPARE + (at - t0) % long)
      m.playing = { s, g: g.gain }
    }
    m.playing.g.cancelScheduledValues(at); m.playing.g.setTargetAtTime(1, at, .25)
  }
  function hush(m) {
    const p = m.playing; m.playing = null
    p.g.cancelScheduledValues(ctx.currentTime); p.g.setTargetAtTime(0, ctx.currentTime, .35); p.s.stop(ctx.currentTime + 3)
  }
  return {
    get heard() { return !!all[now]?.playing },
    // Changes the mood. The one before goes on until the new one is there.
    mood(to) {
      if (to !== now) { now = to; if (get(to).buffer) play(to) }
      else if (!all[to]) get(to)
      if (!all[to]?.playing) return
      for (const k in all) if (k !== to) {
        const m = all[k]
        if (m.playing) { hush(m); m.since = ctx.currentTime } else if (m.buffer && ctx.currentTime - m.since > 90) delete all[k]
      }
    }
  }
}
