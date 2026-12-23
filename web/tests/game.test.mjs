import {test} from 'node:test'
import assert from 'node:assert/strict'
import {position, terminal, optimal, movesFromDiagram, leanSource} from '../site/game.mjs'
import {verdict} from '../site/compiler.mjs'

test('diagrams round-trip and the selected move preserves the score for every reachable board', () => {
  const seen = new Set()
  function visit(moves) {
    const {x, o, cells, end, turn} = position(moves)
    const key = (x << 9) | o
    if (seen.has(key)) return
    seen.add(key)
    assert.deepEqual(position(movesFromDiagram(leanSource(cells))).cells, cells)
    if (end) {
      assert.equal(optimal(x, o, turn).cell, undefined)
      return
    }
    const {cell, score} = optimal(x, o, turn)
    const next = position([...moves, cell])
    assert.equal(optimal(next.x, next.o, next.turn).score, score)
    cells.forEach((mark, i) => { if (mark === '.') visit([...moves, i]) })
  }
  visit([])
  assert.equal(seen.size, 5478)
  assert.equal(optimal(0, 0, 'X').cell, 4)
})

test('reject plays after a line, double moves and malformed boards', () => {
  for (const moves of [[1, 1], [0, 3, 1, 4, 2, 5], [9], [-1]]) assert.throws(() => position(moves))
  for (const diagram of ['X', 'O . . . . . . . .', 'X X X . . O O O .']) {
    assert.equal(movesFromDiagram('[board| ' + diagram + ']'), null)
  }
  assert.deepEqual(terminal(341, 170), {line: 341, winner: 'O'})
})

test('missing output, nonstandard axioms, and compiler failures are never proofs', () => {
  const info = data => ({severity: 'information', data})
  const check = (message, code = 0) => verdict({
    code, diagnostics: [info('"4.36.0"'), info(message)]
  }, true)
  assert.throws(() => check(''))
  assert.throws(() => check("'_private.Demo.0.draw' depends on axioms: [sorryAx]"))
  assert.throws(() => check("'_private.Demo.0.draw' depends on axioms: [propext]", 1))
})
