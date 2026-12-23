// Makes every sound once, off the page's thread.
import { wake } from './blood.js'

onmessage = async () => {
  const b = await wake('din.wasm')
  for (let i = 0; i < b.x.din_count(); i++) {
    const r = b.room(Float32Array, 32000 * 13)
    const n = Math.min(b.x.din_play(i, r.at, r.n), r.n)
    const samples = r.now.slice(0, n)
    r.free()
    postMessage({ i, samples }, [samples.buffer])
  }
  close()
}
