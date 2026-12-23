import {createEditor} from './editor.mjs'
import {openDocument} from './lsp.mjs'
import {prepareServer} from './lean.mjs'
import {leanSource, movesFromDiagram} from './game.mjs'
import {t} from './text.mjs'
import {widget} from './widget.mjs'

const $ = id => document.getElementById(id)
function section(kind, text, parent = $('messages')) {
  const tag = document.createElement(kind)
  tag.textContent = text
  parent.append(tag)
  return tag
}

export function createBench({engine, current, back, copy}) {
  let view, session, extra, sent, checked, offset = 2, busy = false
  let open = false, edited = false, revision = 0, caret = 0, timer, goalTimer, messages = []
  let activeHeader = ''
  const games = new Map()
  const text = () => view.state.doc.toString()
  const status = (label, kind = '') => {
    $('lsp-state').textContent = label
    $('lsp-state').className = kind
  }
  const place = () => {
    const index = view.state.selection.main.head
    const line = view.state.doc.lineAt(index)
    $('position').textContent = t('position') + ' ' + line.number + ' · ' + (index - line.from + 1)
    return {line: line.number - 1 + offset, character: index - line.from}
  }
  function insertProof(result) {
    const src = text()
    const found = [...src.matchAll(/#tictactoe\s+(\[board\|[^\]]*\])/g)]
    if (found.length !== 1) return
    const [query] = found
    const cells = query[1].slice(7, -1).trim().split(/\s+/)
    const proof = leanSource(cells, result).split('\n\n')[1].replace('theorem verdict', 'example')
    const anchor = query.index + proof.indexOf('solve_tictactoe')
    view.dispatch({changes: {from: query.index, to: query.index + query[0].length, insert: proof},
      selection: {anchor}, scrollIntoView: true})
    view.focus()
  }
  function showMessages() {
    const container = $('messages')
    container.replaceChildren()
    if (messages.length) section('h3', t('messages'))
    for (const d of messages) {
      const entry = section('div', '')
      entry.className = 'diagnostic ' + (d.severity === 1 ? 'error' : d.severity === 2 ? 'warn' : '')
      const start = d.range.start
      const line = Math.max(1, start.line - offset + 1)
      if (line <= view.state.doc.lines) {
        const location = section('button', t('position') + ' ' + line + ' · ' + (start.character + 1), entry)
        location.onclick = () => {
          const at = view.state.doc.line(line)
          view.dispatch({selection: {anchor: Math.min(at.to, at.from + start.character)}, scrollIntoView:true})
          view.focus()
        }
      }
      const play = d.message.match(/^\("#play_tictactoe", (\d+), (\d+)\)$/)
      if (play && d.severity === 3 && line <= view.state.doc.lines &&
          view.state.doc.line(line).text.includes('#play_tictactoe')) {
        const key = line + ':' + d.message
        const insert = query => {
          const last = Math.min(view.state.doc.lines, d.range.end.line - offset + 1)
          const from = view.state.doc.line(last).to
          view.dispatch({changes: {from, insert: '\n\n' + query},
            selection: {anchor: from + 2 + query.length}, scrollIntoView:true})
        }
        if (widget(entry, Number(play[1]), Number(play[2]), insert, games, key)) continue
      }
      const match = d.message.match(/\.(draw|xWins|oWins)' depends on axioms:/)
      if (match && d.severity === 3 && text().match(/#tictactoe\b/g)?.length === 1) {
        section('strong', t(match[1]), entry)
        const button = section('button', t('insert'), entry)
        button.className = 'outline'
        button.onclick = () => insertProof(match[1])
      }
      section('pre', d.message, entry)
    }
  }
  function failed(error) {
    if (!open || error.name === 'AbortError') return
    session?.stop()
    session = null
    sent = checked = undefined
    status(t('errors'), 'error')
    $('goals').textContent = t('serverFail')
    $('messages').replaceChildren()
    section('pre', error.message)
  }
  async function goals() {
    if (!open || checked !== text() || !session) return
    const ticket = ++caret
    const lsp = session
    const position = place()
    try {
      const goal = await lsp.goals(position)
      let output = goal?.goals?.length ? goal.goals.join('\n\n') : goal ? t('noGoals') : null
      if (!output) output = (await lsp.term(position))?.goal || t('cursorHint')
      if (ticket === caret && session === lsp) $('goals').textContent = output
    } catch (err) { if (ticket === caret && session === lsp) failed(err) }
  }
  async function check() {
    if (!open || busy) return
    busy = true
    const token = revision
    const doc = text()
    const valid = () => open && revision === token
    try {
      if (new TextEncoder().encode(doc).length > 65536) throw new Error(t('tooLong'))
      // Use the compact module environment even for a pasted, import-free example.
      const header = doc.match(/^\s*(?:import\s+[^\n]+\n)*/)?.[0] || ''
      const prefix = 'module\nprelude\n' +
        (/^\s*import\s/m.test(header) ? '' : 'import TicTacToe.Play\nopen Plane.Misere\n')
      const source = prefix + doc
      offset = prefix.split('\n').length - 1
      if (session && activeHeader !== header) { session.stop(); session = null }
      if (!session) {
        status(t('loadingServer'))
        const runtime = await engine()
        if (!runtime) throw new Error(t('failed'))
        extra ??= await prepareServer(runtime, n => { if (valid()) status(t('loadingServer') + ' ' + n + '%') })
        if (!valid()) return
        activeHeader = header
        session = openDocument({...runtime, ...extra}, source, ds => { messages = ds }, failed)
      } else if (sent !== doc) session.update(source)
      const lsp = session
      sent = doc
      status(t('checking'))
      await lsp.wait()
      if (!valid() || lsp !== session) return
      checked = doc
      const errors = messages.some(d => d.severity === 1)
      const incomplete = messages.some(d => /declaration uses .sorry.|\bsorryAx\b/.test(d.message))
      const warnings = messages.some(d => d.severity === 2)
      status(t(errors ? 'errors' : incomplete ? 'incomplete' : warnings ? 'warnings' : 'upToDate'),
        errors ? 'error' : warnings || incomplete ? 'warn' : 'ok')
      showMessages()
      await goals()
    } catch (error) { if (valid()) failed(error) }
    finally {
      busy = false
      if (open && !valid()) { clearTimeout(timer); timer = setTimeout(check, 100) }
    }
  }
  function onChange(changed) {
    if (!open) return
    place()
    caret++
    clearTimeout(goalTimer)
    if (changed) {
      edited = true
      revision++
      checked = undefined
      $('goals').textContent = t('checking')
      $('messages').replaceChildren()
      status(t('checking'))
      clearTimeout(timer)
      timer = setTimeout(check, 260)
    } else {
      goalTimer = setTimeout(goals, 70)
    }
  }
  function run() {
    clearTimeout(timer)
    check()
  }
  function boardAtCursor() {
    const diagrams = [...text().matchAll(/\[board\|[^\]]*\]/g)]
    const cursor = view.state.selection.main.head
    return diagrams.find(m => m.index <= cursor && cursor <= m.index + m[0].length) || diagrams[0]
  }
  $('play-position').onclick = () => {
    const moves = movesFromDiagram(boardAtCursor()?.[0] || '')
    if (moves) back(moves)
    else $('editor-tip').textContent = t('invalid')
  }
  $('load').onclick = () => {
    const match = boardAtCursor()
    const source = leanSource(current(), 'safe').replace('theorem verdict', 'example')
    const insert = match ? source.match(/\[board\|[^\]]*\]/)[0] : '\n\n' + source.split('\n\n')[1]
    const from = match?.index ?? view.state.doc.length
    view.dispatch({changes: {from, to: from + (match?.[0].length || 0), insert},
      selection: {anchor: from + insert.length}, scrollIntoView: true})
    $('editor-tip').textContent = t('hint')
    view.focus()
  }
  $('run').onclick = run
  $('back').onclick = () => back()
  $('copy-editor').onclick = () => copy($('copy-editor'), text())
  return {
    open(source) {
      open = true
      revision++
      if (!edited) {
        view?.destroy()
        view = createEditor($('edit-area'), source, onChange, run)
        const tactic = source.indexOf('solve_tictactoe')
        view.dispatch({selection: {anchor: tactic < 0 ? source.length : tactic}})
      }
      $('editor-tip').textContent = t(edited ? 'restored' : 'hint')
      $('goals').textContent = t('loadingServer')
      $('messages').replaceChildren()
      place()
      run()
    },
    close() {
      open = false
      revision++
      caret++
      clearTimeout(timer)
      clearTimeout(goalTimer)
      session?.stop()
      session = null
      checked = sent = undefined
      messages = []
    },
    translate() { if (open) run() }
  }
}
