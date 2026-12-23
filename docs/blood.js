// Calls into a WebAssembly module written in Blood. Slices are passed as an address and a length.
export async function wake(url) {
  const { instance } = await WebAssembly.instantiateStreaming(fetch(url), {})
  const x = instance.exports
  x.__wasm_call_ctors?.()
  // Memory moves when it grows, so views are made anew each time they are read.
  const room = (Kind, n) => {
    const at = Number(x.blood_alloc(n * Kind.BYTES_PER_ELEMENT, 16)) >>> 0
    return { at, n, get now() { return new Kind(x.memory.buffer, at, n) }, free() { x.blood_free(at, n * Kind.BYTES_PER_ELEMENT) } }
  }
  const lend = (bytes, f) => {
    if (!bytes.length) return f(16, 0)
    const r = room(Uint8Array, bytes.length)
    r.now.set(bytes)
    try { return f(r.at, r.n) } finally { r.free() }
  }
  return { x, room, lend }
}
export const text = r => new TextDecoder().decode(r)
