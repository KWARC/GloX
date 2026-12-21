# Clarify: HEO teaching promises with Bloom dimensions

> **Phase:** Full SDD / Clarify. No proposal, design, or tasks before **Lock it**.
> [Clarify and Propose guide](../../CLARIFY_AND_PROPOSE.md)

## Feature request

Use the same concept–cognitive-dimension blank-node shape that MathHub uses for learning-object
objectives and prerequisites, as the object of the four HEO module relations. Add six multi-select
Bloom icon buttons with hover text to module Review, using assets from ALeA/sTeX-React. Select Remember
by default when classifying a concept. Keep one classification per concept in v1; allow different
classifications for different dimensions of the same concept in a later change.

## Restatement

A Curator or Admin chooses a status and one or more Bloom dimensions for a concept in a module.
Every widget for that module and symbol reflects the same status and dimensions. In HEO RDF, each
selected concept–dimension pair is a blank node linked from the module by its classification
predicate. `Triple` stores that classification edge and both outgoing edges from the pair node:
`ulo:po-symbol` to the original symbol URI and `ulo:cognitive-dimension` to the exact ULO
dimension IRI. The RDF download emits all three edges. It also derives `heo:teachingPromise`
edges to the same Main and Anticipated pair nodes, replacing the current boolean.

**Human approval:** Abhishek Chugh — 2026-12-21.

## Upstream audit

| Check | Result | Notes |
| --- | --- | --- |
| Existing PRD and SDD | Change required | [Module PRD](../../../prds/domains/module-descriptions.md) R-MOD-34–41; [workspace](../../../engineering/features/module-descriptions/workspace.md) S-MOD-33–39, S-MOD-42; [export](../../../engineering/features/module-descriptions/export.md) S-MOD-40–41. R-MOD-36's one persisted statement needs revision without relaxing the one-status rule. R-MOD-40/41 govern TeX, which is not the RDF download. |
| ADR alignment | No conflict found | [FloDown boundary](../../../engineering/decisions/flodown-persist-and-boundary.md): retain opaque symbol URIs and existing module document URIs; do not rewrite statements or declaration metadata. Blank-node identities are not symbol URIs. |
| Compliance | No linked compliance PRD | stex-react ships a `LICENSE`; confirm the terms and required notices for the six SVG assets before copying them. Do not copy the MUI component or introduce a library dependency just to reuse the icons. |
| Blast radius | Review, persistence, lifecycle, export | `SymbolStatusWidgets`, shared status mutation and query, `moduleTeachingPromise.ts`, `moduleDescription.server.ts`, `Triple`, `moduleHeoRdf.ts`. Check delete/reset/mark-duplicate, local-to-MathHub URI retarget interactions, and readers for Review, TeX preview, and bulk TeX. Keep existing role gates and eligible concepts, including ones reached through MathHub definitions. |
| Blocking decisions | Resolved before Lock it | MathHub's field names, value IRIs, and observed pair cardinality are verified. No MathHub write/import is needed. |

### Verified MathHub graph and icon sources

Read-only SPARQL against `https://mathhub.info/api/backend/query` confirmed that both
`ulo:objective` and `ulo:precondition` point to blank nodes. The outgoing predicates observed
on those nodes were `ulo:po-symbol` and `ulo:cognitive-dimension`, both with IRI objects.
A grouped check found no complete objective/precondition node with more than one distinct
symbol or dimension. Use **one node per pair**, not one node with a list of dimensions.
All six dimension IRIs were observed on objectives. The namespace is `http://mathhub.info/ulo#`:

- Remember → `ulo:cd-remember`
- Understand → `ulo:cd-understand`
- Apply → `ulo:cd-apply`
- Analyse → `ulo:cd-analyze` (MathHub uses `analyze`; the asset is `Analyse.svg`)
- Evaluate → `ulo:cd-evaluate`
- Create → `ulo:cd-create`

In the sibling `sTeX-React` repo, `spec/src/lib/flams.ts` queries the same learning-object
relations. The six assets are in `packages/alea-frontend/public/bloom-dimensions/`;
`packages/stex-react-renderer/src/lib/SelfAssessmentDialog.tsx` (`DimIcon`) and its `lang/en.ts`
show their display and hover-text conventions. Use the SVGs with GloX's Mantine controls.

## Decisions and open questions

| Question | Status | Resolution or recommendation |
| --- | --- | --- |
| **Q1 — Scope of blank nodes** | Resolved — Abhishek Chugh, 2026-12-21 | Store the full pair graph in `Triple`, including both ULO edges. Export those edges with true RDF blank nodes. |
| **Q2 — What does `teachingPromise` contain?** | Resolved — Abhishek Chugh, 2026-12-21 | Continue deriving this only on export, from **Main + Anticipated**, excluding Prerequisites. Point it to the same pair nodes, not a boolean or duplicate nodes. Main + Apply and Understand yields two nodes; both `hasMainConcept` and `teachingPromise` point to both. |
| **Q3 — Legacy data** | Resolved — Abhishek Chugh, 2026-12-21 | Abhishek will clear all rows from `Triple` in every database before rollout. No backfill, legacy reader, or app-managed deletion of legacy rows. This assumes empty `Triple` tables at cutover; it does not rule out schema changes if needed. |
| **Q4 — Last selected dimension and status changes** | Resolved — Abhishek Chugh, 2026-12-21 | Default newly classified concepts to Remember (`ulo:cd-remember`). Retain dimensions when switching category. Keep at least one dimension selected while classified: prevent deselecting the last one. Use the existing Unclassified/Remove action to clear the classification and its dimensions; reclassifying starts at Remember. |

## Options and recommended approach

**Chosen approach:** Persist and export the pair graph. Keep one classification predicate per
module and symbol in v1, with one pair node for each selected dimension. Update all affected read
paths. Cleanup removes both the pair-node triples and the module edges without touching unrelated
data. Multiple dimensions do not duplicate a symbol in the Review group or the TeX section.
Export-only blank nodes were considered and not chosen.

## v1 scope

- In Review, group six independently selectable icon buttons with hover text, keyboard access,
  accessible names and pressed states in the existing classification dropdown. The closed
  widget shows the status emoji to the left of the name and only the selected Bloom icons
  to the right. Unclassified symbols have no Bloom icons on the trigger and cannot edit
  dimensions until classified. Layout refined at requester direction during Verify.
- Persist status and dimension edits together for a module and symbol; validate the six allowed
  dimensions on the server. Duplicate modules remain read-only for classification. Confirm
  that classification replacement, clearing, and module lifecycle operations leave no stale pairs.
- Export the four HEO relations with the MathHub ULO pair shape; retain the current HEO namespace,
  predicate spellings, and module/symbol identities. Verify the parsed graph, not its temporary
  blank-node label strings. Include empty-table, multi-select, prerequisite-only, and clear/reset cases.
- Keep current Extract mode, Review grouping rules, MathHub definition viewing, and module and
  definition TeX behavior; TeX still lists each classified symbol once, without Bloom dimensions.

## Non-goals and v2

- No change to FloDown statements, definition ownership, edit/version history, or MathHub content.
- No new HEO relations or separate teaching-promise editor.
- **v2:** permit different categories for different `(concept, Bloom dimension)` pairs within
  the same module. V1 deliberately treats all dimensions of a concept as belonging to one category.

## PRD change decision

- [x] **PRD delta required** for dimension selection/defaults, classification behavior,
  and the observable HEO export change. Put exact ULO IRIs, storage, and migration in the SDD.

## Human decisions (required before Propose)

- [x] Restatement, upstream audit, and v1 scope accepted.
- [x] Q1–Q3 resolved.
- [x] Q4 interaction confirmed.
- [x] Non-goals, v2 boundary, and PRD delta confirmed.
- [x] No unresolved tradeoffs.

**Lock it — sign-off:** Abhishek Chugh — 2026-12-21. Propose may begin. Interim reviews
delegated through Verify; Archive remains subject to human review.
