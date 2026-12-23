// The board stays playable while Lean loads. Scores guide the *moves* only.
// A verdict is displayed only after an independent proof in Lean.
const lines = [7, 56, 448, 73, 146, 292, 273, 84]
const order = [4, 0, 8, 2, 6, 1, 7, 3, 5]
const memo = new Map()

export function terminal(x, o) {
  const line = lines.reduce((m, a) => (x & a) === a || (o & a) === a ? m | a : m, 0)
  if (line) return {line, winner: (x & line) ? 'O' : 'X'}
  return (x | o) === 511 ? {line: 0, winner: 'draw'} : null
}

export function position(moves) {
  let x = 0, o = 0
  for (let i = 0; i < moves.length; ++i) {
    const cell = moves[i]
    if (!Number.isInteger(cell) || cell < 0 || cell > 8 || terminal(x, o)
        || ((x | o) & (1 << cell))) throw new Error('Illegal move')
    if (i % 2) o |= 1 << cell
    else x |= 1 << cell
  }
  const cells = Array.from({length: 9}, (_, i) => x & (1 << i) ? 'X' : o & (1 << i) ? 'O' : '.')
  return {x, o, cells, end: terminal(x, o), turn: moves.length % 2 ? 'O' : 'X'}
}

export function optimal(x, o, turn) {
  const key = (x << 9) | o
  if (memo.has(key)) return memo.get(key)
  const end = terminal(x, o)
  if (end) return {score: {X: 1, O: -1, draw: 0}[end.winner]}
  let best
  for (const cell of order) {
    const bit = 1 << cell
    if ((x | o) & bit) continue
    const {score} = turn === 'X' ? optimal(x | bit, o, 'O') : optimal(x, o | bit, 'X')
    if (!best || (turn === 'X' ? score > best.score : score < best.score)) best = {cell, score}
  }
  memo.set(key, best)
  return best
}

export const statements = {
  safe: 'CanForceDraw', oWins: '¬ CanForceDraw',
  xWins: 'CanForceWin', noWin: '¬ CanForceWin', draw: 'IsDraw'
}

export function leanSource(cells, claim = 'auto') {
  const rows = [0, 3, 6].map(i => '  ' + cells.slice(i, i + 3).join(' ')).join('\n')
  const board = '[board|\n' + rows + '\n]'
  const query = claim === 'auto' ? '#tictactoe ' + board
    : 'theorem verdict : ' + statements[claim] + '\n  ' + board.replaceAll('\n', '\n  ') +
      ' := by\n  solve_tictactoe'
  return 'import TicTacToe.Play\nopen Plane.Misere\n\n' + query
}

// Reconstruct one legal order for a diagram. Stop the first time a line appears,
// even if the input contains further marks.
export function movesFromDiagram(source) {
  const match = /\[board\|([^\]]*)\]/u.exec(source)
  const target = match?.[1].trim().split(/\s+/)
  if (target?.length !== 9 || target.some(c => !['.', 'X', 'O'].includes(c))) return null
  const total = target.filter(c => c !== '.').length
  function walk(moves) {
    if (moves.length === total) return moves
    const {cells, end, turn} = position(moves)
    if (end) return null
    for (let i = 0; i < 9; ++i) {
      if (cells[i] !== '.' || target[i] !== turn) continue
      const result = walk([...moves, i])
      if (result) return result
    }
    return null
  }
  return walk([])
}
