import TicTacToe.Play

open Plane.Misere

-- Which opening lets X guarantee a draw?
-- Put the cursor on the next line. Choose a square in the Infoview, then click Prove result.
#play_tictactoe

-- Move X anywhere. Click the suggestion to turn the question into a checked proof.
#tictactoe [board|
  . . .
  . X .
  . . .
]

-- State a conjecture yourself. The tactic will tell you if the claim is false.
example : CanForceDraw
  [board|
    . . .
    . X .
    . . .
  ] := by
  solve_tictactoe
