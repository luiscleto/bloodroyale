// Keys, mouse and thumbs, as six numbers: right, forward, turn, look up, buttons, zoom.
const SWING = 1, WAVE = 2, SLAM = 4, DASH = 8, RELIC = 16, JUMP = 32, RIDE = 64
const KEYS = { KeyW: [1, 1], ArrowUp: [1, 1], KeyS: [1, -1], ArrowDown: [1, -1], KeyD: [0, 1], ArrowRight: [0, 1], KeyA: [0, -1], ArrowLeft: [0, -1] }
const PUSH = { KeyE: SLAM, ShiftLeft: DASH, ShiftRight: DASH, KeyQ: RELIC, KeyR: RIDE, Space: JUMP, KeyF: WAVE, KeyJ: SWING }

export function hands(canvas, thumbs, playing) {
  const down = new Set(), held = new Map()
  let turn = 0, look = 0, zoom = 0, mouse = 0, tapped = 0, stick = [0, 0]
  const forget = () => { down.clear(); held.clear(); mouse = 0; stick = [0, 0]; thumbs.querySelectorAll('.on').forEach(e => e.classList.remove('on')) }
  addEventListener('keydown', e => {
    if (!playing() || e.target.tagName === 'INPUT') return
    if (KEYS[e.code] || PUSH[e.code]) e.preventDefault()
    if (!e.repeat) tapped |= PUSH[e.code] ?? 0
    down.add(e.code)
  })
  addEventListener('keyup', e => down.delete(e.code))
  addEventListener('blur', forget)
  const bit = b => b === 2 ? WAVE : b === 0 ? SWING : 0
  canvas.addEventListener('mousedown', e => { if (!playing()) return; if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {}); mouse |= bit(e.button); tapped |= bit(e.button) })
  addEventListener('mouseup', e => { mouse &= ~bit(e.button) })
  addEventListener('mousemove', e => { if (playing() && (document.pointerLockElement === canvas || e.buttons)) { turn += e.movementX * .0024; look -= e.movementY * .0022 } })
  addEventListener('contextmenu', e => { if (playing()) e.preventDefault() })
  addEventListener('wheel', e => { if (playing()) zoom += Math.sign(e.deltaY) * .08 }, { passive: true })

  // Left thumb moves, wherever it lands. The right one looks; on a button it does both.
  const knob = thumbs.querySelector('#knob'), ring = thumbs.querySelector('#ring')
  thumbs.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return
    e.preventDefault(); thumbs.setPointerCapture(e.pointerId)
    const push = e.target.closest('[data-push]')
    const t = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, kind: push ? 'push' : e.clientX < innerWidth * .45 ? 'move' : 'look', push }
    if (push) { t.bits = +push.dataset.push; tapped |= t.bits; push.classList.add('on') }
    if (t.kind === 'move') { ring.style.cssText = `left:${t.ox}px;top:${t.oy}px;opacity:1`; knob.style.transform = '' }
    held.set(e.pointerId, t)
  })
  thumbs.addEventListener('pointermove', e => {
    const t = held.get(e.pointerId)
    if (!t) return
    if (t.kind === 'move') {
      let dx = (e.clientX - t.ox) / 52, dy = (e.clientY - t.oy) / 52
      const r = Math.hypot(dx, dy)
      if (r > 1) { dx /= r; dy /= r }
      stick = r < .15 ? [0, 0] : [dx, -dy]
      knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`
    } else { const dx = e.clientX - t.x; turn += dx * .0078 * (1 + Math.min(Math.abs(dx) / 24, 1) * .8); // a flick turns further than a drag
      look -= (e.clientY - t.y) * .005 }
    t.x = e.clientX; t.y = e.clientY
  })
  const up = e => {
    const t = held.get(e.pointerId)
    if (!t) return
    held.delete(e.pointerId)
    if (t.kind === 'move') { stick = [0, 0]; ring.style.opacity = 0 }
    t.push?.classList.remove('on')
  }
  thumbs.addEventListener('pointerup', up); thumbs.addEventListener('pointercancel', up)

  return {
    forget,
    read(dt) {
      let [right, on] = stick, buttons = mouse | tapped
      for (const k of down) { if (KEYS[k]) KEYS[k][0] ? on += KEYS[k][1] : right += KEYS[k][1]; buttons |= PUSH[k] ?? 0 }
      for (const t of held.values()) buttons |= t.bits ?? 0
      const pad = navigator.getGamepads?.()?.find?.(p => p?.mapping === 'standard')
      if (pad) {
        const dead = v => Math.abs(v) < .16 ? 0 : v, on_ = i => pad.buttons[i]?.pressed
        right += dead(pad.axes[0]); on -= dead(pad.axes[1])
        turn += dead(pad.axes[2]) * dt * 3.2; look -= dead(pad.axes[3]) * dt * 2.2
        buttons |= (on_(7) || on_(2) ? SWING : 0) | (on_(6) || on_(3) ? WAVE : 0) | (on_(0) ? JUMP : 0) | (on_(1) ? DASH : 0) | (on_(5) ? SLAM : 0) | (on_(4) ? RELIC : 0) | (on_(11) || on_(12) ? RIDE : 0)
      }
      const out = [right, on, turn, look, buttons, zoom]
      turn = look = zoom = tapped = 0
      return out
    }
  }
}
