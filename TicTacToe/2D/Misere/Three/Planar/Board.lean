module

public import TicTacToe.«2D».Misere.Three.Planar.Semantics

/-! Three-square misère play from X's perspective, including finished games. -/

@[expose] public section

namespace Plane.Misere

/-- The number of marks of one color. -/
def count (m : Nat) : Nat := moves.countP fun p ↦ m &&& p != 0

-- Removing the final mark must break *all* the lines of the player who just lost.
def lastMove (m : Nat) : Bool :=
  moves.any fun p ↦ m &&& p != 0 && !line (m ^^^ p)

/-- X starts, play alternates, and the first line ends the game. Since lines persist,
a line-free predecessor can be reached by interleaving its two sets of marks in any order. -/
def legal (x o : Nat) : Bool :=
  x < 512 && o < 512 && x &&& o == 0 &&
    if count x == count o then !line x && (!line o || lastMove o)
    else count x == count o + 1 && !line o && (!line x || lastMove x)

/-- Row-major masks, with the low bit at the top left. -/
structure Board where
  x : Nat
  o : Nat
  valid : legal x o = true

/-- With equal counts X moves next. On O's turn X must deny O the complementary
threshold. A line takes precedence over a full board. -/
def XForces (b : Board) (strict : Bool) : Prop :=
  if line b.x then False
  else if line b.o then True
  else if count b.x = count b.o then
    Forces true (9 - count b.x - count b.o) strict (marks b.x) (marks b.o)
  else
    ¬ Forces true (9 - count b.x - count b.o) (!strict) (marks b.o) (marks b.x)

/-- X can guarantee at least a draw, even if O moves next. -/
def CanForceDraw (b : Board) : Prop := XForces b false

/-- X can guarantee a win. -/
def CanForceWin (b : Board) : Prop := XForces b true

/-- Optimal play draws. X can avoid losing but cannot force a win. -/
def IsDraw (b : Board) : Prop := CanForceDraw b ∧ ¬ CanForceWin b

/-- Executable minimax test. The metaprogram can run it on the two literal masks. -/
def search (x o : Nat) (strict : Bool) : Bool :=
  if line x then false
  else if line o then true
  else if count x = count o then canForce true (9 - count x - count o) strict x o
  else !canForce true (9 - count x - count o) (!strict) o x

theorem search_correct (b : Board) (s : Bool) :
    XForces b s ↔ search b.x b.o s = true := by
  unfold XForces search
  split
  · simp
  split
  · simp
  split <;> simp [← canForce_correct]

/-- Reuse the project's checked opening proofs during live editing. -/
theorem search_first (b : Board) (i : Fin 9) (h : b.x = 2 ^ i.val ∧ b.o = 0) (s : Bool) :
    search b.x b.o s = (!s && i.val == 4) := by
  have single : ∀ j : Fin 9, line (2 ^ j.val) = false ∧ count (2 ^ j.val) = 1 := by
    decide +kernel
  rw [h.1, h.2, search, (single i).1, (single i).2]
  change opening true s i = _
  cases s
  · exact misere_can_draw i
  · exact misere_cannot_win i

/-- Check the empty board once, instead of expanding the tree in every demo. -/
theorem search_empty (b : Board) (h : b.x = 0 ∧ b.o = 0) (s : Bool) :
    search b.x b.o s = !s := by
  rw [h.1, h.2]
  cases s <;> decide +kernel

end Plane.Misere
