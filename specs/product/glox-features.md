# GloX — shipped features

> **Layer:** Product inventory — orientation only. **Last verified:** 2026-09-24.
>
> Parent brief: [`glox.md`](./glox.md)

---

## Authentication & profiles

- **Email signup with verification** — New users register with email/password; must verify before login.
  - **What it does:** Sends verification link; blocks unverified login.
- **Password reset** — Time-limited email link to set a new password.
  - **What it does:** Invalidates existing sessions on password change.
- **Profile editing** — Users update first/last name.
- **Admin user management** — Admins list users and assign EXTRACTOR, CURATOR, or ADMIN roles.
  - **Variations:** Admin cannot change own role.

## Document upload & extraction

- **PDF upload** — Authenticated users upload PDFs with export identity metadata.
  - **What it does:** Deduplicates by file hash per user; extracts page text and JPEG previews.
- **Text selection → FloDown block** — Select text on a page to create a definition or paragraph block.
- **LLM definition suggestions** — Document-wide span suggestions via OpenAI (cached per document).
- **LLM definienda suggestions** — Per-block definiendum candidates.

## Semantic editing

- **Definiendum marking** — Declare the concept being defined inline in a statement.
- **Symref insertion** — Link terms to local Symbols or MathHub URIs from text selection.
- **Symbolic catalog search** — Stemmed search over static catalog (EN/DE/FR).
- **Automatic reference suggestions** — Sniffy-like suggestions while editing definitions.
- **FloDown preview** — Browser WASM rendering of FTML statements.
- **Wikipedia lookup for new symbols** — In the create-new-symbol dialog, search Wikipedia (EN/DE/FR), open articles in an iframe, and copy text into the definition body. Authenticated only; no auto-fill.

## Module descriptions

- **FAU module catalog search** — Search hierarchy from `MODULES_DIR`; show faculty and subject area under each catalog hit (when present) and order by faculty then subject area; same org subtitle on the in-progress Modules list. Hits with catalog clones show exact/near peer counts and identifiers; extracted vs duplicate icons on module ids. A **Filter by study program** multi-select (study programs grouped by faculty) narrows the search, and selecting programs alone browses those programs' modules.
- **Module description workspace** — Seed title/inhalt/lernziele statements; extract definitions.
- **Mark module description as duplicate** — Extractor+ mark a description as a duplicate of another already-created description (warns before deleting this module’s Inhalt, Lernziele, and definitions). Unmark re-seeds from this module’s catalog. Duplicate workspaces hide statement and definition panels. Curator/Admin TeX export uses the duplicate’s catalog title plus the original’s Inhalt and Lernziele.
- **Module description favorites** — Extractor+ star or unstar in-progress descriptions from the Modules table, or **Add as favourites** / **Remove from favourites** on the workspace after create; **Show only favorites** filters to the caller’s personal set (stacks with status and module-ID filters). The Modules table also offers the study-program filter, so both halves of the page narrow to the same programs.
- **Download all module TeX** — Curator/Admin download a zip of module descriptions. The Modules status filter chooses the zip (every match, not the current page). The button reads Download all, Download extracted, Download finalized, or Download submitted. Favorites and the module-ID search do not limit the zip.
- **Module definition blocks** — Create FloDown blocks in module context (German default).
- **Module review mode** — Curator/Admin toggle the module workspace between Extract (default) and Review. In Review, every symbol under Title, Inhalt, Lernziele and each definition has a small button (name plus ⭐ teaching promise / 🎯 other competency / 🪜 prerequisite / ◯ none) to set its status for the module, with hover URI and Copy URI; the right panel groups concepts by status, with referenced (not owned) concepts removable; a referenced MathHub concept shows its definition (previous/next across definitions) with status buttons for the concepts it defines and uses. Statuses are stored as triples; module TeX gains Teaching promises, Other competencies, and Prerequisites sections (duplicates follow the canonical).
- **Bloom dimensions and per-dimension categories** — Classifying a concept selects Remember by default. Reviewers can select multiple dimensions in the classification dropdown; selected icons appear after the concept name. **Assign by dimension** sets a separate category for each dimension, and a split concept shows 🔀 with its breakdown on hover; the right panel lists it under each applicable group without repeating its definition. The HEO Turtle download uses MathHub-compatible concept–dimension pairs, with every predicate running from the module to its pair node; `heo:taughtIn` links the module to its teaching-promise and other-competency pairs.

## Curation & export

- **Curation queue** — Curators review blocks by FloDown block status.
  - **Variations:** CURATOR and ADMIN only (route-gated).
- **Status lifecycle** — EXTRACTED → FINALIZED_IN_FILE → SUBMITTED_TO_MATHHUB (or DISCARDED).
- **LaTeX draft/final** — Save and version LaTeX output per document.
- **sTeX export** — Generate sTeX from combined FloDown statements with provenance injection.
- **Document location move** — Relocate export identity; updates blocks and listed local symbol URIs.

## Symbols & deduplication

- **Symbol registry** — Local declarations on FloDown blocks, keyed by opaque FloDown symbol URI.
- **MathHub duplicate** — Curator/Admin treats a local declaration as the same concept as a MathHub symbol: retargets the local URI across current FloDown statements (including discarded) and module Title/Inhalt/Lernziele; drops the local declaration; keeps definition text. The dialog lists the blast radius (Discarded chip; module field labels).
- **URI retarget (MathHub → local)** — Optionally rewrite other FloDown blocks that still use a MathHub URI after a node is pointed at a local symbol.
- **Duplicate confirmation** — Curators confirm declarations are not duplicates (`hasConfirmed`). Deduplication lists those under **Confirmed not a duplicate**, 20 grouped names per page.

## Mark references

- **Page-level symbol mentions** — Lightweight verbalizations for LaTeX index export.

## Role summary

| Capability | EXTRACTOR | CURATOR | ADMIN |
| --- | --- | --- | --- |
| Upload & extract PDFs | ✓ | ✓ | ✓ |
| Module descriptions | ✓ | ✓ | ✓ |
| Curation queue | | ✓ | ✓ |
| Symbol delete (unassociated) | | ✓ | ✓ |
| View all users' documents | | | ✓ |
| User role management | | | ✓ |
