import {EditorState} from '@codemirror/state'
import {EditorView, lineNumbers, keymap, highlightActiveLine, highlightActiveLineGutter} from '@codemirror/view'
import {defaultKeymap, history, historyKeymap, indentWithTab} from '@codemirror/commands'
import {StreamLanguage, HighlightStyle, syntaxHighlighting, bracketMatching, indentUnit} from '@codemirror/language'
import {tags} from '@lezer/highlight'

const syntax = StreamLanguage.define({
  token(stream) {
    if (stream.eatSpace()) return null
    if (stream.match('--')) { stream.skipToEnd(); return 'comment' }
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) return 'string'
    if (stream.match(/^(?:#\w+|\[board\||:=|→|↔|∀|∃|∧|∨|¬)/)) return 'keyword'
    if (stream.match(/^(?:theorem|example|open|import|def|let|in|if|then|else|by|have|do|match|with|where|inductive|structure|variable|fun|namespace|end)\b/)) return 'keyword'
    if (stream.match(/^(?:intro|apply|rfl|exact|constructor|simp|rw|solve_tictactoe|decide|cases|trivial|induction|obtain|refine|assumption)\b/)) return 'atom'
    if (stream.match(/^\d+/)) return 'number'
    if (stream.match(/^[A-Z][\w']*/)) return 'typeName'
    if (!stream.match(/^[a-z_][\w']*/)) stream.next()
    return null
  }
})
const colors = HighlightStyle.define([
  {tag: tags.keyword, color: '#d5adff'},
  {tag: [tags.typeName, tags.atom], color: '#85d8ff'},
  {tag: tags.comment, color: '#a5b8cf', fontStyle: 'italic'},
  {tag: [tags.number, tags.string], color: '#a1ebca'}
])
const symbols = {not:'¬', neg:'¬', and:'∧', or:'∨', to:'→', '->':'→', iff:'↔', forall:'∀',
  exists:'∃', ne:'≠', le:'≤', ge:'≥', nat:'ℕ', N:'ℕ', fun:'↦', lambda:'λ', alpha:'α', beta:'β'}
function complete(view, suffix) {
  const {from, to} = view.state.selection.main
  if (from !== to) return false
  const before = view.state.sliceDoc(Math.max(0, from - 12), from)
  const match = before.match(/\\([a-zA-Z]+|->)$/)
  if (!match || !Object.hasOwn(symbols, match[1])) return false
  view.dispatch({changes: {from: from - match[0].length, to, insert: symbols[match[1]] + suffix}})
  return true
}

export function createEditor(parent, doc, update, run) {
  return new EditorView({parent, doc, extensions: [
    history(), lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(), bracketMatching(),
    EditorState.tabSize.of(2), indentUnit.of('  '), syntax, syntaxHighlighting(colors),
    EditorView.lineWrapping, EditorView.contentAttributes.of({'aria-label': 'Lean source', spellcheck: 'false'}),
    EditorView.updateListener.of(change => {
      if (change.docChanged || change.selectionSet) update(change.docChanged)
    }),
    keymap.of([
      {key:'Mod-Enter', run: () => {run(); return true}},
      {key:'Tab', run:view => complete(view, '')},
      {key:'Space', run:view => complete(view, ' ')},
      ...defaultKeymap, ...historyKeymap, indentWithTab
    ])
  ]})
}
