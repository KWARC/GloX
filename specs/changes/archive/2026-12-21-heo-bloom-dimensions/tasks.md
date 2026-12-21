# Tasks: HEO teaching promises with Bloom dimensions

## Red

- [x] Cover RDF pair graph, derivation and prerequisite exclusion (S-MOD-43).
- [x] Cover default, validated edits, and round-trip grouping (S-MOD-33–38).

## Apply

- [x] Persist and project pair graphs; serialize writes with lifecycle cleanup (S-MOD-33–38).
- [x] Export the full RDF pair graph (S-MOD-43).
- [x] Reuse the licensed icons in the shared Review widget (S-MOD-39/42).

## Verify

- [x] Run mapped tests, typecheck, and reconcile implementation against deltas.
- [x] Record Verify evidence and remaining runtime gaps before human review.

Interim review delegated by Abhishek Chugh on 2026-12-21. Do not Archive without human review.

## Verify report — 2026-12-21

- **Red:** four expected failures before Apply: the old RDF output treated blank-node IDs as
  IRI objects, and classification/graph helpers did not yet exist.
- **Mapped checks:** 209 tests in 30 files pass; typecheck, production build, and diff checks pass.
  RDF is checked with a Turtle parser; mutation/cleanup is tested with an in-memory Prisma
  boundary. Server contract tests cover authorization and lock/transaction wiring; the
  six controls and the last-selection guard have a DOM test. Build reports chunk-size warnings.
- **Design:** `Triple` stores three rows per selected pair. Mutations and delete/reset/duplicate
  cleanup share a module row lock. Readers project complete pairs to one concept record so
  existing Review grouping and TeX do not acquire duplicate symbols. No schema migration.
- **PRD teach-back:** Classifying starts at Remember. Selecting multiple dimensions keeps one
  category; changing it preserves the selections. Clearing drops all selections; the last
  selection cannot be switched off independently. The download links both ULO fields from
  each blank node and derives the teaching promise from Main and Anticipated, not Prerequisites.
- **Negative checks:** parsed RDF excludes the boolean and prerequisite promise; the store test
  leaves unrelated triples intact; the existing guard and contract tests cover duplicate
  rejection, the Curator/Admin boundary, and no FloDown/module writes from classification.
- **Runtime gaps:** no live PostgreSQL concurrency or signed-in browser test; isolated Docker
  was unavailable in the session. The operator's agreed pre-rollout `Triple` clear has not been
  performed. No database or deployed app was changed.
- **Human sign-off:** Abhishek Chugh — 2026-12-21 (requested “fold and commit” after review);
  runtime gaps and the operator-owned cutover remain recorded above.

**Dropdown layout follow-up:** the status emoji appears before the concept name and the selected
Bloom icons after it. All six toggles live inside the classification dropdown and keep it open
when edited. A DOM test covers icon order and selecting dimensions and status in the same
dropdown. Recheck: 210 tests in 31 files, typecheck, and diff checks pass.
