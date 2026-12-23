import {readFileSync} from 'node:fs'
import {optimal} from './site/game.mjs'

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')
const planar = '../TicTacToe/2D/Misere/Three/Planar/'

// Keep a single source of truth for the game, theorems, and diagram parser.
// Fail the build if an upstream change moves one of the excerpt boundaries.
function excerpt(file, start, end) {
  const source = read(planar + file + '.lean')
  const from = source.indexOf(start)
  const to = end ? source.indexOf(end, from) : source.length
  if (from < 0 || to <= from) throw new Error('Review the web excerpt from ' + file)
  return source.slice(from, to).trimEnd()
}

export function sources() {
  const openings = [0, 1, 2, 4, 8, 16, 32, 64, 128, 256].map(x => {
    // JavaScript proposes an equation. A wrong answer makes Lean reject the build.
    const {score} = optimal(x, 0, x ? 'O' : 'X')
    const rhs = ['false', '!strict', 'true'][score + 1]
    return `theorem opening${x} (strict : Bool) : search ${x} 0 strict = ${rhs} := by
  cases strict <;> decide +kernel`
  }).join('\n\n')
  return {
    'TicTacToe.WebGame': read('lean/WebGame.lean.in')
      .replace('-- @rules', excerpt('Rules', 'namespace Plane'))
      .replace('-- @semantics', excerpt('Semantics', 'namespace Plane', '/-- The first player'))
      .replace('-- @board', excerpt('Board', 'namespace Plane.Misere', '/-- Reuse'))
      .replace('-- @openings', openings),
    'TicTacToe.Play': read('lean/Play.lean.in')
      .replace('-- @syntax', excerpt('Tactic', 'declare_syntax_cat tttCell', '-- Restore'))
      .replace('-- @unexpand', excerpt('Tactic', '-- Restore', '/-- Read a literal')),
  }
}
