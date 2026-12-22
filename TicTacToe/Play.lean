module

public import TicTacToe.«2D».Misere.Three.Planar.Tactic
meta import TicTacToe.«2D».Misere.Three.Planar.Board
public meta import Lean.Widget.UserWidget

/-! Interactive misère tic-tac-toe. All game decisions are made on the Lean side. -/

public meta section

namespace Plane.Misere.Play

open Lean Elab Server
open scoped Lean.Json

def finished (x o : Nat) : Bool := line x || line o || (x ||| o) == 511

/-- Pick the first free move preserving the minimax value for the player to move. -/
def bestMove (x o : Nat) : Option Nat := Id.run do
  if finished x o then return none
  let outcome := classify x o
  for p in moves do
    if (x ||| o) &&& p == 0 then
      let next := if count x == count o then classify (x ||| p) o else classify x (o ||| p)
      if next == outcome then return some p
  return none

private def view (x o : Nat) : Json := Id.run do
  let turn := if count x == count o then "X" else "O"
  let status := if line x then "X made a line. O wins."
    else if line o then "O made a line. X wins."
    else if finished x o then "Draw. The board is full."
    else s!"{turn} to move"
  let losingLine := geometricMasks.foldl (fun acc m =>
    if x &&& m == m || o &&& m == m then acc ||| m else acc) 0
  return json% { x: $x, o: $o, status: $status, losingLine: $losingLine, over: $(finished x o) }

structure Request where
  x : Nat
  o : Nat
  action : String
  cell : Nat
  insertAt : Lsp.Position
  deriving FromJson, ToJson

/-- A stateless request. The server validates the masks even though the widget only
sends positions obtained by legal moves. Inserting a proof is a separate user action. -/
@[server_rpc_method]
def play (r : Request) : RequestM (RequestTask Json) := do
  let x := r.x
  let o := r.o
  unless legal x o do throw <| RequestError.invalidParams "Illegal position"
  if r.action == "prove" then
    return ← RequestM.withWaitFindSnapAtPos r.insertAt fun snap => do
      let (msg, code) ← RequestM.runTermElabM snap do
        checkedExample (← elabBoard (← `(Board.mk $(quote x) $(quote o) (by decide))))
      let doc := (← RequestM.readDoc).meta
      let edit : Lsp.TextDocumentEdit := {
        textDocument := { uri := doc.uri, version? := doc.version }
        edits := #[{ range := ⟨r.insertAt, r.insertAt⟩, newText := "\n\n" ++ code }] }
      return json% { message: $msg, code: $code, edit: $edit }
  if finished x o then throw <| RequestError.invalidParams "The game is over"
  let p ← match r.action with
    | "best" =>
      let some p := bestMove x o | throw <| RequestError.invalidParams "No legal move"
      pure p
    | "move" =>
      unless r.cell < 9 do throw <| RequestError.invalidParams "Cell out of range"
      pure (2 ^ r.cell)
    | _ => throw <| RequestError.invalidParams "Unknown action"
  unless (x ||| o) &&& p == 0 do throw <| RequestError.invalidParams "That cell is taken"
  return .pure (if count x == count o then view (x ||| p) o else view x (o ||| p))

@[widget_module]
def game : Lean.Widget.Module where
  javascript := r#"
// React and the editor connection are supplied by Lean's Infoview.
import * as React from 'react'
import { EditorContext, mapRpcError, useRpcSession } from '@leanprover/infoview'

const h = React.createElement
const border = '1px solid color-mix(in srgb, currentColor 30%, transparent)'
const row = { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }

function button(label, onClick, disabled, primary = false) {
  return h('button', {
    type: 'button', onClick, disabled,
    style: {
      font: 'inherit', cursor: disabled ? 'default' : 'pointer', padding: '6px 10px',
      borderRadius: 5, border: primary ? '1px solid transparent' : border,
      opacity: disabled ? 0.55 : 1, flex: '1 0 auto',
      background: primary ? 'var(--vscode-button-background, #135cad)' : 'transparent',
      color: primary ? 'var(--vscode-button-foreground, white)' : 'inherit'
    }
  }, label)
}

function mark(symbol) {
  return h('svg', {
    viewBox: '0 0 48 48', width: '78%', height: '78%', 'aria-hidden': true,
    fill: 'none', stroke: 'currentColor', strokeWidth: 5, strokeLinecap: 'round'
  }, symbol === 'X' ? h('path', { d: 'M10 10L38 38M38 10L10 38' })
    : h('circle', { cx: 24, cy: 24, r: 17 }))
}

function Game({ initial, insertAt }) {
  const rpc = useRpcSession()
  const editor = React.useContext(EditorContext)
  const [history, setHistory] = React.useState([initial])
  const [autoReply, setAutoReply] = React.useState(false)
  const [proof, setProof] = React.useState(null)
  const [busy, setBusy] = React.useState('')
  const [error, setError] = React.useState('')
  const board = history.at(-1)
  const { x, o, over } = board

  function show(states) {
    setHistory(states)
    setProof(null)
    setError('')
  }

  async function request(action, cell = 0) {
    setBusy(action)
    setError('')
    try {
      if (action === 'insert') {
        await editor.api.applyEdit({ documentChanges: [proof.edit] })
        setProof({ ...proof, inserted: true })
      } else {
        const play = (state, action, cell = 0) => rpc.call('Plane.Misere.Play.play', {
          x: state.x, o: state.o, action, cell, insertAt
        })
        const result = await play(board, action, cell)
        if (action === 'prove') {
          setProof(result)
        } else {
          // Treat a move and its automatic reply as a single undo step.
          const reply = autoReply && result.x !== x && !result.over
          show([...history, reply ? await play(result, 'best') : result])
        }
      }
    } catch (err) {
      setError(mapRpcError(err).message)
    } finally {
      setBusy('')
    }
  }

  const cells = Array.from({ length: 9 }, (_, i) => {
    const bit = 1 << i
    const symbol = x & bit ? 'X' : o & bit ? 'O' : ''
    const disabled = !!(busy || over || symbol)
    const lost = board.losingLine & bit
    const label = 'Row ' + (1 + Math.floor(i / 3)) + ', column ' + (1 + i % 3)
    return h('button', {
      key: i, type: 'button', disabled, onClick: () => request('move', i),
      'aria-label': label + ', ' + (symbol || 'empty') + (lost ? ', losing line' : ''),
      style: {
        display: 'grid', placeItems: 'center', aspectRatio: '1', width: '100%', padding: 0,
        cursor: disabled ? 'default' : 'pointer', borderRadius: 8, opacity: 1,
        color: symbol === 'X' ? 'var(--vscode-textLink-foreground, #1261ad)' : 'inherit',
        border: lost ? '2px solid var(--vscode-errorForeground, #d43)' : border,
        background: lost ? 'rgba(220,70,35,0.16)'
          : 'color-mix(in srgb, currentColor 5%, transparent)'
      }
    }, symbol && mark(symbol))
  })

  return h('section', {
    'aria-label': 'Misère tic-tac-toe', 'aria-busy': !!busy,
    style: { display: 'grid', gap: 10, maxWidth: 350, margin: '12px auto', fontSize: '1rem' }
  },
  h('div', { style: { ...row, justifyContent: 'space-between' } },
    h('strong', null, 'Misère tic-tac-toe'), h('span', null, 'Three in a row loses.')),
  h('div', { role: 'status', style: { textAlign: 'center' } }, board.status),
  h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5,
    width: '100%', maxWidth: 270, justifySelf: 'center' } }, cells),
  h('label', { style: { ...row, justifyContent: 'center' } },
    h('input', { type: 'checkbox', checked: autoReply, disabled: !!busy,
      onChange: e => setAutoReply(e.target.checked) }), 'Let Lean reply to X'),
  h('div', { style: row },
    button('Undo', () => show(history.slice(0, -1)), !!busy || history.length === 1),
    button('Reset', () => show([initial]), !!busy || (history.length === 1 && !proof && !error)),
    button('Best move', () => request('best'), !!busy || over)),
  proof ? h(React.Fragment, null,
    h('strong', { role: 'status' }, proof.message + ' Proof checked by Lean.'),
    h('pre', { style: { overflow: 'auto', margin: 0, userSelect: 'text' } }, proof.code),
    button(proof.inserted ? 'Proof inserted' : 'Insert proof', () => request('insert'),
      !!busy || proof.inserted, true))
    : button(busy === 'prove' ? 'Checking…' : 'Prove result', () => request('prove'), !!busy, true),
  error && h('div', { role: 'alert' }, error))
}

export default function TicTacToe(props) {
  // Each command and starting position gets its own undo history.
  const key = JSON.stringify([props.pos.uri, props.insertAt, props.initial])
  return h(Game, { key, ...props })
}
"#

/-- Click to play in the Infoview, optionally starting at a given board. -/
elab "#play_tictactoe" b:(term)? : command => do
  let (x, o) ← match b with
    | none => pure (0, 0)
    | some board => Command.liftTermElabM do readBoard (← elabBoard board)
  let stx ← getRef
  let some pos := stx.getTailPos? | return
  let insertAt := (← getFileMap).utf8PosToLspPos pos
  let props := json% { initial: $(view x o), insertAt: $insertAt }
  Command.liftCoreM <| Lean.Widget.savePanelWidgetInfo game.javascriptHash (pure props) stx

end Plane.Misere.Play
