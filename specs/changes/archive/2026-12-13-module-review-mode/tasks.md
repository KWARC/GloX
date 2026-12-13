# Tasks: Module review mode (teaching-promise triples)

> **Layer:** *do* — atomic Apply checklist only. No new requirements; each step traces to
> `proposal.md` / `design.md`.

---

## Remove superseded work (design.md "Removed", Q12)

- [x] Restore tracked files touched by the superseded change to HEAD (schema, serverFn, TeX lib, route, components, canonical specs); delete its untracked files, migration, and archive folder.

## Red phase (tests must fail first)

- [x] `src/lib/moduleTeachingPromise.test.ts` — S-MOD-34, S-MOD-37 → FAIL (module missing)
- [x] `src/server/modules/moduleTeachingGuards.test.ts` — S-MOD-35 → FAIL (module missing)
- [x] `src/server/modules/moduleTeaching.test.ts` — S-MOD-33, S-MOD-35, S-MOD-36, S-MOD-38 contracts → FAIL
- [x] `src/lib/moduleDescriptionTex.sections.test.ts` — S-MOD-40, S-MOD-41 → FAIL

## Implementation

- [x] Schema `Triple` + migration `20261213120000_triple`; `prisma generate` — S-MOD-33
- [x] `src/lib/moduleTeachingPromise.ts` — S-MOD-34, S-MOD-37
- [x] `src/server/modules/moduleTeachingGuards.ts` — S-MOD-35
- [x] `setModuleSymbolStatus`; page and export payloads; triple cleanup in delete/reset/mark — S-MOD-35, S-MOD-36, S-MOD-38, S-MOD-41
- [x] `moduleDescriptionTex.ts` concepts + sections + compose — S-MOD-40, S-MOD-41
- [x] `ExtractedTextPanel.renderFooter`; `SymbolStatusWidgets`, `useSymbolStatus`, `ModuleReviewPanel`; statements and definitions sections; route mode toggle — S-MOD-39

## Verify

<!-- Apply-time: confirm mapped tests run before handing off for human PR review. -->
- [x] `pnpm vitest run` green; `pnpm typecheck` clean; no untraced EARS rules from design.md Test mapping.

---

## Verify report (agent, REVIEW_GUIDE §1.5) — 2026-12-13

- **Tasks:** all boxes ticked; Red confirmed failing for the right reason (missing modules, schema,
  migration, serverFn slices, TeX headings) before implementation.
- **Tests:** `pnpm vitest run` 25 files / 190 tests green; `pnpm typecheck` clean.
- **MUST NOTs with negative tests:** no FK from `Triple` to ModuleDescription/FloDownBlock; no
  `requireExtractorPlus` or client user id in `setModuleSymbolStatus`; no block/version/module writes
  there (BUG-002); superseded placement model/API absent; duplicate does not use its own concepts.
- **Design deviation (simpler, same behaviour):** Review mode swaps the right panel for
  `ModuleReviewPanel` instead of passing `reviewMode` into `ModuleDefinitionsSection`, so Extract mode
  code is untouched (R-MOD-33/38). Left-side widgets use `ModuleStatementsSection.reviewTriples`.
- **Waivers / Gaps (owner Abhishek Chugh):** no live Curator/Extractor auth or Postgres test, no
  component/browser test for the widgets, Review toggle, or panel.
- **Human follow-ups:** apply migration `20261213120000_triple` (drop `ModuleDefinitionPlacement`
  manually if the superseded migration was ever run); manual browser check of Review mode and of
  Preview LaTeX / Show FTML (three new trailing sections); then commit.
- **Not done by design:** Archive/fold, commit.

<!-- After human code review: run post-review Verify (REVIEW_GUIDE §1.5), then Archive —
     fold deltas into canonical specs and move this set to
     /specs/changes/archive/YYYY-MM-DD-module-review-mode/. (Archive intentionally not done.) -->
