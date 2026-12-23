import {position, optimal, leanSource, statements} from './game.mjs?v=claims'
import {isolate, prepare, prove} from './lean.mjs'
import {t} from './text.mjs?v=claims'

const $ = id => document.getElementById(id)
const claim = $('claim')
const auto = $('auto')
const movesFromURL = () => {
  const digits = location.hash.slice(1)
  if (/^[1-9]{0,9}$/.test(digits)) {
    const moves = [...digits].map(n => Number(n) - 1)
    try { position(moves); return moves } catch { /* ignore invalid links */ }
  }
  return []
}
let moves = movesFromURL(), undo = moves.map((_, i) => i)
let board = position(moves), check = null, report = null, failure = null, source = ''
let runtime, phase = 'loading', percent = 0, bench, dialog, language

function icon(name) {
  return '<svg aria-hidden="true"><use href="#' + name + '"/></svg>'
}
function symbol(player, hint = false) {
  const shape = player === 'X' ? '<path d="M10 10L38 38M38 10 10 38"/>'
    : '<circle cx="24" cy="24" r="15.5"/>'
  return '<svg aria-hidden="true" class="' + player.toLowerCase() + (hint ? ' hint' : '') +
    '" viewBox="0 0 48 48">' + shape + '</svg>'
}

const cells = Array.from({length: 9}, (_, i) => {
  const button = document.createElement('button')
  button.className = 'cell'
  button.addEventListener('click', () => play(i))
  $('board').append(button)
  return button
})
function drawBoard() {
  for (const [i, mark] of board.cells.entries()) {
    const cell = cells[i]
    cell.disabled = !!board.end || mark !== '.'
    cell.classList.toggle('latest', moves.at(-1) === i)
    cell.classList.toggle('loss', !!(board.end?.line & (1 << i)))
    cell.dataset.player = mark
    cell.setAttribute('aria-label', (i + 1) + ' · ' + (mark === '.' ? t('empty') : mark))
    cell.innerHTML = mark === '.' ? '<span>' + (i + 1) + '</span>' +
      (board.end ? '' : symbol(board.turn, true)) : symbol(mark)
  }
  $('strike')?.remove()
  if (board.end?.line) {
    const paths = [[7, 13, 50, 287, 50], [56, 13, 150, 287, 150], [448, 13, 250, 287, 250],
      [73, 50, 13, 50, 287], [146, 150, 13, 150, 287], [292, 250, 13, 250, 287],
      [273, 18, 18, 282, 282], [84, 282, 18, 18, 282]]
    const strokes = paths.filter(([mask]) => (mask & board.end.line) === mask)
      .map(([, a, b, c, d]) => '<path d="M' + a + ' ' + b + 'L' + c + ' ' + d + '"/>').join('')
    $('board').insertAdjacentHTML('beforeend',
      '<svg id="strike" aria-hidden="true" viewBox="0 0 300 300">' + strokes + '</svg>')
  }
  $('turn').innerHTML = !board.end ? symbol(board.turn) + t('turn') :
    !board.end.line ? t('full') : symbol(board.end.winner === 'O' ? 'X' : 'O') + t('over')
  $('undo').disabled = !moves.length
  $('reset').disabled = !(moves.length || report || failure || check)
  $('best').disabled = !!board.end
  auto.disabled = !!board.end
  $('board').setAttribute('aria-label', t('board'))
}

function renderCode() {
  const result = report && claim.value === 'auto' ? report.result : claim.value
  source = leanSource(board.cells, result)
  if (report && claim.value === 'auto') source = source.replace('theorem verdict', 'theorem ' + result)
  const code = $('code')
  code.replaceChildren()
  for (const line of source.split('\n')) {
    const row = document.createElement('span')
    row.className = 'row'
    for (const word of line.split(/(\b(?:theorem|import|open|by|X|O|solve_tictactoe|IsDraw|CanForceDraw|CanForceWin)\b|#tictactoe|\[board\||:=)/)) {
      const span = document.createElement('span')
      if (['import', 'open', 'theorem', 'by', '#tictactoe', ':='].includes(word)) span.className = 'kw'
      else if (['solve_tictactoe', 'IsDraw', 'CanForceDraw', 'CanForceWin', '[board|'].includes(word)) span.className = 'fn'
      else if (word === 'O' || word === 'X') span.className = 'mark-' + word.toLowerCase()
      span.textContent = word
      row.append(span)
    }
    if (!line) row.append(' ')
    code.append(row)
  }
  code.parentElement.scrollTop = 0
}

function renderMeaning() {
  const selected = $('bench').hidden ? report?.label ?? claim.value : 'auto'
  $('term').textContent = selected === 'auto' ? t('force') : statements[selected]
  $('term').classList.toggle('predicate', selected !== 'auto')
  $('definition').textContent = t('meaning.' + selected)
  for (const row of $('claim-rows').rows) row.classList.toggle('current', row.dataset.key === selected)
}

function renderComparison() {
  const body = $('claim-rows')
  body.replaceChildren()
  for (const [key, statement] of Object.entries(statements)) {
    const row = body.insertRow()
    row.dataset.key = key
    const head = document.createElement('th')
    head.scope = 'row'
    const code = document.createElement('code')
    code.textContent = statement
    head.append(code)
    row.append(head)
    row.insertCell().textContent = t('meaning.' + key)
    row.insertCell().textContent = t('result.' + key)
  }
  $('claims').querySelector('.compare').textContent = t($('claims').open ? 'collapse' : 'compare')
}

function renderStatus() {
  $('dot').className = phase
  $('state').textContent = phase === 'loading' ? percent + '%' : t(phase === 'ready' ? 'ready' : 'offline')
  const response = $('response')
  const button = $('prove')
  button.disabled = !!check
  response.className = ''
  let action = claim.value === 'auto' ? 'prove' : 'check'
  if (report) {
    response.className = 'ok'
    response.innerHTML = icon('tick') + '<strong>' + t(report.label) + '</strong>' +
      '<small>' + t('verified') + ' · ' + report.time + ' s</small>'
    action = 'details'
  } else if (failure) {
    response.className = 'error'
    response.textContent = t(failure.falseClaim ? 'rejected' : 'failed')
    action = failure.falseClaim ? 'tryAuto' : 'retryLoad'
  } else if (check) {
    response.textContent = phase === 'ready' ? t('waiting') : t('loading') + ' ' + percent + '%'
    action = 'checking'
  } else response.textContent = t(moves.length || claim.value !== 'auto' ? 'changed' : 'prompt')
  button.innerHTML = icon(report ? 'tick' : 'play-icon') + t(action)
  $('reset').disabled = !(moves.length || report || failure || check)
  renderMeaning()
}

function cancel() {
  check?.abort()
  check = report = failure = null
}

function setMoves(next, steps) {
  cancel()
  moves = next
  undo = steps || next.map((_, i) => i)
  board = position(moves)
  const url = new URL(location.href)
  url.hash = moves.map(i => i + 1).join('')
  history.replaceState(null, '', url)
  drawBoard()
  renderCode()
  renderStatus()
}

function play(i) {
  if (board.end || board.cells[i] !== '.') return
  const next = [...moves, i]
  const reply = position(next)
  if (auto.checked && reply.turn === 'O' && !reply.end) {
    next.push(optimal(reply.x, reply.o, reply.turn).cell)
  }
  setMoves(next, [...undo, moves.length])
}

function boot() {
  phase = 'loading'
  percent = 0
  runtime = isolate().then(() => prepare(n => {
    if (n !== percent) { percent = n; renderStatus() }
  })).then(result => {
    phase = 'ready'
    renderStatus()
    return result
  }).catch(error => {
    phase = 'failed'
    failure = {error}
    renderStatus()
    return null
  })
}

async function verify() {
  if (report) return showInfo('audit')
  if (failure?.falseClaim) claim.value = 'auto'
  else if (phase === 'failed') boot()
  cancel()
  const run = new AbortController()
  check = run
  renderCode()
  renderStatus()
  try {
    const engine = await runtime
    if (!engine || run.signal.aborted) return
    const start = performance.now()
    const proof = await prove(engine, source, claim.value === 'auto', run.signal)
    if (run.signal.aborted) return
    report = {...proof, label: claim.value === 'auto' ? proof.result : claim.value,
      time: ((performance.now() - start) / 1000).toFixed(2)}
    renderCode()
  } catch (error) {
    if (run.signal.aborted) return
    failure = {error, falseClaim: claim.value !== 'auto' && /is false|false = true/.test(error.message)}
  } finally {
    if (check === run) {
      check = null
      renderStatus()
      if (matchMedia('(max-width:820px)').matches) $('response').scrollIntoView({block:'nearest'})
    }
  }
}

function showInfo(kind) {
  dialog = kind
  $('dialog-title').textContent = t(kind === 'audit' ? 'details' : 'about')
  const box = $('explanation')
  box.replaceChildren()
  function add(tag, text) {
    const p = document.createElement(tag)
    p.textContent = text
    box.append(p)
  }
  if (kind === 'audit' && report) {
    add('p', statements[report.label] + ' — ' + t('meaning.' + report.label))
    add('p', t('version') + ' · ' + report.time + ' s')
    add('p', t('audit'))
    add('pre', '#print axioms ' + report.result + '\n[' + report.axioms.join(', ') + ']')
  } else {
    for (const name of ['explain1', 'explain2', 'explain3']) add('p', t(name))
    if (failure?.error) add('pre', failure.error.message)
  }
  if (!$('info').open) $('info').showModal()
}

async function copy(button, text) {
  try { await navigator.clipboard.writeText(text) }
  catch {
    const area = document.createElement('textarea')
    area.value = text
    document.body.append(area)
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    if (!copied) return
  }
  button.innerHTML = icon('tick') + t('copied')
  setTimeout(() => { button.innerHTML = icon('copy-icon') + t('copy') }, 1400)
}

function translate(lang) {
  language = lang === 'zh' ? 'zh' : 'en'
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
  document.title = t('title') + ' · Lean 4'
  $('language').lang = language === 'en' ? 'zh-CN' : 'en'
  $('language').textContent = language === 'en' ? '中文' : 'English'
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
  $('rule').innerHTML = t('rule')
  $('close').setAttribute('aria-label', t('close'))
  claim.setAttribute('aria-label', t('claim'))
  renderComparison()
  drawBoard()
  renderStatus()
  if ($('info').open) showInfo(dialog)
  bench?.translate()
}

async function edit() {
  if (!bench) {
    const {createBench} = await import('./bench.mjs')
    bench = createBench({
      engine: async () => { if (phase === 'failed') boot(); return runtime },
      current: () => board.cells,
      back: next => {
        if (next) setMoves(next)
        bench.close()
        document.body.classList.remove('editing')
        $('bench').hidden = true
        renderMeaning()
        $('edit').focus({preventScroll: true})
        window.scrollTo(0, 0)
      },
      copy
    })
  }
  cancelPending()
  document.body.classList.add('editing')
  $('bench').hidden = false
  renderMeaning()
  bench.open(source)
  window.scrollTo(0, 0)
}

function cancelPending() {
  if (check) { cancel(); renderStatus() }
}
$('undo').onclick = () => { if (undo.length) setMoves(moves.slice(0, undo.at(-1)), undo.slice(0, -1)) }
$('reset').onclick = () => setMoves([])
$('best').onclick = () => play(optimal(board.x, board.o, board.turn).cell)
$('prove').onclick = verify
$('copy').onclick = () => copy($('copy'), source)
$('edit').onclick = edit
$('code').ondblclick = edit
$('about').onclick = () => showInfo('about')
$('close').onclick = () => $('info').close()
$('language').onclick = () => {
  const url = new URL(location.href)
  url.searchParams.set('lang', language === 'en' ? 'zh' : 'en')
  history.replaceState(null, '', url)
  translate(url.searchParams.get('lang'))
}
claim.onchange = () => { cancel(); renderCode(); renderStatus() }
$('claims').ontoggle = () => {
  const expanded = $('claims').open
  $('claims').querySelector('.compare').textContent = t(expanded ? 'collapse' : 'compare')
  const url = new URL(location.href)
  if (expanded) url.searchParams.set('claims', '1')
  else url.searchParams.delete('claims')
  history.replaceState(null, '', url)
  if (expanded) $('claims').scrollIntoView({
    block: $('claims').offsetHeight > innerHeight - 36 ? 'start' : 'nearest'
  })
}
window.onhashchange = () => setMoves(movesFromURL())
window.addEventListener('keydown', e => {
  if (!$('bench').hidden || $('info').open || e.target === claim || e.altKey || e.ctrlKey || e.metaKey) return
  if (/^[1-9]$/.test(e.key)) play(Number(e.key) - 1)
  if (e.key === 'Backspace') { e.preventDefault(); $('undo').click() }
})
translate(new URLSearchParams(location.search).get('lang'))
$('claims').open = new URLSearchParams(location.search).get('claims') === '1'
renderCode()
boot()
