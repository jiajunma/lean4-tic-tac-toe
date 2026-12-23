// Build with Node 24+ and the exact wasm32 compiler used in the browser.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {gzipSync, gunzipSync} from 'node:zlib'
import {sources} from './sources.mjs'
import {bundle} from './bundle.mjs'
import {runLean, checkSource, verdict} from './site/compiler.mjs'
import {position, leanSource} from './site/game.mjs'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const release = 'https://github.com/Qedium/lean4-wasm/releases/download/runtime-v4.36.0/'
const lean = 'https://raw.githubusercontent.com/leanprover/lean4/611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9/'
const ide = 'https://raw.githubusercontent.com/Qedium/lean-init-ide/ddb4b1eac825d28439066adcd90091437dae2da0/'

function artifact(name, hash, url = release + name) {
  const file = '.cache/' + name
  if (!existsSync(file)) {
    console.log('Fetching', name)
    const bytes = execFileSync('curl', ['-fsSL', '--max-time', '300', url], {maxBuffer: 32 << 20})
    if (sha(bytes) !== hash) throw new Error('Unexpected download for ' + name)
    writeFileSync(file, bytes)
  }
  const bytes = readFileSync(file)
  if (sha(bytes) !== hash) throw new Error('Wrong digest for ' + file)
  return bytes
}

function loadInit() {
  const index = JSON.parse(artifact('lean-init.index.json',
    '94302f41317f9b808231e7362444c72b39207964dc36edf7ea9ebc0a9a86c516'))
  const bytes = Buffer.concat(index.chunks.map(c => gunzipSync(artifact(c.path, c.sha256))))
  if (sha(bytes) !== index.sha256) throw new Error('Bad Init bundle')
  return new Map(index.files
    .map(f => [f.path, bytes.subarray(f.offset, f.offset + f.bytes)]))
}

function notices() {
  const target = 'dist/licenses/'
  mkdirSync(target, {recursive: true})
  copyFileSync('../LICENSE', target + 'TicTacToe.txt')
  const docs = [
    ['LICENSE.ide', 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30', ide + 'LICENSE'],
    ['LICENSE.lean', '8b28515ffffc5c0fe2807d8ae3735b00b324d9b7ce807dd63ff6ac8922fbce7e', lean + 'LICENSE'],
    ['LICENSES.bundled', '0b3a608e1a0026e69d27a994a57717e2a31d0540104a86b4cdd1134f46f304aa', lean + 'LICENSES'],
    ['LICENSE.libuv', '16de0c32b265cb7d46a6d3bd614f259dd4d693a5e26b3407b04aae8d73041f0c',
      'https://raw.githubusercontent.com/libuv/libuv/e9f29cb984231524e3931aa0ae2c5dae1a32884e/LICENSE'],
    ['LICENSE.emscripten', '620a78084fc7ca97c0b5dea9abf891f3ffcadfdbf305276f099c9c4e12fc1d86',
      'https://raw.githubusercontent.com/emscripten-core/emscripten/6.0.0/LICENSE']
  ]
  for (const [name, digest, url] of docs) writeFileSync(target + name + '.txt', artifact(name, digest, url))
}

async function build() {
  mkdirSync('.cache', {recursive: true})
  mkdirSync('dist/runtime', {recursive: true})
  mkdirSync('dist/TicTacToe', {recursive: true})
  cpSync('site', 'dist', {recursive: true})
  notices()
  await bundle()
  const glue = artifact('lean.mjs', '249d658040424eff8caace3ad3a6a316f30f29e8cfcf4f7571b76237bdcc5ce1')
  const binary = artifact('lean.wasm.gz', 'f4829b39b93b99a4a652fd80b39160983d4ce089a8fd91254f793d955e927633')
  const wasm = await WebAssembly.compile(gunzipSync(binary))
  const {default: createLean} = await import('./.cache/lean.mjs')
  const files = loadInit()
  const query = checkSource(leanSource(position([4]).cells), true)
  let required
  for (const [name, source] of Object.entries({...sources(), Demo: query})) {
    console.log('Compiling', name, 'with Lean 4.36.0 wasm32')
    const result = await runLean(createLean, wasm, files, name, source, true)
    if (result.code !== 0 || result.diagnostics.some(d => d.severity !== 'information')) {
      console.error(result.diagnostics)
      throw new Error('Lean rejected ' + name)
    }
    if (name === 'Demo') {
      if (verdict(result, true).result !== 'draw') throw new Error('Wrong center verdict')
      required = result.opened
    } else {
      writeFileSync('dist/' + name.replaceAll('.', '/') + '.lean', source)
      for (const [path, data] of result.artifacts) files.set(path, data)
    }
  }

  const selected = [...files].filter(([path]) => required.has(path))
  // The Lean file worker also reads .server/.private companions without a Lake setup.
  const extra = [...files].filter(([path]) => !required.has(path) &&
    required.has(path.replace(/\.(?:olean\.(?:server|private)|ir(?:\.sig)?)$/, '.olean')))
  const server = gzipSync(Buffer.concat(extra.map(([, data]) => data)), {level: 9})
  artifact('lsp-glue.ts', '6b68bbdc22eec485cde4e2f0d1216e5ce70836cb40a8822007a340fd2df2c9e1',
    ide + 'src/runtime/lean-wasm32-glue.ts')
  const {adaptWasm32Glue} = await import('./.cache/lsp-glue.ts')
  const lspGlue = '// Modified with Qedium’s Apache-2.0 wasm32 LSP adapter for the browser.\n' +
    adaptWasm32Glue(glue.toString(), 16)
  writeFileSync('dist/runtime/lsp.mjs', lspGlue)
  const entries = selected.map(([path, data]) => [path, data.length])
  const library = gzipSync(Buffer.concat(selected.map(([, data]) => data)), {level: 9})
  const manifest = {entries, extra: extra.map(([path, data]) => [path, data.length])}
  for (const [file, bytes] of [['lean.mjs', glue], ['lean.bin', binary],
      ['library.bin', library], ['server.bin', server]]) {
    writeFileSync('dist/runtime/' + file, bytes)
    manifest[file] = {length: bytes.length, sha256: sha(bytes)}
  }
  writeFileSync('dist/runtime/manifest.json', JSON.stringify(manifest))
  console.log('Rechecking the shipped subset:', selected.length, 'files,',
    ((glue.length + binary.length + library.length) / 1e6).toFixed(1), 'MB compressed.')
  const result = await runLean(createLean, wasm, selected, 'Demo', query)
  console.log(verdict(result, true))
}

// The build-time Emscripten CLI keeps its threads alive to read back the .oleans.
try { await build(); process.exit(0) } catch (error) { console.error(error); process.exit(1) }
