// Runs the shaders that view/ wrote on the lists that view/ filled. Nothing here knows what a demon is.
import { text } from './blood.js'

const SHADE = 2048
export const CELLS = [.055, .12, .24, .48]

export function painter(canvas, b) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) throw new Error('This needs WebGL 2.')
  const deep = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
  const COLOUR = deep ? gl.RGBA16F : gl.RGBA8
  const src = i => { const r = b.room(Uint8Array, 40000), n = b.x.view_shader(i, r.at, r.n), s = text(r.now.slice(0, n)); r.free(); return s }

  function program(v, f) {
    const p = gl.createProgram()
    for (const [kind, i] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(kind)
      gl.shaderSource(s, src(i)); gl.compileShader(s); gl.attachShader(p, s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`shader ${i}: ${gl.getShaderInfoLog(s)}`)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`shaders ${v}, ${f}: ${gl.getProgramInfoLog(p)}`)
    const at = {}
    for (const n of ['U', 'into_shadow', 'cell', 'px', 'first']) at[n] = gl.getUniformLocation(p, n)
    gl.useProgram(p)
    for (const [n, unit] of [['ground', 0], ['shade', 1], ['tex', 2], ['bloom', 3], ['fog', 4]]) { const l = gl.getUniformLocation(p, n); if (l) gl.uniform1i(l, unit) }
    return { p, at }
  }
  const P = { ground: program(0, 1), soul: program(2, 3), cube: program(4, 5), fx: program(6, 7), sea: program(8, 9), sky: program(10, 11),
    bright: program(12, 13), spread: program(14, 15), final: program(16, 17), groundShade: program(0, 18), soulShade: program(2, 18) }

  const texture = (unit, fmt, w, h, filter, levels = 1) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }
  const target = (t, kind = gl.COLOR_ATTACHMENT0) => {
    const f = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, kind, gl.TEXTURE_2D, t, 0)
    return f
  }
  const ground = texture(0, gl.RGBA8UI, 1024, 1024, gl.NEAREST)
  // The grid that noise() smooths between.
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_3D, gl.createTexture())
  const grid = new Float32Array(64 ** 3)
  for (let i = 0; i < grid.length; i++) { let h = Math.imul(i + 1, 374761393); h = Math.imul(h ^ h >>> 13, 1274126177); grid[i] = ((h ^ h >>> 16) >>> 8) / 16777215 }
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R16F, 64, 64, 64); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 64, 64, 64, gl.RED, gl.FLOAT, grid)
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR)
  const shade = texture(1, gl.DEPTH_COMPONENT24, SHADE, SHADE, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  const shadeInto = target(shade, gl.DEPTH_ATTACHMENT)
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE)

  // Lists that change every frame, and the demon's four cuts that never do.
  const stream = (attrs, floats) => {
    const vao = gl.createVertexArray(), buf = gl.createBuffer()
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    const aim = first => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); attrs.forEach((a, i) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, floats * 4, (first * floats + i * 4) * 4); gl.vertexAttribDivisor(a, 1) }) }
    aim(0)
    return { vao, buf, aim, fill(data) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW) } }
  }
  const land = stream([0], 4), cubes = stream([0, 1], 8), fx = stream([0, 1, 2], 12), souls = stream([1, 2, 3, 4], 16)
  const cuts = CELLS.map((_, i) => {
    const r = b.room(Float32Array, 1 << 20), n = b.x.view_model(i, r.at, r.n)
    const buf = gl.createBuffer()
    gl.bindVertexArray(souls.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, r.now.subarray(0, n), gl.STATIC_DRAW)
    // Where the parts of each rank end: first those everybody has, then those of each weapon.
    const v = r.now, groups = Array.from({ length: 7 }, () => ({ from: -1, ends: Array(7).fill(0) }))
    for (let j = 0; j < n; j += 4) {
      const kit = v[j + 3] >> 14, g = groups[kit > 0 && kit < 7 ? kit : 0]
      if (g.from < 0) g.from = j / 4
      g.ends[(v[j + 3] >> 8) & 7] = j / 4 + 1 - g.from
    }
    for (const g of groups) for (let j = 1; j < 7; j++) g.ends[j] ||= g.ends[j - 1]
    r.free()
    return { buf, groups }
  })
  // A beast is cut the first time one is seen: seven kinds of four cuts, after the demon's own four.
  const beasts = []
  const beast = i => beasts[i] ??= (() => {
    const r = b.room(Float32Array, 1 << 21), n = b.x.view_model(4 + i, r.at, r.n), buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, r.now.subarray(0, n), gl.STATIC_DRAW)
    r.free()
    return { buf, end: n / 4 }
  })()
  const none = gl.createVertexArray()

  let W = 0, H = 0, S = 0, frame = null
  function size(w, h, samples) {
    if (w === W && h === H && samples === S) return
    W = w; H = h; S = samples; canvas.width = w; canvas.height = h
    frame?.drop()
    const made = [], tex = (...a) => { const t = texture(...a); made.push(['Texture', t]); return t }
    const into = t => { const f = target(t); made.push(['Framebuffer', f]); return f }
    const flat = tex(2, COLOUR, w, h, gl.LINEAR), flatInto = into(flat)
    const solid = gl.createFramebuffer(); made.push(['Framebuffer', solid])
    gl.bindFramebuffer(gl.FRAMEBUFFER, solid)
    for (const [fmt, kind] of [[COLOUR, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
      const r = gl.createRenderbuffer(); made.push(['Renderbuffer', r])
      gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, kind, gl.RENDERBUFFER, r)
    }
    const steps = []
    for (let i = 1; i <= 6; i++) { const sw = Math.max(w >> i, 2), sh = Math.max(h >> i, 2), t = tex(3, COLOUR, sw, sh, gl.LINEAR); steps.push({ t, into: into(t), w: sw, h: sh }) }
    frame = { flat, flatInto, solid, steps, drop: () => made.forEach(([k, o]) => gl[`delete${k}`](o)) }
  }

  const use = (p, u) => { gl.useProgram(p.p); if (p.at.U) gl.uniform4fv(p.at.U, u) }
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t) }

  function demons(p, counts, arms, u, shadow) {
    use(p, u); gl.uniform1i(p.at.into_shadow, shadow)
    gl.bindVertexArray(souls.vao)
    let first = 0
    counts.forEach((n, k) => {
      const wild = k >= 28, near = wild ? k % 4 : Math.floor(k / 7), i = shadow ? Math.min(near + 1, 3) : near
      // The shadow of a far demon is a pixel; it does without.
      if (n && !(shadow && near > 2)) {
        const m = wild ? beasts[k - 28 + i - near] : cuts[i]
        gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 0)
        souls.aim(first); gl.uniform1f(p.at.cell, CELLS[i])
        if (wild) gl.drawArraysInstanced(gl.TRIANGLES, 0, m.end, n)
        else {
          gl.drawArraysInstanced(gl.TRIANGLES, 0, m.groups[0].ends[k % 7], n)
          // Whoever holds the same thing stands together.
          for (let a = 0, at = first; a < 6; a++) {
            const some = arms[k * 6 + a], g = m.groups[a + 1]
            if (some) { souls.aim(at); gl.drawArraysInstanced(gl.TRIANGLES, g.from, g.ends[k % 7], some) }
            at += some
          }
        }
      }
      first += n
    })
  }

  return {
    gl, size, cuts,
    // Before the lists of a frame are taken: cutting may move the module's memory from under them.
    ready(counts) { gl.bindVertexArray(none); counts.forEach((n, k) => { if (n && k >= 28) { beast(k - 28); if (k % 4 < 3) beast(k - 27) } }) },
    tiles(ids, px, n) {
      bind(0, ground)
      for (let k = 0; k < n; k++) gl.texSubImage2D(gl.TEXTURE_2D, 0, ids[k] % 64 * 16, (ids[k] >> 6) * 16, 16, 16, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, px, k * 1024)
    },
    draw({ u, landData, seen, shaded, soulData, counts, arms, cubeData, cubeCount, fxData, fxCount }) {
      land.fill(landData); souls.fill(soulData); cubes.fill(cubeData); fx.fill(fxData)
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true)
      if (shaded) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadeInto); gl.viewport(0, 0, SHADE, SHADE); gl.clear(gl.DEPTH_BUFFER_BIT)
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3)
        bind(1, null)
        use(P.groundShade, u); gl.uniform1i(P.groundShade.at.into_shadow, 1)
        gl.bindVertexArray(land.vao); land.aim(seen); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18 * 256, shaded)
        demons(P.soulShade, counts, arms, u, 1)
        gl.disable(gl.POLYGON_OFFSET_FILL)
      }
      bind(1, shade)
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame.solid); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.CULL_FACE); demons(P.soul, counts, arms, u, 0); gl.disable(gl.CULL_FACE)
      use(P.ground, u); gl.uniform1i(P.ground.at.into_shadow, 0)
      gl.bindVertexArray(land.vao); land.aim(0); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18 * 256, seen)
      if (cubeCount) { use(P.cube, u); gl.bindVertexArray(cubes.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, cubeCount) }
      gl.bindVertexArray(none); use(P.sky, u); gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      use(P.sea, u); gl.drawArrays(gl.TRIANGLES, 0, 96 * 96 * 6)
      if (fxCount) { gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.fx, u); gl.bindVertexArray(fx.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 192, fxCount); gl.depthMask(true) }
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame.solid); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame.flatInto)
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST)
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT])

      // Bloom: down six times, and back up adding.
      gl.bindVertexArray(none)
      let from = { t: frame.flat, w: W, h: H }
      gl.useProgram(P.bright.p)
      frame.steps.forEach((s, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, s.into); gl.viewport(0, 0, s.w, s.h); bind(2, from.t); gl.uniform2f(P.bright.at.px, 1 / from.w, 1 / from.h); gl.uniform1f(P.bright.at.first, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); from = s })
      gl.useProgram(P.spread.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      for (let i = frame.steps.length - 1; i > 0; i--) { const s = frame.steps[i], to = frame.steps[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, to.into); gl.viewport(0, 0, to.w, to.h); bind(2, s.t); gl.uniform2f(P.spread.at.px, 1 / s.w, 1 / s.h); gl.drawArrays(gl.TRIANGLES, 0, 3) }
      gl.disable(gl.BLEND)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H)
      bind(2, frame.flat); bind(3, frame.steps[0].t); use(P.final, u); gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  }
}
