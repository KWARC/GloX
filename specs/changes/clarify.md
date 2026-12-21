# Per-dimension teaching categories — Clarify

## Request and decision
Implement option 1 from the discussion: retain the simple dropdown and reveal an explicit
per-dimension editor when the reviewer needs to split categories. A concept can have different
categories for Remember and Create, but each dimension can belong to at most one category.
The user selected option 1 and requested implementation.

## Upstream audit and scope
- R-MOD-35–37 need a change: the current concept-wide status no longer describes every concept.
- R-MOD-40 already supports one list of symbol links per category; clarify deduplication within
  each section. Keep canonical export for duplicates (R-MOD-41).
- The existing pair graph can express the new rule. No migration, backfill, or vocabulary change.
- Keep Remember as the default in the simple picker. Preserve Copy URI, ownership behavior,
  permissions, and Extract mode.

## Options and tradeoffs
The selected progressive editor keeps the common interaction unchanged. Grouping by category or
always showing six category pickers would increase the default dropdown's visual load. A mixed
concept appears in each applicable Review group, with compact entries in the secondary groups.
No open product decision blocks implementation; fold after review.
