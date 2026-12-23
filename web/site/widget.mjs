import {position, movesFromDiagram, leanSource, optimal} from './game.mjs'
import {t} from './text.mjs'

// Render #play_tictactoe only for a message emitted at that command. The board
// starts from Lean's value, so a named board works just like a literal.
export function widget(entry, x, o, insert, games, key) {
  const marks = Array.from({length: 9}, (_, i) => x & (1 << i) ? 'X' : o & (1 << i) ? 'O' : '.')
  const initial = movesFromDiagram('[board| ' + marks.join(' ') + ']')
  if (!initial || x > 511 || o > 511 || (x & o)) return false
  let moves = games.get(key) || initial.slice()
  const status = document.createElement('strong')
  const board = document.createElement('div')
  board.className = 'mini-board'
  const actions = document.createElement('div')
  actions.className = 'mini-actions'
  const action = (label, handler) => {
    const el = document.createElement('button')
    el.className = 'outline'
    el.textContent = t(label)
    el.onclick = handler
    actions.append(el)
    return el
  }
  const undo = action('undo', () => { moves.pop(); draw() })
  const reset = action('reset', () => { moves = initial.slice(); draw() })
  const best = action('best', () => {
    const b = position(moves)
    moves.push(optimal(b.x, b.o, b.turn).cell)
    draw()
  })
  action('prove', () => insert(leanSource(position(moves).cells).split('\n\n')[1]))
  const buttons = marks.map((_, i) => {
    const el = document.createElement('button')
    el.onclick = () => { moves.push(i); draw() }
    board.append(el)
    return el
  })
  function draw() {
    games.set(key, moves)
    const {turn, end, cells} = position(moves)
    undo.disabled = reset.disabled = moves.length === initial.length
    best.disabled = !!end
    status.textContent = end ? end.line ? (end.winner === 'X' ? 'O' : 'X') + ' ' + t('over')
      : t('full') : turn + ' ' + t('turn')
    buttons.forEach((el, i) => {
      const empty = cells[i] === '.'
      el.textContent = empty ? i + 1 : cells[i]
      el.className = empty ? '' : cells[i].toLowerCase()
      el.classList.toggle('loss', !!(end?.line & (1 << i)))
      el.disabled = !empty || !!end
    })
  }
  entry.append(status, board, actions)
  draw()
  return true
}
