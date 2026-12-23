export async function isolate() {
  if (globalThis.crossOriginIsolated) return
  if (!isSecureContext || !navigator.serviceWorker) throw new Error('Service workers unavailable')
  const sw = navigator.serviceWorker
  const registration = await sw.register('./isolate.js', {scope: './', updateViaCache: 'none'})
  // A first navigation has no custom headers. Reload exactly once after activation.
  if (sw.controller?.scriptURL === new URL('./isolate.js', location.href).href &&
      registration.active && performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    throw new Error('Cross-origin isolation is unavailable')
  }
  await sw.ready
  if (!sw.controller) await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Service worker did not take control')), 12000)
    sw.addEventListener('controllerchange', () => { clearTimeout(timer); resolve() }, {once: true})
  })
  location.reload()
  await new Promise(() => {})
}

async function verifiedFile(file, {length, sha256}, cache, progress, signal) {
  const url = new URL('./runtime/' + file, import.meta.url)
  url.searchParams.set('sha256', sha256)
  const verify = async data => {
    if (data.length !== length) return false
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
    return Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') === sha256
  }
  const stored = await cache?.match(url).catch(() => null)
  if (stored) {
    const bytes = new Uint8Array(await stored.arrayBuffer())
    if (await verify(bytes)) {
      progress(length)
      return bytes
    }
    await cache.delete(url)
  }
  const response = await fetch(url, {signal})
  if (!response.ok) throw new Error(file + ' HTTP ' + response.status)
  const reader = response.body.getReader()
  const bytes = new Uint8Array(length)
  let offset = 0
  for (;;) {
    const {value, done} = await reader.read()
    if (done) break
    bytes.set(value, offset)
    offset += value.length
    progress(value.length)
  }
  if (offset !== length || !await verify(bytes)) throw new Error('Invalid Lean asset ' + file)
  if (cache) await cache.put(url, new Response(bytes)).catch(() => {})
  return bytes
}

function inflate(bytes) {
  return new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
}

async function unpack(file, entries) {
  const size = entries.reduce((sum, [, n]) => sum + n, 0)
  const lib = new Uint8Array(new SharedArrayBuffer(size))
  const reader = inflate(file).getReader()
  let offset = 0
  for (;;) {
    const {done, value} = await reader.read()
    if (done) break
    lib.set(value, offset)
    offset += value.length
  }
  if (offset !== size) throw new Error('Truncated Lean library')
  return lib.buffer
}

export async function prepareServer(runtime, progress) {
  const {manifest} = runtime
  const cache = await caches.open('tictactoe-wasm-4.36').catch(() => null)
  const file = manifest['server.bin']
  let loaded = 0
  const bytes = await verifiedFile('server.bin', file, cache, n => {
    loaded += n
    progress(Math.floor(100 * loaded / file.length))
  }, AbortSignal.timeout(180000))
  return {extra: manifest.extra, server: await unpack(bytes, manifest.extra)}
}

export async function prepare(progress) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 180000)
  const {signal} = controller
  try {
    const r = await fetch('./runtime/manifest.json', {signal})
    if (!r.ok) throw new Error('Missing Lean manifest')
    const manifest = await r.json()
    const cache = await caches.open('tictactoe-wasm-4.36').catch(() => null)
    const total = manifest['lean.bin'].length + manifest['library.bin'].length
    let loaded = 0
    const read = file => verifiedFile(file, manifest[file], cache, n => {
      loaded += n
      progress(Math.floor(100 * loaded / total))
    }, signal)
    const [wasm, bytes] = await Promise.all([
      read('lean.bin').then(data => WebAssembly.compileStreaming(
        new Response(inflate(data), {headers: {'Content-Type': 'application/wasm'}}))),
      read('library.bin').then(data => unpack(data, manifest.entries))
    ])
    return {wasm, bytes, entries: manifest.entries, manifest}
  } finally {
    clearTimeout(timeout)
    controller.abort()
  }
}

export async function prove(runtime, query, auto, signal) {
  signal.throwIfAborted()
  const worker = new Worker(new URL('./runner.mjs', import.meta.url), {type: 'module'})
  let timer, cancel
  try {
    return await new Promise((resolve, reject) => {
      cancel = () => reject(signal.reason)
      signal.addEventListener('abort', cancel, {once: true})
      timer = setTimeout(() => reject(new Error('Lean timed out')), 60000)
      worker.onmessage = ({data}) => data.result ? resolve(data.result) : reject(new Error(data.error))
      worker.onerror = e => reject(new Error(e.message || 'Lean worker stopped'))
      worker.postMessage({...runtime, query, auto})
    })
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
    worker.terminate()
  }
}
