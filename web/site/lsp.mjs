// The transport talks directly to Lean's FileWorker (one virtual file, no watchdog).
const uri = 'file:///work/Demo.lean'
const capacity = 1 << 20
const encode = text => new TextEncoder().encode(text)
const decode = bytes => new TextDecoder().decode(bytes)

export function openDocument(runtime, code, onDiagnostics, onFailure) {
  const buffer = new SharedArrayBuffer(capacity + 16)
  const ctrl = new Int32Array(buffer, 0, 4)
  const ring = new Uint8Array(buffer, 16)
  const worker = new Worker(new URL('./lsp-worker.mjs', import.meta.url), {type: 'module'})
  let input = new Uint8Array(), version = 1, id = 0, stopped = false
  const pending = new Map()

  function stop(error = new DOMException('Closed', 'AbortError')) {
    if (stopped) return
    stopped = true
    Atomics.store(ctrl, 2, 1)
    Atomics.notify(ctrl, 0)
    worker.terminate()
    for (const p of pending.values()) p.reject(error)
    pending.clear()
    if (error.name !== 'AbortError') onFailure(error)
  }

  function send(message) {
    if (stopped) throw new Error('Lean is not running')
    const body = encode(JSON.stringify({jsonrpc: '2.0', ...message}))
    const header = encode('Content-Length: ' + body.length + '\r\n\r\n')
    let w = Atomics.load(ctrl, 0) >>> 0
    if (((w - Atomics.load(ctrl, 1)) >>> 0) + header.length + body.length > capacity) {
      throw new Error('Lean input is too large')
    }
    for (const bytes of [header, body]) {
      const start = w % capacity
      const n = Math.min(bytes.length, capacity - start)
      ring.set(bytes.subarray(0, n), start)
      ring.set(bytes.subarray(n))
      w += bytes.length
    }
    Atomics.store(ctrl, 0, w)
    Atomics.notify(ctrl, 0)
  }

  function request(method, params) {
    return new Promise((resolve, reject) => {
      const seq = ++id
      send({id: seq, method, params})
      const timer = setTimeout(() => stop(new Error('Lean request timed out')), 45000)
      pending.set(seq, {
        resolve(v) { clearTimeout(timer); resolve(v) },
        reject(e) { clearTimeout(timer); reject(e) }
      })
    })
  }

  function receive(message) {
    const {id, method, params, result, error} = message
    if (method === 'textDocument/publishDiagnostics' && params.version === version) {
      onDiagnostics(params.diagnostics)
    } else if (method && id !== undefined) {
      send({id, result: method === 'workspace/configuration' ? params.items.map(() => null) : null})
    } else if (pending.has(id)) {
      const promise = pending.get(id)
      pending.delete(id)
      if (error) promise.reject(new Error(error.message))
      else promise.resolve(result)
    }
  }

  function read(chunk) {
    const bytes = new Uint8Array(input.length + chunk.length)
    bytes.set(input)
    bytes.set(chunk, input.length)
    input = bytes
    while (input.length) {
      const header = decode(input.subarray(0, 256))
      const end = header.indexOf('\r\n\r\n')
      if (end < 0) return
      const size = Number(header.match(/Content-Length: *(\d+)/i)?.[1])
      if (!Number.isSafeInteger(size)) throw new Error('Invalid LSP frame')
      if (input.length < end + 4 + size) return
      receive(JSON.parse(decode(input.subarray(end + 4, end + 4 + size))))
      input = input.subarray(end + 4 + size)
    }
  }
  worker.onmessage = ({data}) => {
    try {
      if (data.chunk) read(data.chunk)
      if (data.error) stop(new Error(data.error))
      if (data.exit !== undefined) stop(new Error('Lean exited (' + data.exit + ')'))
      if (data.stderr) console.warn('Lean', data.stderr)
    } catch (error) { stop(error) }
  }
  worker.onerror = e => stop(new Error(e.message || 'Lean worker stopped'))
  worker.postMessage({...runtime, uri, stdin: {buffer, capacity}})
  send({method: 'initialize', id: 0, params: {processId: null, rootUri: 'file:///work',
    capabilities: {textDocument: {publishDiagnostics: {relatedInformation: true}}}}})
  send({method: 'textDocument/didOpen', params: {
    textDocument: {uri, languageId: 'lean4', version, text: code}
  }})

  return {
    stop,
    update(text) {
      send({method: 'textDocument/didChange', params: {
        textDocument: {uri, version: ++version}, contentChanges: [{text}]
      }})
    },
    wait() { return request('textDocument/waitForDiagnostics', {uri, version}) },
    goals(position) { return request('$/lean/plainGoal', {textDocument: {uri}, position}) },
    term(position) { return request('$/lean/plainTermGoal', {textDocument: {uri}, position}) }
  }
}
