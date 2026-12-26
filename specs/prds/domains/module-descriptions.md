---
id: module-descriptions
featured: true
upstream:
  - glox
compliance: []
code:
  - specs/engineering/features/module-descriptions/workspace.md
  - specs/engineering/features/module-descriptions/export.md
---

# PRD: Module descriptions

GloX turns FAU course module descriptions into MathHub-ready sTeX. Extractors, Curators, and Admins
search the FAU modules catalog, open a module workspace, annotate the seeded title, inhalt, and
lernziele text with semantics, introduce new symbols with their definitions when needed, annotate
those definitions in turn (which may introduce further symbols and definitions), and export a module
TeX file plus definition TeX files. Shared FloDown and symbol rules apply via sibling PRDs. GloXers
may mark a module description as a **duplicate** of another already-created description so catalog
clones share annotated Inhalt and Lernziele.

## Business rules

### Product outcomes

**R-MOD-01 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin searches the module
catalog, the system MUST return matching modules from the configured FAU modules catalog.

**R-MOD-31 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin searches the module
catalog, the system MUST match each hierarchy module’s `elementnr` (element ID) in addition to module
identifier and title, and MUST present that element ID on each catalog search hit when present.

**R-MOD-16 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin searches the module
catalog, the system MUST present each matching module’s faculty and subject area from the configured
FAU hierarchy catalog beneath that module’s title when those values are present.

**R-MOD-17 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin searches the module
catalog, the system MUST order matching modules by faculty first, then by subject area.

**R-MOD-18 (Ubiquitous):** WHEN a matching module has no faculty or subject area in the hierarchy
catalog, the system MUST NOT invent a faculty or subject area label for that search result.

**R-MOD-43 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin searches the module
catalog, the system MUST offer a multi-select filter over the hierarchy catalog's study programs
(subject areas), grouped by faculty, and MUST narrow the search to the selected study programs. WHEN
study programs are selected and no search term is entered, the system MUST present the modules of
those study programs rather than no results.

**Rationale:** Users reach a module by the study program they teach in, not only by its identifier or
title; the same study program is already shown beneath each hit's title.

**R-MOD-44 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin views the Modules
list of module descriptions that have been created, the system MUST offer the same multi-select study
program filter, and MUST present only the module descriptions whose module belongs to a selected study
program. WHEN no study program is selected, the system MUST present the list unchanged.

**Rationale:** The same study program organizes both halves of the page, so a user who narrowed the
catalog must be able to narrow the curated set to the same program without retyping module ids.

**R-MOD-02 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin requests the module
description list, the system MUST return module descriptions already in progress, with pagination and
optional filter by index status.

**R-MOD-25 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin requests the module
description list, the system MUST present each row’s faculty and subject area from the configured FAU
hierarchy catalog beneath that module’s title when those values are present.

**R-MOD-26 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin views the Modules
table on `/module-descriptions`, the system MUST allow revealing who created each listed module
description (display name and email).

**R-MOD-29 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin views the Modules
table on `/module-descriptions`, the system MUST present each in-progress module description’s
definition count (number of extracted definition FloDown blocks for that description).

**R-MOD-03 (Event-Driven):** WHEN an Extractor, Curator, or Admin creates a module description for a
catalog module, the system MUST seed title, inhalt, and lernziele statements from that module's
catalog entry and MUST reject creation when a description for the same module already exists.

**R-MOD-04 (Event-Driven):** WHEN an Extractor, Curator, or Admin works in a module description, the
system MUST allow adding semantics to the title, inhalt, and lernziele statements — including marking
definienda and inserting symrefs to local Symbols or MathHub concepts. This rule does **not** apply
WHILE the description is marked as a duplicate of another (R-MOD-21).

**R-MOD-05 (Event-Driven):** WHEN an Extractor, Curator, or Admin needs a new local Symbol while
annotating a module description statement or definition, the system MUST create that Symbol together
with a definition FloDown block associated with the ModuleDescription, using the module's export
identity for definitions. This rule does **not** apply WHILE the description is marked as a duplicate
of another (R-MOD-21).

**R-MOD-06 (Event-Driven):** WHEN an Extractor, Curator, or Admin works on an extracted definition in
a module description, the system MUST allow adding semantics to that definition — including marking
definienda and inserting symrefs — and WHEN that annotation requires a new local Symbol, the system
MUST apply R-MOD-05 (which may introduce further definitions that are themselves annotated). This
rule does **not** apply WHILE the description is marked as a duplicate of another (R-MOD-21).

**R-MOD-07 (Ubiquitous):** At module description creation, the system MUST capture export identity
(future repository, modules path, definitions path, language) using FAU module-description archive
defaults unless the user overrides them at creation. WHEN the catalog hierarchy lists a subject area
for the module, the default definitions path MUST include that subject area as a path segment under
`defs`; WHEN no subject area is listed, the default definitions path MUST be `defs`.

**R-MOD-08 (Event-Driven):** WHEN an Extractor, Curator, or Admin deletes a module description, the
system MUST remove the ModuleDescription, its definition FloDown blocks, and Symbols that become
orphaned by that deletion.

**R-MOD-09 (Event-Driven):** WHEN an Extractor, Curator, or Admin resets module semantics, the system
MUST re-seed title, inhalt, and lernziele from the current catalog entry and MUST delete all
definition FloDown blocks for that module description.

**R-MOD-10 (State-Driven):** WHILE a user holds Curator or Admin role, the system MUST allow updating
a module description's index status; WHILE a user holds Extractor role, the system MUST show index
status as read-only.

**R-MOD-11 (Event-Driven):** WHEN a Curator or Admin exports a module description, the system MUST
produce a module TeX file whose name is the module identifier plus language (for example
`12345.de.tex`), structured under Title, Inhalt, and Lernziele und Kompetenzen sections from the
annotated statements, followed by the Teaching promises, Other competencies, and
Prerequisites sections of R-MOD-40. WHEN the description is marked as a duplicate of another, the module TeX MUST
follow R-MOD-23 instead of using only that description’s own three annotated statements.

**R-MOD-12 (Event-Driven):** WHEN a Curator or Admin exports a module description, the system MUST
also produce a TeX file for each extracted definition associated with that ModuleDescription.

**R-MOD-19 (Event-Driven):** WHEN an Extractor, Curator, or Admin searches the module catalog, the
system MUST, for each result that has known exact or near catalog peers on title, Inhalt, and
Lernziele, inform the user of those peers without hiding the searched module identifier.

**Rationale:** Users look up a specific module identifier; collapsing clones would hide that hit.

**R-MOD-20 (Event-Driven):** WHEN an Extractor, Curator, or Admin marks a module description as a
duplicate of another, the system MUST require that the other description already exists, MUST NOT
allow the other description to itself be a duplicate, and MUST then remove extracted Inhalt,
Lernziele, definitions, and related glossary blocks on **this** description while retaining this
description’s catalog title. WHEN this description already exists, the system MUST warn before that
removal. WHEN this description does not yet exist, the system MUST NOT show that deletion warning.
The mark UI MUST NOT pre-select a catalog peer that has no description or that is itself a
duplicate. WHEN more than one exact or near catalog peer already has a non-duplicate description,
the mark UI MUST list those peers as potential duplicates, grouped by exact vs near.

**Rationale:** Destructive FloDown delete is the same incident class as reset (data loss of curated
statements and definitions). The original of a mark MUST already be a real description; an
unpersisted catalog clone is not a valid default.

**R-MOD-21 (State-Driven):** WHILE a module description is marked as a duplicate of another, the
system MUST NOT allow adding or changing semantics on that description, and MUST NOT allow adding
symbols or definitions on that description.

**Applies as exception to:** R-MOD-04, R-MOD-05, R-MOD-06.

**Rationale:** Duplicate descriptions are publication aliases, not a second semantic workspace.

**R-MOD-22 (Event-Driven):** WHEN an Extractor, Curator, or Admin unmarks a duplicate, the system
MUST restore an independent workspace by re-seeding title, Inhalt, and Lernziele from this module’s
catalog entry.

**R-MOD-23 (Event-Driven):** WHEN a Curator or Admin exports a module description that is marked as
a duplicate of another, the system MUST produce a module TeX file named from **this** module
identifier and language whose Title section is this description’s retained catalog title (plain
text) and whose Inhalt and Lernziele sections are the **canonical** description’s annotated
statements.

**Rationale:** Near-duplicate titles can differ; title semantics stay on the canonical description
only.

**R-MOD-24 (Event-Driven):** WHEN a Curator or Admin exports all module descriptions and no index
status is selected, the system MUST include the module TeX file for each duplicate description and
for each canonical description.

WHEN a Curator or Admin exports all module descriptions and one index status is selected, the
system MUST include the module TeX file for every description with that status, including
descriptions that are not on the current page of the module list. A duplicate’s module file is
included only when that duplicate’s status matches. A canonical description’s own module file is
included only when that canonical description’s status matches. WHEN an included duplicate’s
canonical description has a different status, the duplicate’s Inhalt and Lernziele MUST still follow
**R-MOD-23**.

WHEN no description matches the selected status, the system MUST NOT download an archive and MUST
tell the user there are no module descriptions to export.

The system MUST NOT omit a matching description because **Show only favorites** is on or because a
module-ID search is set. The system MUST NOT limit the archive to the current page of the module
list.

**Rationale:** Status is a publication-readiness gate. Curators need a zip of one status without
losing rows that sit on later pages, and without the list’s other filters silently shrinking the
archive.

**R-MOD-32 (State-Driven):** WHILE a Curator or Admin can export all module descriptions, the
bulk-export control MUST name the set that will be downloaded: “Download all” when no index status
is selected, “Download extracted” when Extracted is selected, “Download finalized” when Finalized
is selected, and “Download submitted” when Submitted to MathHub is selected.

**Rationale:** The same control both filters the list and chooses the archive. The label is the
warning that the click is not always the full catalog.

**R-MOD-26 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin marks or unmarks an
in-progress module description as a favorite from the module description list or from an in-progress
module workspace, the system MUST persist that choice as that user’s personal favorite of that
description.

**R-MOD-27 (Event-Driven):** WHEN an authenticated Extractor, Curator, or Admin turns on “Show only
favorites” on the module description list, the system MUST return only module descriptions that user
has favorited, still paginated, and MUST still apply any status or module-ID filters the user has
set. WHEN none of that user’s favorites match the active filters, the system MUST return an empty
list.

**R-MOD-28 (Ubiquitous):** The system MUST NOT present or change another user’s module-description
favorites.

**Rationale:** The in-progress list is shared; a personal working set must not leak across GloXers.

**R-MOD-33 (State-Driven):** WHILE an authenticated Extractor, Curator, or Admin works in a module
description workspace, the system MUST offer the **Extract** mode, in which definitions are listed
without any classification into teaching promise, other competency, or prerequisite concepts. The workspace MUST
open in Extract mode on a user's first visit, and afterwards in the mode the user last chose
(one browser-wide preference, not per module).

**R-MOD-34 (Ubiquitous):** The system MUST NOT offer **Review** mode, or accept a change of a
symbol's status, from unauthenticated users or from users who are neither Curator nor Admin, and
MUST NOT offer or accept either for a module description that is marked as a duplicate.

**Rationale:** Status drives what the publication-facing module TeX contains; premature changes by
Extractors would bypass curator review (same class as R-MOD-14/15).

**R-MOD-35 (State-Driven):** WHILE a Curator or Admin is in Review mode on a module description
that is not marked as a duplicate, the system MUST show, below each of Title, Inhalt, and Lernziele
und Kompetenzen and below each definition, one widget per symbol that the text uses or the
definition declares, MUST show in each widget the symbol's current classification for this module
(none, teaching promise, other competency, or prerequisite), and MUST let the reviewer change that
classification. All widgets for the same symbol MUST show the same assignments.
WHILE the concept has one category, the widget MUST show that category's icon before the concept
name and the selected Bloom icons after it, and its classification dropdown MUST show the category
picker and the six Bloom buttons in a separate row with hover labels and accessible names. The
dropdown MUST also offer an explicit **Assign by dimension** action.
WHEN the reviewer chooses **Assign by dimension**, the dropdown MUST show one row per Bloom
dimension, each offering None, Teaching promise, Other competency, and Prerequisite, and MUST
identify the current category of each dimension.
WHILE the concept's dimensions span categories, the widget MUST show 🔀 (accessible name
**Mixed**) instead of one category icon, and MUST summarize each category's dimensions on hover
alongside the symbol URI. The dropdown MUST open in the per-dimension view and MUST NOT offer
category-wide edits.

**R-MOD-36 (Event-Driven):** WHEN a Curator or Admin sets a symbol's status to teaching promise,
other competency, or prerequisite for the first time, the system MUST select Remember.
WHILE classified, each `(module, symbol, Bloom dimension)` MUST have at most one category and
each symbol MUST have at least one selected Bloom dimension. WHEN the reviewer changes the
category of a uniformly classified concept, the system MUST retain the selected dimensions.
WHEN the reviewer assigns a category to one dimension, the system MUST leave the other
dimensions' assignments unchanged. WHEN the reviewer sets one dimension to none, the system MUST
clear only that dimension; clearing the final dimension MUST leave the concept unclassified.
Only symbols are classified; a definition itself is never classified.

**R-MOD-37 (State-Driven):** WHILE in Review mode, the system MUST present the right panel in
four groups that are always listed — definitions with no classified symbol, together with the symbols
that the module's Title, Inhalt, Lernziele, and definitions use but that have no status and that no
definition of the module declares (**Unclassified**), **Teaching
promises**, **Other competencies**, **Prerequisites** — and MUST list under the status
groups the concepts that this module's definitions declare (as the editable definition cards) and
the classified concepts that no definition of this module declares (as read-only entries that
state they are referenced, not owned by this module, with a **Remove** control that sets the
status to none). The system MUST NOT allow editing a referenced concept.
The system MUST keep every concept's definition collapsed until the reviewer expands that concept,
because a module can anticipate thousands of concepts, and MUST let the reviewer collapse and expand
each of the four groups; a collapsed concept or group MUST show how many concepts it holds. The
system MUST let the reviewer filter the panel by concept name.
WHEN a concept's dimensions span categories, the system MUST list it in each applicable status
group, showing in each group only the dimensions assigned to that group, and MUST show its full
definition in only one group (the first of Teaching promise, Other competency, Prerequisite for which it is
assigned); entries in the other groups MUST offer the same classification editor without repeating
the definition.
WHEN a referenced concept exists on MathHub, the system MUST show its definition once the reviewer
expands that concept, let the reviewer
move between its definitions when it has several, and offer a status widget for each concept the
definition defines or uses; choosing a status adds that concept to the module. Setting the status of a symbol that the
module itself uses to none MUST leave it listed as unclassified rather than removing it.

**R-MOD-38 (Ubiquitous):** Changing a symbol's status MUST NOT change any definition's text,
statement, version history, or status, and MUST NOT change the behaviour of any existing
definition control in Extract mode.

**R-MOD-39 (Event-Driven):** WHEN a module description is deleted, its semantics are reset, or it
is marked as a duplicate, the system MUST NOT retain any symbol status or Bloom selection for
that module.

**R-MOD-40 (Event-Driven):** WHEN a Curator or Admin exports or previews a module description, the
module TeX MUST contain, below the existing Title, Inhalt, and Lernziele und Kompetenzen sections,
the sections **Teaching promises**, **Other competencies**, and **Prerequisites** (always
present, in that order), each listing the module's symbols of that status as symbol links; a symbol
whose dimensions span categories MUST appear once in each section for which it has an assignment,
and symbols with no status MUST NOT appear. Definition TeX files and their names MUST remain as
before (**R-MOD-12** unchanged). **R-MOD-11** is amended accordingly.

**R-MOD-41 (Event-Driven):** WHEN a Curator or Admin exports or previews a module description that
is marked as a duplicate, the three added sections MUST be those of the **canonical** description;
the Title and file name remain the duplicate's own (**R-MOD-23** otherwise unchanged).

**R-MOD-42 (Event-Driven):** WHEN a Curator or Admin downloads HEO RDF, the system MUST
represent each classified concept–dimension pair as a MathHub-compatible blank node, and MUST
link `heo:taughtIn` from the module to every teaching-promise and other-competency pair
and to no prerequisite pair. The export
MUST NOT emit a boolean teaching promise.

### Binding operator / compliance promises

**R-MOD-13 (Ubiquitous):** The system MUST NOT allow unauthenticated users or users without
Extractor, Curator, or Admin role to access module description operations.

**Rationale:** Module descriptions are curated domain model content — unauthorized access or mutation
corrupts the FAU module archive workflow.

**R-MOD-14 (Ubiquitous):** The system MUST NOT allow Extractor-role users to change a module
description's index status.

**Rationale:** Index status is a publication-readiness gate — premature changes by extractors would
mark modules ready before curator review.

**R-MOD-15 (Ubiquitous):** The system MUST NOT allow Extractor-role users to export module description
TeX.

**Rationale:** Export is a publication-facing artifact — premature TeX from unreviewed module
semantics can pollute the MathHub archive path.

## Out of scope

- Live Campo/StudOn API integration — catalog is file-based today; see `prisma/modules-tar-update.md`
- FloDown block version lifecycle, status moves, and cascade symref rules — see `flodown-blocks.md`
- Symbol registry, MathHub duplicate, and URI retarget — see `symbols-semantics.md`
- Document PDF extraction workflow — see `documents-extraction.md`
- Document curation queue and server-side LaTeX versioning — see `curation-export.md`
- Automated MathHub submission or index-status-driven export jobs — status is tracked metadata only
- Post-create edit of module-level export identity — identity is fixed at creation today
- Reordering the Modules list by faculty or subject area
- German locale-specific sort of faculty or subject area as a product promise
- Catalog duplicate detection algorithm details and file layout — SDD
- Exam-number identity for catalog duplicates
- Favoriting catalog modules that have no in-progress ModuleDescription
- Shared or Admin-visible favorite lists
- Pinning favorites to the top of the unfiltered Modules list
- Favorites-only or module-ID limits on bulk TeX export
- Multi-status bulk export
- Bulk export of only the current page
- Scheduled export by index status

## Traceability

| PRD rule | SDD rule(s) |
| --- | --- |
| R-MOD-01 | `workspace.md` S-MOD-01 |
| R-MOD-31 | `workspace.md` S-MOD-31 |
| R-MOD-16 | `workspace.md` S-MOD-16 |
| R-MOD-17 | `workspace.md` S-MOD-17 |
| R-MOD-18 | `workspace.md` S-MOD-18 |
| R-MOD-43 | `workspace.md` S-MOD-43 |
| R-MOD-44 | `workspace.md` S-MOD-44 |
| R-MOD-02 | `workspace.md` S-MOD-02 |
| R-MOD-25 | `workspace.md` S-MOD-25 |
| R-MOD-26 | `workspace.md` S-MOD-26 |
| R-MOD-29 | `workspace.md` S-MOD-30 |
| R-MOD-03 | `workspace.md` S-MOD-03 |
| R-MOD-04 | `workspace.md` S-MOD-04 |
| R-MOD-05 | `workspace.md` S-MOD-05 |
| R-MOD-06 | `workspace.md` S-MOD-06 |
| R-MOD-07 | `workspace.md` S-MOD-07 |
| R-MOD-08 | `workspace.md` S-MOD-08 |
| R-MOD-09 | `workspace.md` S-MOD-09 |
| R-MOD-10 | `workspace.md` S-MOD-10 |
| R-MOD-11 | `export.md` S-MOD-11, S-MOD-23 |
| R-MOD-12 | `export.md` S-MOD-12 |
| R-MOD-13 | `workspace.md` S-MOD-13 |
| R-MOD-14 | `workspace.md` S-MOD-10, S-MOD-14 |
| R-MOD-15 | `export.md` S-MOD-15 |
| R-MOD-19 | `workspace.md` S-MOD-19 |
| R-MOD-20 | `workspace.md` S-MOD-20 |
| R-MOD-21 | `workspace.md` S-MOD-21 |
| R-MOD-22 | `workspace.md` S-MOD-22 |
| R-MOD-23 | `export.md` S-MOD-23 |
| R-MOD-24 | `export.md` S-MOD-24 |
| R-MOD-32 | `export.md` S-MOD-32 |
| R-MOD-26 | `workspace.md` S-MOD-27 |
| R-MOD-27 | `workspace.md` S-MOD-26 |
| R-MOD-28 | `workspace.md` S-MOD-28 |
| R-MOD-33 | `workspace.md` S-MOD-39 |
| R-MOD-34 | `workspace.md` S-MOD-35, S-MOD-39 |
| R-MOD-35 | `workspace.md` S-MOD-37, S-MOD-39 |
| R-MOD-36 | `workspace.md` S-MOD-33, S-MOD-34, S-MOD-35, S-MOD-37 |
| R-MOD-37 | `workspace.md` S-MOD-37, S-MOD-39, S-MOD-42 |
| R-MOD-38 | `workspace.md` S-MOD-35, S-MOD-39 |
| R-MOD-39 | `workspace.md` S-MOD-36 |
| R-MOD-40 | `export.md` S-MOD-40 |
| R-MOD-41 | `export.md` S-MOD-41 |
| R-MOD-42 | `export.md` S-MOD-43 |

## Related docs

- [`workspace.md`](../../engineering/features/module-descriptions/workspace.md)
- [`export.md`](../../engineering/features/module-descriptions/export.md)
- [`flodown-blocks.md`](./flodown-blocks.md)
- [`symbols-semantics.md`](./symbols-semantics.md)
- [`curation-export.md`](./curation-export.md)
- [`glox-features.md`](../../product/glox-features.md)
