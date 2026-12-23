# Tic-tac-toe on squares and cubes, in Lean 4

[![Lean build](https://github.com/vltanh/lean4-tic-tac-toe/actions/workflows/lean_action_ci.yml/badge.svg?branch=main)](https://github.com/vltanh/lean4-tic-tac-toe/actions/workflows/lean_action_ci.yml)

This project gives Lean 4 proofs for ordinary and misère tic-tac-toe on squares and cubes of varying side lengths.

![An O blocks a full line on the ordinary six-cube. Three layers show X opening at the center of the misère cube and reflecting an O move. On the misère square, the center is marked D for draw and every other opening L for loss.](docs/figures/boards.svg)

## Play and prove a 3×3 misère game

[Play in your browser](https://jiajunma.github.io/tictactoe/) · [中文](https://jiajunma.github.io/tictactoe/?lang=zh) · [WebAssembly build and tests](web/README.md)

Run `lake build TicTacToe.Play`, open [Demo.lean](Demo.lean) in the Lean editor and place the cursor on `#play_tictactoe`. **X starts. Whoever makes three in a row loses.**

1. Ask “Which opening guarantees a draw?” Click a square in the Infoview. The answer stays hidden.
2. Click **Prove result** to check the current position. **Insert proof** adds the example below the command.
3. Try **Undo** or **Reset** for another opening. **Best move** plays one optimal move for the side to move. Check **Let Lean reply to X** to play against Lean.

To start from a position, put a diagram or a named board after `#play_tictactoe`. For a one-click proof without the widget, use `#tictactoe` and accept the editor suggestion.

```lean
import TicTacToe.Play
open Plane.Misere

#play_tictactoe

#tictactoe [board|
  X . .
  . . .
  . . .
]

example : CanForceDraw
  [board|
    . . .
    . X .
    . . .
  ] := by
  solve_tictactoe
```

All claims are about **X**, even on O's turn. `CanForceDraw` means X can guarantee at least a draw. `IsDraw` means optimal play draws. `CanForceWin` means X can force a win. The tactic also proves their negations. Try moving the X in the example to a corner and adding `¬` before `CanForceDraw`.

The [board macro and tactic](TicTacToe/2D/Misere/Three/Planar/Tactic.lean) turn a diagram into two checked masks and print it back as a diagram. The [proof](TicTacToe/2D/Misere/Three/Planar/Board.lean) connects minimax to `Plane.Forces` using `Plane.canForce_correct`. The tactic reuses the verified opening results and uses kernel reduction for later positions. The [widget](TicTacToe/Play.lean) asks the local Lean server to play moves and run the same tactic. It needs no external solver or JavaScript build.

Run `lake test` for the [Lean regression tests](tests/MisereTests.lean). After building, `python3 scripts/check_misere_demo.py` compares legality, outcomes and best moves against an independent search of all 5,478 reachable positions.

## Definitions

A board of side length $n$ in dimension $d$ has cells $\{0,\ldots,n-1\}^d$, with $d=2$ for a square and $d=3$ for a cube. A **full line** consists of the cells $p+tv$ for $t=0,\ldots,n-1$, where $v$ is a nonzero vector in $\{-1,0,1\}^d$ and every cell lies on the board. This includes axis-parallel lines, plane diagonals, and, on cubes, space diagonals. [Lean board geometry](TicTacToe/Common/Board.lean)

The players alternate marking one empty cell with their own symbol. Completing a full line of one's own marks ends the game immediately. The player who completes it wins in **ordinary play** and loses in **misère play**. If the board fills without a completed line, the game is a draw. [Ordinary rules](TicTacToe/Common/Ordinary.lean) · [Misère rules](TicTacToe/Common/Misere.lean)

The **game value** is the outcome under optimal play from the empty board, where the first player chooses the opening. An **opening classification** gives the outcome after each possible first move with optimal play thereafter. A **nonlosing strategy** guarantees at least a draw against any legal opponent play. [Ordinary draw criterion](TicTacToe/Outcomes.lean) · [Misère nonloss](TicTacToe/Common/Misere.lean)

## Squares (2D)

### Ordinary

**Prior work.** The classical three-square is a draw. Galvin gives a defense on the four-square, and Cain, Raymond, and Källersjö give pairing defenses from side four onward. [Golomb and Hales, §3](https://library.slmath.org/books/Book42/files/golomb.pdf#page=5) · [Galvin](https://academicweb.nd.edu/~dgalvin1/pdf/tictactoe.pdf) · [Cain et al., §§2.5–3](https://arxiv.org/html/2509.21494v1#S2.SS5)

**Our contribution.** Lean formalizes ordinary square play for the full range $n\ge3$ and proves that every opening draws under optimal play. [Ordinary square entry](Palomar/Planar/Ordinary/comparator.json)

### Misère

**Prior work.** Gardner gives the center strategy on the three-square, Cohen analyzes optimal play, and Levine computes the opening values. David Friedman reports the four-square draw. Cain et al. give line-covering pairings for ordinary play on larger squares. Gledel and Oijid give related strategies for splitting pairs in Avoider–Enforcer games. [Gardner](https://doi.org/10.1038/scientificamerican0871-102) · [Cohen](https://doi.org/10.2307/2688661) · [Levine, §5](https://erich-friedman.github.io/research/levine.pdf#page=32) · [Friedman](https://dfriedman.org/ramblings/2020/12/31/optimal-mnk.html) · [Cain et al., §2.5](https://arxiv.org/html/2509.21494v1#S2.SS5) · [Gledel and Oijid, Lemma 6](https://drops.dagstuhl.de/storage/00lipics/lipics-vol254-stacs2023/LIPIcs.STACS.2023.34/LIPIcs.STACS.2023.34.pdf#page=4)

**Our contribution.** Lean verifies every opening on misère squares of side at least three. It checks finite strategies on the three-square and four-square, and uses line-covering pairings for each opening at $n\ge5$. [Misère square entry](Palomar/Planar/Misere/comparator.json) · [Pairing argument](TicTacToe/Common/CompletePairing.lean)

| Side length | Game value | Opening classification |
| --- | --- | --- |
| $n=3$ | Draw. | Lean proves that the center draws and every other opening loses. |
| $n=4$ | Draw. | Lean proves that every opening draws. [Replay and symmetry](TicTacToe/2D/Misere/Four/Strategy.lean) |
| $n\ge5$ | Draw. | Lean proves that every opening draws. [Pairing proof](#proofs-for-individual-openings) |

## Cubes (3D)

### Ordinary

**Prior work.** Golomb and Hales describe how the first player wins by taking the center at side three and how the second player wins by taking it after any other opening. Patashnik solves Qubic, and Allis et al. independently verify its value. Cain, Raymond, and Källersjö prove the seven-cube draw and leave sides five and six open. Line-covering pairings were known from side eight onward. [Golomb and Hales, §3](https://library.slmath.org/books/Book42/files/golomb.pdf#page=6) · [§9(i)](https://library.slmath.org/books/Book42/files/golomb.pdf#page=15) · [Patashnik](https://ranger.uta.edu/~weems/NOTES6319/PAPERSONE/patashnik.pdf) · [Allis et al.](https://doi.org/10.1016/0004-3702(94)90004-3) · [Cain et al., Corollary 4.2](https://arxiv.org/html/2509.21494v1#S4) · [Open cases in Cain et al.](https://arxiv.org/html/2509.21494v1#S6.SS2) · [Larger pairings](https://arxiv.org/html/2509.21494v1#S2.SS5)

**Our contribution.** Lean verifies the ordinary six-cube draw after every opening with an opening book that gives a defense in both move orders. For the known cases, Lean verifies every opening on the three-cube and in Qubic, and the draws at all sides from seven onward. [Six-cube manuscript](TicTacToe/3D/Normal/Six/docs/paper/main.pdf) · [Ordinary cube entries](Palomar/Cubic/Ordinary)

| Side length | Game value | Opening classification |
| --- | --- | --- |
| $n=3$ | First-player win. | Lean proves that the center wins and every other opening loses. |
| $n=4$ | First-player win. | Lean proves that every opening wins. [Qubic formalization](TicTacToe/3D/Normal/Four/README.md) |
| $n=5$ | [Open](#open-questions). | [Open](#open-questions). |
| $n=6$ | Draw. | Lean proves that every opening draws. |
| $n\ge7$ | Draw. | Lean proves that every opening draws. |

### Misère

**Prior work.** Golomb and Hales prove the center win at side three and first-player nonloss on odd boards. They record full line-free colorings from side four. Gardner reports that only the center wins at side three and claims a winning continuation must follow central reflection. Cain et al. record line-covering pairings for ordinary play from side eight onward. [Golomb and Hales, §6](https://library.slmath.org/books/Book42/files/golomb.pdf#page=12) · [Table 1](https://library.slmath.org/books/Book42/files/golomb.pdf#page=11) · [Gardner, p. 99](https://www.neeldhara.com/courses/2024/01-mg/02/bookchapter-02.pdf#page=6) · [Cain et al., §2.5](https://arxiv.org/html/2509.21494v1#S2.SS5)

**Our contribution.** On the three-cube, Lean verifies a winning non-antipodal reply after a center opening, refuting Gardner's claim about continuations. The antipodal coloring theorem strengthens the known existence result by giving a full line-free coloring with opposite colors on each antipodal pair for every cube of side at least four. Such a coloring gives a cooperative draw that follows central reflection. [Winning reply](TicTacToe/3D/Misere/Three/KernelSearch.lean) · [Antipodal colorings](TicTacToe/Common/DrawColoring.lean)

Lean formalizes the center win and the odd-side reflection guarantee, extends the reflection argument to the second player on even sides, and proves that every opening draws at $n\ge8$. The three-cube has a separate Lean replay for the noncentral opening losses. [Three-cube results](TicTacToe/3D/Misere/Three/README.md) · [Misère cube entry](Palomar/Cubic/Misere/comparator.json)

| Side length | Game value or guarantee | Opening classification |
| --- | --- | --- |
| $n=3$ | First-player win. | The center wins. Every other opening loses. [Reflection and replay proofs](TicTacToe/3D/Misere/Three/README.md) |
| $4\le n\le7$ | The first player can avoid losing on odd sides, and the second player can avoid losing on even sides. [Open game values](#open-questions). | [Open](#open-questions). |
| $n\ge8$ | Draw. | Lean proves that every opening draws. [Pairing proof](#proofs-for-individual-openings) |

## Open questions

- **Ordinary five-cube.** Can the first player force a win, or can the second player hold a draw? The related Maker–Breaker question asks whether Breaker can prevent every Maker line. [Cain et al., §6.2](https://arxiv.org/html/2509.21494v1#S6.SS2)
- **Misère cubes of side four through seven.** Which sizes draw under optimal play? Central reflection leaves a first-player win or a draw at odd sizes and a second-player win or a draw at even sizes. [Golomb and Hales, §6](https://library.slmath.org/books/Book42/files/golomb.pdf#page=12) · [Lean reflection theorems](TicTacToe/Common/Misere.lean)
- **Opening classifications.** What is the optimal-play value after each first move on the ordinary five-cube and on misère cubes of side four through seven?

## Proofs for individual openings

On the **misère four-square**, Lean checks the corner and edge strategies and transports them to every opening using line-preserving symmetries. Central reflection gives the second player nonloss. [Lean theorem](TicTacToe/2D/Misere/Four/Strategy.lean) · [Replay generator](TicTacToe/2D/Misere/Four/generate_certificate.py)

For **misère squares of side at least five and cubes of side at least eight**, a line-covering pairing gives the second player nonloss. The first player uses a pairing chosen for the prescribed opening. [Opening theorems](TicTacToe/Common/LargerBoards.lean) · [Pairing strategy](TicTacToe/Common/Pairing.lean)

- On an even board, pair the unused cells to complete a line-covering pairing. Start at the prescribed cell. When the opponent opens a fresh pair, take its mate. Whenever the opponent closes the pair started by the first player, start a fresh pair if a move remains. The first player never owns both cells of a pair.
- On an odd board, use a line-covering pairing that omits the prescribed cell. Pair any other unused cells, start at the omitted cell, and answer each opponent move with its mate. A finite matching check finds such pairings at side five in dimensions up to two and at side nine in dimensions up to three. Each matching assigns two distinct cells to every line and avoids the prescribed cell. On a larger board, choose a central interval of the base side length and group cells into slices by fixing their coordinates outside that interval. Give each slice one of the checked pairings, omitting the opening in the slice that contains it. The central segment of every full line is a full line in one slice and therefore contains a pair. [Slice construction](TicTacToe/Common/PairingExtension.lean)

Lean checks the odd base pairings and their omissions. Run `python3 scripts/check_misere_openings.py` to reproduce the independent exhaustive search and matching checks. [Base certificates](TicTacToe/Common/OmittingPairings.lean) · [Checker and certificate generator](scripts/check_misere_openings.py)

## Proof outline

- **Pairings and reflection.** In Maker–Breaker play, Maker tries to complete a line and Breaker tries to prevent every Maker line. Disjoint pairs that cover every line give Breaker a defense, which also gives a nonlosing strategy in ordinary play. On the ordinary seven-cube, an opening reduces the problem to assigning two free cells to each surviving line. On larger boards, pairings extend from even and odd base boards via slices. Central reflection gives the first player nonloss on odd misère boards and the second player nonloss on even misère boards. [Shared proofs](TicTacToe/Common) · [Manuscript](docs/paper/classical-outcomes/main.pdf)
- **Qubic.** Corner and edge openings give the first player strategies whose branches end in sequences of immediate threats. Line-preserving symmetries give a winning strategy after every opening. The checker groups opponent replies that admit the same forcing sequence. [Qubic formalization](TicTacToe/3D/Normal/Four/README.md)
- **Ordinary six-cube.** Symmetries reduce the opening cell. After Breaker’s second or third reply, the opening book assigns each surviving line to a component of free cells. Local defenses on disjoint components compose. For ordinary play, either player can use the defense, with the first player treating their opening mark as an extra defensive mark. [Defense composition](TicTacToe/Common/Positional.lean) · [Manuscript](TicTacToe/3D/Normal/Six/docs/paper/main.pdf)
- **Misère three-cube.** Every full two-coloring has a monochromatic line. X takes the center and replies at the antipode of each O move. A line through the center uses a split antipodal pair. An X line off the center would reflect to an O line already on the board. Since the board cannot fill safely, O loses. Coordinate symmetries transport the computed replies to every noncentral opening. [Reflection proof](TicTacToe/3D/Misere/Three/CubicMisere.lean) · [Search specification](TicTacToe/3D/Misere/Three/KernelSearch.lean) · [Manuscript](TicTacToe/3D/Misere/Three/docs/paper/main.pdf)
- **Three-square.** A finite recurrence asks whether the mover can force a win or can force at least a draw. After a safe move, forcing a win is equivalent to denying the opponent a draw or better. The proof reuses values from positions with fewer empty cells. [Opening theorems](TicTacToe/2D/Misere/Three/Planar.lean) · [Manuscript](TicTacToe/2D/Misere/Three/docs/paper/main.pdf)

## Layout

```text
TicTacToe.lean               Lean library entry point
TicTacToe/
├── Common/                 geometry, game rules, pairing and matching proofs
├── Outcomes.lean            win and draw theorems on squares and cubes
├── 2D/                      ordinary and misère squares
└── 3D/                      ordinary and misère cubes
Palomar/
├── Planar/
│   ├── Ordinary/            ordinary square outcomes
│   └── Misere/              misère square outcomes and three-square openings
└── Cubic/
    ├── Ordinary/
    │   ├── Three/           three-cube opening classification
    │   ├── Four/            Qubic opening wins
    │   ├── Six/             six-cube draw
    │   └── AtLeastSeven/    draws for side seven and above
    └── Misere/              openings, reflection guarantees and large-board draws
docs/figures/                board illustrations
scripts/Audit.lean           axiom audit
```

## Verification

The project uses Lean 4.36.0 and its standard library. From the repository root, build the library and Palomar modules, then run the axiom audit.

```sh
lake build
lake build Palomar
lake build Audit
find Palomar -name comparator.json -exec sh -c '
  for config do
    lake env lake comparator --config="$config" || exit 1
  done
' sh {} +
```

The case READMEs give the external replays for the ordinary and misère cubes. Build any manuscript with `tectonic main.tex` from its `docs/paper` directory.

## Palomar

Each case has a standalone Challenge and a Solution importing its proof library. The Comparator lists the declarations to check, and the metadata records their scope. The manual preflight takes a case and an authorization relationship. [Palomar preflight workflow](.github/workflows/palomar_preflight.yml)

| Entry | Lean statements | Configuration |
| --- | --- | --- |
| Squares, ordinary | [Challenge](Palomar/Planar/Ordinary/Challenge.lean) · [Solution](Palomar/Planar/Ordinary/Solution.lean) | [Comparator](Palomar/Planar/Ordinary/comparator.json) · [Metadata](Palomar/Planar/Ordinary/formalization.yaml) |
| Squares, misère | [Challenge](Palomar/Planar/Misere/Challenge.lean) · [Solution](Palomar/Planar/Misere/Solution.lean) | [Comparator](Palomar/Planar/Misere/comparator.json) · [Metadata](Palomar/Planar/Misere/formalization.yaml) |
| Three-cube, ordinary | [Challenge](Palomar/Cubic/Ordinary/Three/Challenge.lean) · [Solution](Palomar/Cubic/Ordinary/Three/Solution.lean) | [Comparator](Palomar/Cubic/Ordinary/Three/comparator.json) · [Metadata](Palomar/Cubic/Ordinary/Three/formalization.yaml) |
| Four-cube, ordinary | [Challenge](Palomar/Cubic/Ordinary/Four/Challenge.lean) · [Solution](Palomar/Cubic/Ordinary/Four/Solution.lean) | [Comparator](Palomar/Cubic/Ordinary/Four/comparator.json) · [Metadata](Palomar/Cubic/Ordinary/Four/formalization.yaml) |
| Six-cube, ordinary | [Challenge](Palomar/Cubic/Ordinary/Six/Challenge.lean) · [Solution](Palomar/Cubic/Ordinary/Six/Solution.lean) | [Comparator](Palomar/Cubic/Ordinary/Six/comparator.json) · [Metadata](Palomar/Cubic/Ordinary/Six/formalization.yaml) |
| Cubes of side at least seven, ordinary | [Challenge](Palomar/Cubic/Ordinary/AtLeastSeven/Challenge.lean) · [Solution](Palomar/Cubic/Ordinary/AtLeastSeven/Solution.lean) | [Comparator](Palomar/Cubic/Ordinary/AtLeastSeven/comparator.json) · [Metadata](Palomar/Cubic/Ordinary/AtLeastSeven/formalization.yaml) |
| Cubes, misère | [Challenge](Palomar/Cubic/Misere/Challenge.lean) · [Solution](Palomar/Cubic/Misere/Solution.lean) | [Comparator](Palomar/Cubic/Misere/comparator.json) · [Metadata](Palomar/Cubic/Misere/formalization.yaml) |

[Credits](CREDITS.md) · [Apache-2.0 license](LICENSE)
