# Misère tic-tac-toe in Lean 4.36.0 WebAssembly

[Play on GitHub Pages](https://jiajunma.github.io/tictactoe/) · [中文](https://jiajunma.github.io/tictactoe/?lang=zh)

Press 1–9 or click a square. **Prove result** asks Lean for the actual outcome.
To test a conjecture instead, select a claim above the code. The URL records
the moves, language and whether the [five-claim comparison](https://jiajunma.github.io/tictactoe/?claims=1)
is open. The editor keeps your draft in memory while you switch views.

The comparison explains what X can guarantee against every reply, even on O's turn.
It includes the quantifiers for `CanForceDraw` and its negation. Opening examples
stay collapsed until you choose to reveal the answer.

Open **Edit + Infoview** and move the caret through a proof. The pane shows Lean's
tactic goals, expected types and diagnostics. **Run Lean** checks the document.
With the default query, click **Show tactic proof** in the messages to expand it.
Try these commands in the editor.

```lean
import TicTacToe.Play
open Plane.Misere

#play_tictactoe

#tictactoe [board|
  X . .
  . . .
  . . .
]

example : CanForceDraw [board|
  . . .
  . X .
  . . .
] := by
  solve_tictactoe
```

The in-page widget renders the masks emitted by `#play_tictactoe`. Its **Prove result**
button inserts a query below the command. **Play diagram** opens a literal in the
main game. **Use current board** updates the selected diagram in the editor.
The browser query takes a literal. The editor includes the game and its Lean core
dependencies, without Mathlib or the desktop widget libraries.

## Build and test

Use Node 24.2 or newer, npm and curl. From this directory run

```sh
npm ci --ignore-scripts
npm run build
npm test
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8080/ in a modern browser. Deploy only the contents of
`dist/` to a directory served over HTTPS. The service worker sets the isolation
headers for this directory and may reload once. The game worker loads about
31 MB on first use. Opening Infoview fetches another 15 MB. Compressed assets
are verified and cached locally. No moves or Lean source are sent to a proof server.

## What Lean checks

- The build extracts the minimax recurrence, geometric soundness theorem, board
  validity check and notation from the desktop project. The same wasm32 Lean
  compiler used at play time compiles the two modules in `dist/TicTacToe/`.
- JavaScript proposes the ten opening equations for fast replay. The build rejects
  any equation that fails `decide +kernel`. Later positions are reduced on demand.
- The browser's untrusted move picker lets play start during download.
  Independently, `#tictactoe` runs Lean search, generates a theorem and invokes
  `solve_tictactoe`. The game requires success and a standard-axiom report before
  showing a verified verdict. The editable Infoview runs Lean's FileWorker.
- `npm test` exercises the real shipped Wasm, checks repeated commands and probes
  the game UI model on all reachable positions. See [credits](site/NOTICE.txt).
