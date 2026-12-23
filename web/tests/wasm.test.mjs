import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import createLean from '../dist/runtime/lean.mjs'
import {runLean, verdict, checkSource} from '../dist/compiler.mjs'
import {position, leanSource, statements} from '../dist/game.mjs'

const data = path => readFileSync(new URL('../dist/runtime/' + path, import.meta.url))
const manifest = JSON.parse(data('manifest.json'))
function read(path) {
  const bytes = data(path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), manifest[path].sha256)
  return gunzipSync(bytes)
}
const wasm = await WebAssembly.compile(read('lean.bin'))
const lib = read('library.bin')
let offset = 0
const files = manifest.entries.map(([name, n]) => {
  const bytes = lib.subarray(offset, offset + n)
  offset += n
  return [name, bytes]
})
assert.equal(offset, lib.length)
const run = source => runLean(createLean, wasm, files, 'Demo', source)

test('real Lean wasm32 checks all openings and all three outcomes', async () => {
  const cases = [[[], 'draw'], [[0, 4], 'draw'], [[0, 6, 1, 7, 5, 8], 'xWins'],
    [[0, 3, 1, 4, 2], 'oWins']]
  for (let i = 0; i < 9; i++) cases.push([[i], i === 4 ? 'draw' : 'oWins'])
  for (const [moves, result] of cases) {
    const query = leanSource(position(moves).cells)
    const report = await run(checkSource(query, true))
    assert.equal(verdict(report, true).result, result)
  }
})

test('the tactic succeeds on the center and fails on a wrong corner claim', async () => {
  const check = cell => run(checkSource(leanSource(position([cell]).cells, 'safe'), false))
  assert.equal(verdict(await check(4), false).result, 'verdict')
  const rejected = await check(0)
  assert.notEqual(rejected.code, 0)
  assert.throws(() => verdict(rejected, false), /false/)
  // An expected Lean rejection sets Node's exit status through Emscripten.
  process.exitCode = 0
})

test('one file can contain #play_tictactoe and repeated queries', async () => {
  const query = leanSource(position([4]).cells)
  const demo = query + '\n#play_tictactoe\n' + query.slice(query.indexOf('#tictactoe'))
  const output = await run(checkSource(demo, true))
  assert.equal(output.code, 0)
  assert.equal(output.diagnostics.filter(d => d.data.includes("draw' depends on axioms")).length, 2)
  assert.ok(output.diagnostics.some(d => d.data === '("#play_tictactoe", 0, 0)'))
})

test('the five claims agree with the examples in the bilingual guide', async () => {
  const examples = [
    [[4], ['safe', 'noWin', 'draw']],           // X opens at the center.
    [[0], ['oWins', 'noWin']],                 // X opens in a corner.
    [[0, 4], ['safe', 'noWin', 'draw']],        // O gives up the win.
    [[0, 3, 2, 4, 8, 7], ['safe', 'xWins']],   // X can win, hence can avoid losing.
  ]
  for (const [moves, trueClaims] of examples) {
    for (const claim of Object.keys(statements)) {
      const query = leanSource(position(moves).cells, claim)
      const output = await run(checkSource(query, false))
      if (trueClaims.includes(claim)) {
        assert.equal(verdict(output, false).result, 'verdict')
      } else {
        assert.notEqual(output.code, 0)
        assert.throws(() => verdict(output, false), /is false|false = true/)
        process.exitCode = 0
      }
    }
  }
})
