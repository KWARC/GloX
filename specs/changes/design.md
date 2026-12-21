# Per-dimension teaching categories — Design

## SDD delta
Amend the [workspace SDD](../engineering/features/module-descriptions/workspace.md) and
[export SDD](../engineering/features/module-descriptions/export.md):

- **S-MOD-35 / R-MOD-36:** Add the `{ dimension, dimensionStatus }` edit to
  `setModuleSymbolStatus`. Under the existing module lock, read all assignments for the
  symbol, validate the edit and replace the graph atomically. Reject stale simple edits when
  the graph has mixed categories. Explicit None can clear the final pair; simple toggles
  continue to require at least one selection. Existing guards and lifecycle cleanup are unchanged.
- **S-MOD-37–38 / R-MOD-37, R-MOD-40:** The page projection is still one record per
  `(module, predicate, symbol)`; read all such records. Keep each full block in one group, choosing
  the first classified definiendum and Main → Anticipated → Prerequisite for that symbol.
  Add compact entries for mixed symbols in groups that do not already show their full definition.
  For external symbols only the primary group loads definition data. TeX deduplicates per category.
- **S-MOD-39 / R-MOD-35:** Keep simple controls for uniform classifications; the explicit editor
  provides six named rows with four choices each. Mixed symbols open directly in the detailed
  editor. Review-group triggers show that group's dimensions; all editors share the full
  projected classification. Use ⭐ for Main and 🎯 for Anticipated in widgets and Review headings.
  Preserve URI tooltip and copy.
- **Export / R-MOD-40:** RDF stays one blank node per pair with `ulo:po-symbol` and
  `ulo:cognitive-dimension`; `teachingPromise` includes only Main and Anticipated nodes.

## Boundaries and verification
No production data operation, schema migration, or ADR change. Store tests cover reassignment,
invalid or stale edits, and independent removal. Projection tests cover panel placement and TeX
membership; Turtle is parsed in tests, and jsdom tests cover both widget modes.
