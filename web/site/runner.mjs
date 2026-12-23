import createLean from './runtime/lean.mjs'
import {runLean, checkSource, verdict} from './compiler.mjs'

// A new worker per theorem keeps declarations, command output and pthreads isolated.
// The expensive compiled module and read-only library are shared across runs.
self.onmessage = async ({data: {wasm, entries, bytes, query, auto}}) => {
  try {
    let offset = 0
    const files = entries.map(([path, size]) => {
      const data = new Uint8Array(bytes, offset, size)
      offset += size
      return [path, data]
    })
    const check = await runLean(createLean, wasm, files, 'Demo', checkSource(query, auto))
    const result = verdict(check, auto)
    self.postMessage({result})
  } catch (err) {
    self.postMessage({error: String(err.message || err).slice(0, 3000)})
  }
}
