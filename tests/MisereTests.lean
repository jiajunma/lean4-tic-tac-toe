import TicTacToe.Play

open Plane.Misere

-- Check all nine openings from X's perspective, with O to move.
example : ¬ CanForceDraw [board| X . .  . . .  . . .] := by solve_tictactoe
example : ¬ CanForceDraw [board| . X .  . . .  . . .] := by solve_tictactoe
example : ¬ CanForceDraw [board| . . X  . . .  . . .] := by solve_tictactoe
example : ¬ CanForceDraw [board| . . .  X . .  . . .] := by solve_tictactoe
example : IsDraw [board| . . .  . X .  . . .] := by solve_tictactoe
example : ¬ CanForceDraw [board| . . .  . . X  . . .] := by solve_tictactoe
example : ¬ CanForceDraw [board| . . .  . . .  X . .] := by solve_tictactoe
example : ¬ CanForceDraw [board| . . .  . . .  . X .] := by solve_tictactoe
example : ¬ CanForceDraw [board| . . .  . . .  . . X] := by solve_tictactoe

example : CanForceDraw
  [board|
    . . .
    . X .
    . . .
  ] := by
  solve_tictactoe

example : IsDraw [board| . . .  . . .  . . .] := by solve_tictactoe
example : ¬ CanForceWin [board| . . .  . X .  . . .] := by solve_tictactoe

-- The marks are local to the grammar, even when a second macro emits the literal.
macro "centerOpening" : term => `([board| . . .  . X .  . . .])
example : IsDraw centerOpening := by solve_tictactoe
example (X O : Nat) : X + O = O + X := Nat.add_comm X O

-- A named board and a local let, including a winning position that is not a draw.
def corner := [board| X . .  . . .  . . .]
def winning := [board| X . X  O O .  . O X]
example : CanForceWin winning := by solve_tictactoe
example : CanForceDraw winning := by solve_tictactoe
example : ¬ IsDraw winning := by solve_tictactoe
example : IsDraw [board| X . .  . O .  . . .] := by
  let b := [board| X . .  . O .  . . .]
  have h : IsDraw b := by solve_tictactoe
  exact h

-- Misère terminal positions, including a ninth move making two diagonals.
example : ¬ CanForceDraw [board| X X X  O O .  . . .] := by solve_tictactoe
example : CanForceWin [board| X X .  . . X  O O O] := by solve_tictactoe
example : IsDraw [board| X X O  O O X  X X O] := by solve_tictactoe
example : ¬ CanForceDraw [board| X O X  O X O  X O X] := by solve_tictactoe

/-- error: O can force a win. Try proving
¬CanForceDraw corner -/
#guard_msgs in
example : CanForceDraw corner := by solve_tictactoe

/-- error: expected X, O or . -/
#guard_msgs in
#check [board| . . .  . Q .  . . .]

/-- error: X starts and players alternate. Found 0 X and 1 O. -/
#guard_msgs in
#check [board| . . .  . O .  . . .]

/-- error: play must stop as soon as a player makes a line -/
#guard_msgs in
#check [board| X X X  . . O  O O .]

/-- error: expected a concrete [board| ... ] position -/
#guard_msgs in
example (b : Board) : IsDraw b := by solve_tictactoe

/--
info: Draw under optimal play.
  [apply] example : IsDraw [board|
    . . .
    . X .
    . . .
  ] := by solve_tictactoe
-/
#guard_msgs in
#tictactoe [board| . . .  . X .  . . .]

#play_tictactoe
#play_tictactoe corner
#guard Play.game.javascript.contains "Prove result"
#guard Play.bestMove 0 0 == some 16
#guard Play.bestMove 7 24 == none
