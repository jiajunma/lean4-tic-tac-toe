module

meta import Lean.Elab.Command
import all Palomar.Planar.Ordinary.Solution
import all Palomar.Planar.Misere.Solution
import all Palomar.Cubic.Ordinary.Three.Solution
import all Palomar.Cubic.Ordinary.Four.Solution
import all Palomar.Cubic.Ordinary.Six.Solution
import all Palomar.Cubic.Ordinary.AtLeastSeven.Solution
import all Palomar.Cubic.Misere.Solution
import all TicTacToe
import all TicTacToe.Play
import all TicTacToe.«3D».Misere.Three.CubicMisere
import all TicTacToe.«3D».Misere.Three.KernelSearch
import all TicTacToe.«3D».Misere.Three.Certificate
import all TicTacToe.«3D».Misere.Three.CoveredReplay
import all TicTacToe.«3D».Misere.Three.DependencyTable
import all TicTacToe.«3D».Misere.Three.Endgame
import all TicTacToe.«3D».Misere.Three.EndgameCache
import all TicTacToe.«3D».Misere.Three.FastReplay
import all TicTacToe.«3D».Misere.Three.GroupedReplay
import all TicTacToe.«3D».Misere.Three.LocalReplay
import all TicTacToe.«3D».Misere.Three.Matching
import all TicTacToe.«3D».Misere.Three.MaskTransform
import all TicTacToe.«3D».Misere.Three.Packed
import all TicTacToe.«3D».Misere.Three.PackedDependencies
import all TicTacToe.«3D».Misere.Three.Replay
import all TicTacToe.«3D».Misere.Three.Reserve
import all TicTacToe.«3D».Misere.Three.Restricted
import all TicTacToe.«3D».Misere.Three.SparseMatching
import all TicTacToe.«3D».Misere.Three.StockPlan
import all TicTacToe.«2D».Misere.Three.Planar
import all TicTacToe.«2D».Misere.Three.Planar.L0Part0
import all TicTacToe.«2D».Misere.Three.Planar.L1Part0
import all TicTacToe.«2D».Misere.Three.Planar.L1Part1
import all TicTacToe.«2D».Misere.Three.Planar.L1Part2
import all TicTacToe.«2D».Misere.Three.Planar.L1Part3
import all TicTacToe.«2D».Misere.Three.Planar.L2Part0
import all TicTacToe.«2D».Misere.Three.Planar.L2Part1
import all TicTacToe.«2D».Misere.Three.Planar.L2Part2
import all TicTacToe.«2D».Misere.Three.Planar.L2Part3
import all TicTacToe.«2D».Misere.Three.Planar.L2Part4
import all TicTacToe.«2D».Misere.Three.Planar.L2Part5
import all TicTacToe.«2D».Misere.Three.Planar.L2Part6
import all TicTacToe.«2D».Misere.Three.Planar.L3Part0
import all TicTacToe.«2D».Misere.Three.Planar.L3Part1
import all TicTacToe.«2D».Misere.Three.Planar.L3Part2
import all TicTacToe.«2D».Misere.Three.Planar.L3Part3
import all TicTacToe.«2D».Misere.Three.Planar.L3Part4
import all TicTacToe.«2D».Misere.Three.Planar.L3Part5
import all TicTacToe.«2D».Misere.Three.Planar.L3Part6
import all TicTacToe.«2D».Misere.Three.Planar.L3Part7
import all TicTacToe.«2D».Misere.Three.Planar.L3Part8
import all TicTacToe.«2D».Misere.Three.Planar.L3Part9
import all TicTacToe.«2D».Misere.Three.Planar.L4Part0
import all TicTacToe.«2D».Misere.Three.Planar.L4Part1
import all TicTacToe.«2D».Misere.Three.Planar.L4Part2
import all TicTacToe.«2D».Misere.Three.Planar.L4Part3
import all TicTacToe.«2D».Misere.Three.Planar.L4Part4
import all TicTacToe.«2D».Misere.Three.Planar.L4Part5
import all TicTacToe.«2D».Misere.Three.Planar.L4Part6
import all TicTacToe.«2D».Misere.Three.Planar.L4Part7
import all TicTacToe.«2D».Misere.Three.Planar.L5Part0
import all TicTacToe.«2D».Misere.Three.Planar.L5Part1
import all TicTacToe.«2D».Misere.Three.Planar.L5Part2
import all TicTacToe.«2D».Misere.Three.Planar.L5Part3
import all TicTacToe.«2D».Misere.Three.Planar.L5Part4
import all TicTacToe.«2D».Misere.Three.Planar.L5Part5
import all TicTacToe.«2D».Misere.Three.Planar.L6Part0
import all TicTacToe.«2D».Misere.Three.Planar.L6Part1
import all TicTacToe.«2D».Misere.Three.Planar.L6Part2
import all TicTacToe.«2D».Misere.Three.Planar.L7Part0
import all TicTacToe.«2D».Misere.Three.Planar.L7Part1
import all TicTacToe.«2D».Misere.Three.Planar.L8Part0
import all TicTacToe.«2D».Misere.Three.Planar.Level0
import all TicTacToe.«2D».Misere.Three.Planar.Level1
import all TicTacToe.«2D».Misere.Three.Planar.Level2
import all TicTacToe.«2D».Misere.Three.Planar.Level3
import all TicTacToe.«2D».Misere.Three.Planar.Level4
import all TicTacToe.«2D».Misere.Three.Planar.Level5
import all TicTacToe.«2D».Misere.Three.Planar.Level6
import all TicTacToe.«2D».Misere.Three.Planar.Level7
import all TicTacToe.«2D».Misere.Three.Planar.Level8
import all TicTacToe.«2D».Misere.Three.Planar.Rules
import all TicTacToe.«2D».Misere.Three.Planar.Semantics
import all TicTacToe.«2D».Misere.Three.Planar.Board
import all TicTacToe.«2D».Misere.Three.Planar.Tactic
import all TicTacToe.«3D».Normal.Six.SixCube
import all TicTacToe.«3D».Normal.Six.SixCube.Board
import all TicTacToe.Common.Positional
import all TicTacToe.«3D».Normal.Six.SixCube.Defs
import all TicTacToe.«3D».Normal.Six.SixCube.FixedFive

import all TicTacToe.Outcomes
import all TicTacToe.«2D».Normal.Outcomes
import all TicTacToe.«2D».Misere.Outcomes
import all TicTacToe.«3D».Normal.Seven.Outcomes
import all TicTacToe.Common.BitPairingTable
import all TicTacToe.Common.Bitboard
import all TicTacToe.Common.Board
import all TicTacToe.Common.CompletePairing
import all TicTacToe.Common.Enumeration
import all TicTacToe.Common.GuardEmbedding
import all TicTacToe.Common.LargerBoards
import all TicTacToe.Common.LocalFamilies
import all TicTacToe.Common.LocalMoves
import all TicTacToe.Common.Matching
import all TicTacToe.Common.MatchingDefense
import all TicTacToe.Common.MatchingPatch
import all TicTacToe.Common.Misere
import all TicTacToe.Common.MisereBook
import all TicTacToe.Common.MisereSymmetry
import all TicTacToe.Common.OmittingPairings
import all TicTacToe.Common.Ordinary
import all TicTacToe.Common.OrdinaryAcross
import all TicTacToe.Common.OrdinaryMoves
import all TicTacToe.Common.OrdinaryNode
import all TicTacToe.Common.OrdinarySymmetry
import all TicTacToe.Common.Pairing
import all TicTacToe.Common.PairingExtension
import all TicTacToe.Common.PairingSmallDimensions
import all TicTacToe.Common.PairingTable
import all TicTacToe.«2D».Misere.Four.Rules
import all TicTacToe.«2D».Misere.Four.Opening
import all TicTacToe.«2D».Misere.Four.Strategy
import all TicTacToe.«2D».Normal.Four.Strategy
import all TicTacToe.«2D».PairingTables
import all TicTacToe.«3D».Normal.Three.Strategy
import all TicTacToe.«3D».Normal.Four.Rules
import all TicTacToe.«3D».Normal.Four.Geometry
import all TicTacToe.«3D».Normal.Four.PackedChecks
import all TicTacToe.«3D».Normal.Four.PackedLanes
import all TicTacToe.«3D».Normal.Four.SparseTransport
import all TicTacToe.«3D».Normal.Four.Strategy
import all TicTacToe.«3D».Normal.Four.Symmetries
import all TicTacToe.«3D».Normal.Six.Certificate.Board
import all TicTacToe.«3D».Normal.Six.Certificate.First
import all TicTacToe.«3D».Normal.Six.Certificate.Geometry
import all TicTacToe.«3D».Normal.Six.Certificate.Handoff
import all TicTacToe.«3D».Normal.Six.Certificate.Strategy
import all TicTacToe.«3D».Normal.Six.Certificate.Symmetries
import all TicTacToe.«3D».Normal.Seven.Certificate
import all TicTacToe.«3D».Normal.Seven.Plan
import all TicTacToe.«3D».Normal.Seven.Strategy
import all TicTacToe.«3D».PairingTables

/-! Audit the axioms of the game library and Palomar solutions. -/

open Lean Elab Command

private meta def isGameModule (m : Name) : Bool :=
  [`TicTacToe, `Palomar].any (·.isPrefixOf m)

run_cmd do
  let env ← getEnv
  let allowed := [``propext, ``Classical.choice, ``Quot.sound]
  let mut failures := #[]
  for m in env.header.moduleNames, d in env.header.moduleData do
    if isGameModule m then
      for decl in d.constNames do
        let axioms ← liftCoreM <| collectAxioms decl
        let unexpected := axioms.filter (!allowed.contains ·)
        unless unexpected.isEmpty do
          failures := failures.push (decl, unexpected)
  unless failures.isEmpty do
    throwError m!"Nonstandard axiom dependencies: {failures}"
  logInfo "All game declarations use only the standard Lean axioms."
