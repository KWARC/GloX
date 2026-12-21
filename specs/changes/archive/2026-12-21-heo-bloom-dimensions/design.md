# Design: Persist and export HEO concept–dimension pairs

Source: [Clarify](./clarify.md) and [PRD delta](./proposal.md).

## SDD delta

- **Amend S-MOD-33–38 (R-MOD-34–39):** `Triple` keeps the generic schema. A module's
  classification edge points to an opaque, internal blank-node ID exclusive to that pair.
  Exactly two child edges connect the node via `http://mathhub.info/ulo#po-symbol` and
  `http://mathhub.info/ulo#cognitive-dimension` to the symbol and dimension IRIs. Dimension
  IDs are the six verified ULO `cd-*` terms; UI Analyse maps to `cd-analyze`. Keep the role
  and symbol guards. Validate edits, then read/replace a concept's pair set atomically,
  serializing with module cleanup and duplicate marking. Clear the module edge and owned
  child edges together. Do not delete unrelated triples or change FloDown/versions.
  The page and canonical/bulk-TeX paths read complete pairs and collapse them to one
  concept entry per status with a set of dimensions; existing grouping and TeX stay intact.
- **Amend S-MOD-39 and S-MOD-42 (R-MOD-35/36):** The shared status widget displays the status
  emoji before the concept name and the selected ALeA icons after it. Its dropdown contains
  a separate row of six icon buttons with tooltips and pressed state; toggling a dimension
  keeps the dropdown open. Disable dimension edits when unclassified. Use the same query state
  in all widget locations, including
  MathHub definitions. Status and dimension edits refresh that state. Switching categories
  retains dimensions; clearing then classifying starts again at Remember.
- **S-MOD-43 (R-MOD-42):** The authorized RDF download includes both ULO child edges and
  uses Turtle blank nodes, not IRIs, for pair identifiers. Emit `heo:teachingPromise` only in
  the download, pointing to the existing Main and Anticipated nodes, never a boolean or
  Prerequisite node. Retain the current HEO namespace and spellings.

## Cutover and boundaries

The operator clears `Triple` before deployment; no runtime deletion or migration of legacy
data. Existing schema/indexes suffice. No new MathHub requests or FloDown mutations.
Reuse standalone SVGs with upstream provenance and license, not the stex-react UI component.

## Test mapping

- Graph and mutation tests: exact edges and dimensions; default, add/remove, preserve on
  category switch, reject unknown/last dimension, clear/reclassify, unrelated rows retained.
- Server contracts: role/duplicate gates, transaction and lifecycle wiring, page/canonical/bulk
  projection, no changes to FloDown, and export role gate.
- RDF graph: blank-node objects and both ULO children, shared derived nodes, no boolean,
  no prerequisite in teaching promise, and unchanged symbol IRI escaping.
- UI: shared, accessible group and source assets; live authenticated browser/DB verification
  tracked separately if no isolated environment is available.

Upstream review delegated by Abhishek Chugh on 2026-12-21.
