"""Cross-check the Lean demo against an independent game tree on strings."""

import subprocess
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LINES = (
    (0, 1, 2), (3, 4, 5), (6, 7, 8),
    (0, 3, 6), (1, 4, 7), (2, 5, 8),
    (0, 4, 8), (2, 4, 6),
)

# Include all pairs of masks, even invalid ones, to test the board validator.
DUMP = """
import TicTacToe.Play
open Plane.Misere
#eval show IO Unit from do
  for x in [:512] do
    for o in [:512] do
      if legal x o then
        let value := match classify x o with
          | .win => 1
          | .draw => 0
          | .loss => (-1 : Int)
        IO.println s!"{x} {o} {value} {(Play.bestMove x o).getD 0}"
"""


def reference():
    positions = {}

    @lru_cache(None)
    def solve(board):
        player = "X" if board.count("X") == board.count("O") else "O"
        replies = {}
        for a, b, c in LINES:
            if board[a] != "." and board[a] == board[b] == board[c]:
                value = -1 if board[a] == "X" else 1
                break
        else:
            for i, cell in enumerate(board):
                if cell == ".":
                    replies[1 << i] = solve(board[:i] + player + board[i + 1:])
            choose = max if player == "X" else min
            value = choose(replies.values(), default=0)

        masks = tuple(sum(1 << i for i, cell in enumerate(board) if cell == p) for p in "XO")
        optimal = {move for move, score in replies.items() if score == value}
        positions[masks] = (value, optimal or {0})
        return value

    solve(".........")
    return positions


def main():
    expected = reference()
    rows = subprocess.check_output(
        ["lake", "env", "lean", "--stdin"], input=DUMP, text=True, cwd=ROOT
    )
    for row in rows.splitlines():
        x, o, result, move = map(int, row.split())
        if (x, o) not in expected:
            raise ValueError(f"Unreachable or duplicate position {(x, o)}")
        value, moves = expected.pop((x, o))
        if result != value or move not in moves:
            raise ValueError(f"{(x, o)} gave {(result, move)}, expected {value} and one of {moves}")
    if expected:
        raise ValueError(f"Lean missed {len(expected)} positions, including {next(iter(expected))}")
    print(f"Verified legality, outcome and optimal move for all {len(rows.splitlines())} positions.")


if __name__ == "__main__":
    main()
