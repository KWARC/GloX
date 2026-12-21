# Per-dimension teaching categories — Proposal

## Intent and scope
Let reviewers assign different teaching categories to different Bloom dimensions of one
concept without making the common uniform case more complicated. See [clarify.md](clarify.md).
No changes to roles, schema, MathHub vocabulary, or definition editing.

## PRD delta
Amend the [module descriptions PRD](../prds/domains/module-descriptions.md):

- **R-MOD-35:** WHILE a concept has one category, the shared widget MUST offer the current
  category picker and dimension toggles, with an explicit **Assign by dimension** action.
  WHEN opened, the per-dimension editor MUST offer None, Main, Anticipated and Prerequisite
  for each Bloom dimension. WHILE assignments span categories, the general widget MUST show
  🔀 (accessible label: **Mixed**), summarize assignments on hover alongside the symbol URI,
  and offer only per-dimension edits.
- **R-MOD-36:** Each `(module, symbol, Bloom dimension)` MUST have at most one category.
  A per-dimension edit MUST leave the other assignments unchanged, and None MUST clear only
  the target dimension. The simple picker MUST continue to select Remember on first
  classification and retain selected dimensions on category changes.
- **R-MOD-37:** A mixed concept MUST appear in each applicable Review group with the
  dimensions assigned there. Secondary entries MUST offer the same editor without repeating
  the full definition.
- **R-MOD-40:** A symbol MUST appear once in each TeX section for which it has any assignment.
  RDF MUST continue to express each pair independently using the existing graph vocabulary.
