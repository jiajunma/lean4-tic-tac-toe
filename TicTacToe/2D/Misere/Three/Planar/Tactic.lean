module

public import TicTacToe.«2D».Misere.Three.Planar.Board
meta import TicTacToe.«2D».Misere.Three.Planar.Board
public meta import Lean.Elab.Tactic
public meta import Lean.Meta.Tactic.TryThis

/-! Write a position as a diagram. Ask Lean to classify it, or prove a claim about it. -/

public meta section

namespace Plane.Misere

open Lean Meta Elab Tactic

declare_syntax_cat tttCell
syntax "." : tttCell
syntax ident : tttCell

declare_syntax_cat tttRow
syntax tttCell ppHardSpace tttCell ppHardSpace tttCell : tttRow

private def parseRows (a b c : TSyntax `tttRow) : MacroM (Nat × Nat) := do
  let cells := #[a, b, c].flatMap fun row => row.raw.getArgs
  let mut x := 0
  let mut o := 0
  for cell in cells, i in List.range 9 do
    match (⟨cell⟩ : TSyntax `tttCell) with
    | `(tttCell| .) => pure ()
    | `(tttCell| $id:ident) =>
      match id.getId.eraseMacroScopes with
      | `X => x := x ||| 2 ^ i
      | `O => o := o ||| 2 ^ i
      | _ => Macro.throwErrorAt id "expected X, O or ."
    | _ => Macro.throwUnsupported
  unless legal x o do
    if count x != count o && count x != count o + 1 then
      Macro.throwError s!"X starts and players alternate. Found {count x} X and {count o} O."
    Macro.throwError "play must stop as soon as a player makes a line"
  return (x, o)

/-- Nine cells in reading order. X starts, O replies, and a dot is empty. -/
macro:max "[board|" ppLine a:tttRow ppLine b:tttRow ppLine c:tttRow ppDedent(ppLine) "]" :
    term => do
  let (x, o) ← parseRows a b c
  `(Board.mk $(quote x) $(quote o) (by decide))

-- Restore the diagram in goals, error messages and generated code.
@[app_unexpander Board.mk]
def unexpandBoard : PrettyPrinter.Unexpander
  | `($_ $x:num $o:num $_) => do
    let cell (i : Nat) : PrettyPrinter.UnexpandM (TSyntax `tttCell) := do
      if x.getNat.testBit i then `(tttCell| $(mkIdent `X):ident)
      else if o.getNat.testBit i then `(tttCell| $(mkIdent `O):ident)
      else `(tttCell| .)
    let row (i : Nat) : PrettyPrinter.UnexpandM (TSyntax `tttRow) := do
      `(tttRow| $(← cell i):tttCell $(← cell (i+1)):tttCell $(← cell (i+2)):tttCell)
    `([board| $(← row 0) $(← row 3) $(← row 6)])
  | _ => throw ()

/-- Read a literal, a named board or a local let without evaluating arbitrary user code. -/
def readBoard (b : Expr) : MetaM (Nat × Nat) := do
  let mask (proj : Name) : MetaM Nat := do
    let some n ← getNatValue? (← whnf (mkApp (mkConst proj) b))
      | throwError "expected a concrete [board| ... ] position"
    return n
  return (← mask ``Board.x, ← mask ``Board.o)

inductive Outcome where
  | win | draw | loss
  deriving BEq

-- This computation selects a statement. The proof below checks it independently.
def classify (x o : Nat) : Outcome :=
  if !search x o false then .loss
  else if search x o true then .win
  else .draw

def Outcome.message : Outcome → String
  | .win => "X can force a win."
  | .draw => "Draw under optimal play."
  | .loss => "O can force a win."

private def Outcome.claim (v : Outcome) (b : Expr) : Expr :=
  match v with
  | .win => mkApp (mkConst ``CanForceWin) b
  | .draw => mkApp (mkConst ``IsDraw) b
  | .loss => mkNot (mkApp (mkConst ``CanForceDraw) b)

/-- Prove a concrete CanForceDraw, CanForceWin or IsDraw claim, or its negation. -/
elab "solve_tictactoe" : tactic => withMainContext do
  let goal ← instantiateMVars (← getMainTarget)
  let neg := goal.isAppOf ``Not
  let p := if neg then goal.appArg! else goal
  unless p.isAppOf ``CanForceDraw || p.isAppOf ``CanForceWin || p.isAppOf ``IsDraw do
    throwError "expected CanForceDraw, CanForceWin or IsDraw, optionally preceded by ¬"
  let board := p.appArg!
  let (x, o) ← readBoard board
  let v := classify x o
  let holds := if p.isAppOf ``CanForceDraw then v != .loss
    else if p.isAppOf ``CanForceWin then v == .win else v == .draw
  if holds == neg then
    throwError "{v.message} Try proving\n{v.claim board}"
  let b ← Term.exprToSyntax board
  if o == 0 then
    let cached ← if x == 0 then `(search_empty $b (by decide))
      else `(search_first $b $(quote x.log2) (by decide))
    evalTactic (← `(tactic|
      simp only [IsDraw, CanForceDraw, CanForceWin, search_correct, ($cached)] <;> decide +kernel))
  else
    evalTactic (← `(tactic|
      simp only [IsDraw, CanForceDraw, CanForceWin, search_correct] <;> decide +kernel))

def elabBoard (b : Term) : TermElabM Expr := do
  let e ← Term.elabTermEnsuringType b (mkConst ``Board)
  Term.synthesizeSyntheticMVarsNoPostponing
  instantiateMVars e

/-- Run the same tactic for a query and for a widget click. Only offer the code after
the kernel has checked the proof against the computed proposition. -/
def checkedExample (b : Expr) : TermElabM (String × String) := Term.withoutErrToSorry do
  let (x, o) ← readBoard b
  let v := classify x o
  let goal := v.claim b
  let proof ← Term.elabTermAndSynthesize (← `(by solve_tictactoe)) goal
  if proof.hasSorry || proof.hasMVar then throwError "the proof is incomplete"
  checkWithKernel (mkExpectedPropHint proof goal)
  let pred := if v == .loss then goal.appArg! else goal
  let name ← unresolveNameGlobalAvoidingLocals pred.getAppFn.constName!
  let sign := if v == .loss then "¬ " else ""
  let diagram := (← ppExpr b).pretty
  let arg := if b.isAtomic || b.isAppOf ``Board.mk then diagram else s!"({diagram})"
  return (v.message, s!"example : {sign}{name} {arg} := by solve_tictactoe")

/-- Check the exact result and offer a one-click replacement with the proved example. -/
elab "#tictactoe " b:term : command => do
  let (msg, code) ← Command.liftTermElabM do checkedExample (← elabBoard b)
  Command.liftCoreM <| Meta.Tactic.TryThis.addSuggestion (← getRef) code (header := msg)

end Plane.Misere
