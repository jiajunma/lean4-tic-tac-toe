// A single Lean --worker process. Its stdout is LSP, not a transcript of CLI checks.
import createLean from './runtime/lsp.mjs'
import {root} from './compiler.mjs'

function mount(fs, entries, bytes) {
  let offset = 0
  for (const [name, length] of entries) {
    const path = root + '/' + name
    fs.mkdirTree(path.slice(0, path.lastIndexOf('/')))
    fs.writeFile(path, new Uint8Array(bytes, offset, length), {canOwn: true})
    offset += length
  }
}

self.onmessage = async ({data}) => {
  try {
    const {wasm, entries, bytes, extra, server, stdin, uri} = data
    const exit = status => self.postMessage({exit: status})
    const lean = await createLean({
      lspStdin: stdin, lspProcessExit: exit, onExit: exit,
      mainScriptUrlOrBlob: new URL('./runtime/lsp.mjs', self.location.href).href,
      instantiateWasm(imports, ready) { ready(new WebAssembly.Instance(wasm, imports), wasm) },
      printErr: s => self.postMessage({stderr: s})
    })
    const {FS} = lean
    FS.mkdirTree('/lean/bin')
    FS.mkdirTree('/work')
    lean.ENV.LEAN_PATH = root
    mount(FS, entries, bytes)
    mount(FS, extra, server)
    FS.chdir('/work')
    for (const fd of [1, 2]) {
      const stream = FS.getStream(fd)
      stream.stream_ops = {...stream.stream_ops, write(_, buffer, start, length) {
        const chunk = Uint8Array.from(buffer.subarray(start, start + length))
        if (fd === 1) self.postMessage({chunk}, [chunk.buffer])
        else self.postMessage({stderr: new TextDecoder().decode(chunk)})
        return length
      }}
    }
    exit(lean.callMain(['-j4', '--worker', uri]))
  } catch (e) {
    self.postMessage({error: String(e.stack || e)})
  }
}
