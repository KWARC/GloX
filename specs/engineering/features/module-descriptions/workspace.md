---
id: module-description-workspace
featured: true
upstream:
  - module-descriptions
compliance: []
code:
  - src/serverFns/moduleDescription.server.ts
  - src/server/modules/moduleCatalog.ts
  - src/server/modules/moduleDuplicateIndex.ts
  - src/server/modules/moduleDuplicateHints.ts
  - src/server/modules/moduleDuplicateGuards.ts
  - src/server/modules/moduleDescriptionFavorite.test.ts
  - src/lib/moduleDuplicateHintDisplay.ts
  - src/lib/moduleDefsFilePath.ts
  - src/routes/module-descriptions/index.tsx
  - src/routes/module-description/$moduleId.tsx
  - src/components/module-descriptions/ModuleStatementsSection.tsx
  - src/components/module-descriptions/ModuleDefinitionsSection.tsx
  - src/components/module-descriptions/ModuleDuplicateHint.tsx
  - src/hooks/module-descriptions/useModuleStatementSemantics.ts
  - src/hooks/module-descriptions/useModuleDefinitionSemantics.ts
  - scripts/find-module-description-duplicates.mjs
  - scripts/moduleDescriptionDuplicates.mjs
---

# SDD: Module description workspace

## Domain context

Owns catalog search (including hierarchy faculty / subject area on search hits), catalog duplicate
hints, module description create/list, personal favorites on the in-progress Modules list,
mark/unmark duplicate, seeded statement editing with semantics, definition FloDown blocks (including
recursive symbol+definition creation), reset, delete, and index status role gating.

Out of scope (sibling specs):

- Module and definition TeX export — [`export.md`](./export.md)
- FloDown version lifecycle and cascade delete — `flodown-blocks/lifecycle.md`
- Symbol registry / URI retarget — `symbols-semantics` PRD
- Document PDF extraction — `documents-extraction`
- Reordering the Modules list by faculty or subject area; German locale-aware sort (both lists filter by study program per S-MOD-43 / S-MOD-44)

## Architecture boundaries

| Layer | Responsibility |
| --- | --- |
| `src/routes/module-descriptions/index.tsx` | Lists in-progress ModuleDescription rows and searches the FAU modules catalog; catalog search matches module ID, hierarchy `elementnr`, and title; catalog search table shows muted element ID under the module ID and muted hierarchy faculty / subject area under the title when present; catalog search also offers a **Filter by study program** multi-select (grouped by faculty, see S-MOD-43); the Modules table also shows each row’s definition count in muted text beneath the title and offers the same study-program filter (S-MOD-44); catalog search annotates duplicate peers and extracted/duplicate icons; Modules table exposes per-row favorite toggle and **Show only favorites** (starts off); redirects unless the caller is Extractor, Curator, or Admin. |
| `src/routes/module-description/$moduleId.tsx` | Hosts the module workspace: create, statements, definitions, mark/unmark duplicate, index status UI, reset/delete, personal favorite toggle WHILE a description exists, and Curator/Admin export entry. Organization panel still uses per-module JSON `organizations`, not hierarchy search fields. WHILE marked duplicate, statement and definition panels are hidden. The favorite control is a labeled button (**Add as favourites** / **Remove from favourites**), not a star icon. On the catalog-only create form, **language** is the primary export-identity field; **future repo**, **module path**, and **defs path** sit in a collapsed **Export paths** accordion for all Extractor+ roles (read-only for Extractors; editable for Curator/Admin). |
| `src/serverFns/moduleDescription.server.ts` | Authenticates and mutates ModuleDescription rows, statement fields, definition creation, mark/unmark duplicate, personal favorite toggle, reset, delete, and index status. `searchModuleDescriptions` uses `requireExtractorPlus` and returns `searchModules` results including org fields and duplicate hints; it accepts an optional study-program selection per S-MOD-43. `listModuleSubjectAreas` returns the hierarchy study-program facet for the filter. `listModuleDescriptions` includes hierarchy org fields per row via `getModuleSearchEntry`, caller `isFavorite`, `definitionCount` (linked definition FloDown blocks), an optional favorites-only filter, and an optional study-program filter resolved to module ids per S-MOD-44. `getModuleDescriptionPage` includes caller `isFavorite` on the description payload when a row exists. |
| `src/server/modules/moduleCatalog.ts` | Loads the static FAU modules catalog from `hierarchy.json` / index; copies hierarchy `elementnr`, `faculty`, and `subjectArea` into search results; `searchModules` matches module ID, `elementnr`, and title per S-MOD-31 and narrows by selected study programs per S-MOD-43; orders matches per S-MOD-17; `listSubjectAreaFacets` groups hierarchy subject areas by faculty for the filter and `moduleIdsForSubjectAreas` resolves a selection to module ids for the Modules list; `getModuleSearchEntry` uses hierarchy org fields (not per-module JSON) with optional JSON title override; seeds title, inhalt, and lernziele from per-module catalog JSON. |
| `src/lib/moduleCatalogFilter.ts` | Shared study-program facet shapes and pure helpers (`buildSubjectAreaFacets`, `normalizeSubjectAreaSelection`, `toSubjectAreaComboboxData`) plus `MODULE_SEARCH_RESULT_LIMIT`. |
| `src/components/module-descriptions/StudyProgramFilter.tsx` | Controlled Mantine `MultiSelect` over the study-program facet, grouped by faculty (S-MOD-43). |
| `src/server/modules/moduleDuplicateIndex.ts` | Loads `MODULES_DIR/duplicates.json` once per process; missing file yields no hints. |
| `src/server/modules/moduleDuplicateHints.ts` | C2 suggestion among exact then near peers using existing `ModuleDescription` rows. |
| `src/server/modules/moduleDuplicateGuards.ts` | Extractor+ mark/unmark policy: T1 canonical exists, no alias-of-alias, FloDown delete on mark. |
| `src/lib/moduleDuplicateHintDisplay.ts` | Eligible mark targets and peer-line helpers for search and workspace. |
| `src/components/module-descriptions/ModuleDuplicateHint.tsx` | Catalog peer counts/ids, extracted vs duplicate icons, potential duplicates list. |
| `ModuleStatementsSection` / `useModuleStatementSemantics` | Edits the three statement fields and inserts definienda or symrefs on those statements. |
| `ModuleDefinitionsSection` / `useModuleDefinitionSemantics` | Lists and semantically edits definition FloDown blocks; creates further symbols and definitions via shared FloDown serverFns. |
| `prisma/schema.prisma` `ModuleDescription` | Stores seeded statements, export identity, index status, optional `duplicateOfModuleId`, and the relation to definition FloDown blocks. |
| `prisma/schema.prisma` `ModuleDescriptionFavorite` | Named per-user favorite rows (`userId`, `moduleDescriptionId`, unique pair). Not a shared flag on `ModuleDescription`. FKs cascade on ModuleDescription or User delete. |

## Data contracts

| Field / enum | Values / notes |
| --- | --- |
| Hierarchy module `faculty` / `subjectArea` | Optional strings on each `hierarchy.json` module entry. Search index maps missing or blank values to `null`. Unclassified paths may omit both. |
| `ModuleSearchResult` | `{ moduleId, elementnr: string \| null, title, faculty: string \| null, subjectArea: string \| null }` — hierarchy org source for catalog search and the Modules list on `/module-descriptions`. `elementnr` is null when absent from hierarchy. Search hits also attach duplicate hints and `duplicateOfModuleId` / extracted flags when a description exists. |
| Catalog duplicate index | `MODULES_DIR/duplicates.json` (default `modules/duplicates.json`). Envelope `version` `1`, `generatedAt`, `fields`, `nearThreshold`, `modules`. Keys are `moduleId`; omit ids with no peers. Each value has `exact` and `near` (empty arrays MAY be omitted). A peer MUST NOT appear in both lists (exact wins). Exact peer `{ moduleId, title }`; near peer plus `score` and `nearKind` (`normalized` \| `similar` \| `mixed`). No self-entries; A↔B symmetry; arrays sorted by numeric `moduleId`. MUST NOT store extracted or marked-duplicate state. Missing file: search still works with no duplicate hints. |
| `ModuleDescription.duplicateOfModuleId` | Nullable FK to another row’s `moduleId`. Canonical rows are null. Duplicate rows MUST NOT be mark targets. WHILE set: `titleStatement` is catalog title only; Inhalt/Lernziele MUST NOT hold curated semantics; no definition `FloDownBlock` rows. |
| Catalog `organizations` / `programs` | Per-module JSON only (workspace detail). Loader drops null or incomplete rows. Unclassified modules may store `organizations: [null]`; the workspace omits faculty/subject area instead of crashing. Not the catalog-search org source. |
| Study-program facet | `SubjectAreaFacet` = `{ faculty: string \| null, subjectAreas: string[] }`, built from the in-memory search index (hierarchy `subjectArea` grouped under hierarchy `faculty`). A **study program** here is the hierarchy `subjectArea`, not the per-module JSON `programs` `rootUnitId` list. Faculties sort first, then subject areas; a faculty-less program sorts last. Entries without a `subjectArea` are skipped, never labeled. Combobox data is one `{ group, items }` per faculty plus bare items for faculty-less programs; a subject area appearing under two faculties is listed once, under the first. |
| Statement fields | `titleStatement`, `inhaltStatement`, `lernzieleStatement` (FTML JSON) |
| Export identity | `futureRepo`, `modulesFilePath`, `defsFilePath`, `language` |
| Defaults | `courses/FAU/module-descriptions`, `modules`, `defs` (or `defs/{subject-area-slug}` from hierarchy `subjectArea` when present), `de` |
| `IndexStatus` | `EXTRACTED`, `FINALIZED`, `SUBMITTED_TO_MATHHUB` (default `EXTRACTED`) |
| Definition blocks | `FloDownBlock` with `moduleDescriptionId` set and `documentId` null; `filePath` = module `defsFilePath` |
| List item `isFavorite` | Boolean for the **current caller** only. |
| List item `definitionCount` | Non-negative integer: count of `FloDownBlock` rows linked to the `ModuleDescription` (`moduleDescriptionId` set, `documentId` null). Duplicate rows SHOULD be zero after mark cleanup. |
| Workspace `isFavorite` | Same caller-only boolean on `getModuleDescriptionPage` when a ModuleDescription row exists. |
| `listModuleDescriptions` filter | Existing `status` / `query` (`moduleId`); optional favorites-only flag, default off; optional study-program selection per S-MOD-44. A returned row MUST match every filter that is set. Pagination is over that combined set. |
| `ModuleDescriptionFavorite` | `{ id, userId, moduleDescriptionId, createdAt }`; `@@unique([userId, moduleDescriptionId])`; `onDelete: Cascade` on both FKs. |

Auth helpers in `moduleDescription.server.ts`:

| Helper | Allowed roles |
| --- | --- |
| `requireExtractorPlus` | Extractor, Curator, Admin |
| `requireCuratorOrAdmin` | Curator, Admin |

## Business rules

### Catalog & list

**S-MOD-01 (Event-Driven):** WHEN `searchModuleDescriptions` runs, the handler MUST call
`requireExtractorPlus` and MUST return matches from `searchModules` over the configured catalog
(including organization fields and sort from S-MOD-16 / S-MOD-17, and duplicate hints from S-MOD-19).

**Upstream:** R-MOD-01

**S-MOD-31 (Event-Driven):** WHEN `searchModules` runs with a non-empty query, the system MUST match
hierarchy `elementnr` in addition to `moduleId` and title: numeric-only queries MUST use prefix match
on `moduleId` or `elementnr`; other queries MUST use substring match on all three fields
(case-insensitive for title and `elementnr`). Each result MUST include `elementnr` (null when absent),
and WHEN the catalog search table on `/module-descriptions` renders a hit with `elementnr` set, the UI
MUST show it in muted text beneath the module ID (e.g. `Element 26002`).

**Upstream:** R-MOD-31

**S-MOD-16 (Event-Driven):** WHEN `searchModules` returns matches, each result MUST include `faculty`
and `subjectArea` taken from that module’s `hierarchy.json` entry (null when absent), and WHEN the
catalog search table on `/module-descriptions` renders a hit that has either value, the UI MUST show
those values in muted text beneath the module title (omit the missing part when only one is present;
omit the subtitle when both are null).

**Upstream:** R-MOD-16, R-MOD-18

**S-MOD-17 (Event-Driven):** WHEN `searchModules` returns a non-empty match list, the system MUST
order matches by `faculty` first, then `subjectArea`, then title (case-insensitive), then
`moduleId`. String compares MUST use default runtime comparison (bare `localeCompare` / equivalent)
without a German locale. Absent `faculty` or `subjectArea` MUST compare as the empty string so order
stays defined.

**Upstream:** R-MOD-17

**S-MOD-18 (Ubiquitous):** Catalog search and the Modules list MUST NOT invent faculty or subject area
labels (including “Unclassified”) when hierarchy values are absent, and MUST NOT substitute
per-module JSON `organizations` for missing hierarchy fields on those lists.

**Upstream:** R-MOD-18

**S-MOD-43 (Event-Driven):** Catalog search on `/module-descriptions` MUST offer a **Filter by study
program** multi-select over the hierarchy subject areas, grouped by faculty. `listModuleSubjectAreas`
MUST call `requireExtractorPlus` and MUST build the facet from the in-memory search index without
opening per-module JSON. Selecting one or more programs MUST narrow the catalog query to modules whose
hierarchy `subjectArea` is in the selection; WHEN a selection is set and the query is blank, the query
MUST browse that selection instead of returning no rows. WHEN neither a query nor a selection is set,
the query MUST return no rows. A module with no hierarchy `subjectArea` MUST NOT match any selection.
Blank and duplicate selections MUST be ignored, several selections MUST union, and
`MODULE_SEARCH_RESULT_LIMIT` MUST still cap the result; the UI MUST state the cap when the result count
reaches it. The facet MUST NOT invent labels for programs absent from the hierarchy (S-MOD-18).

**Upstream:** R-MOD-43

**S-MOD-44 (Event-Driven):** The Modules list on `/module-descriptions` MUST offer the same
**Filter by study program** multi-select as catalog search (S-MOD-43), narrowing the list to
ModuleDescription rows whose module's hierarchy `subjectArea` is in the selection. Because a study
program lives only in `hierarchy.json`, `listModuleDescriptions` MUST resolve the selection to a
module-id set via `moduleIdsForSubjectAreas` and MUST apply it as a `moduleId IN (…)` predicate
inside the same `where` used by both the page query and `count`, so `total` and pagination stay
consistent. WHEN no study program is selected, the handler MUST add no study-program predicate. WHEN
a selection matches no catalog module, the handler MUST return an empty `items` list and a `total` of
zero. The selection MUST combine with `indexStatus`, `moduleId`, and favorites-only filters. A
ModuleDescription whose module has no hierarchy `subjectArea` MUST NOT match a selection, and the
handler MUST NOT invent a label for it (S-MOD-18).

**Upstream:** R-MOD-44

**S-MOD-02 (Event-Driven):** WHEN `listModuleDescriptions` runs, the handler MUST call
`requireExtractorPlus` and MUST return paginated ModuleDescription rows with optional `indexStatus`,
`moduleId`, and favorites-only filters.

**Upstream:** R-MOD-02

**S-MOD-26 (Event-Driven):** WHEN `listModuleDescriptions` runs, the handler MUST call
`requireExtractorPlus`, MUST include `isFavorite` for the authenticated caller on each item, and
WHEN the caller requests favorites-only, MUST return only ModuleDescription rows that have a
favorites-table row for that caller. WHEN favorites-only is combined with `indexStatus` or `moduleId`
filters, the result MUST include only rows that satisfy every set filter. WHEN no rows match, the
handler MUST return an empty `items` list (and a `total` of zero). The Modules table **Show only
favorites** control MUST start off.

**Upstream:** R-MOD-02, R-MOD-27, R-MOD-28

**S-MOD-27 (Event-Driven):** WHEN the caller favorites or unfavorites a ModuleDescription from the
Modules table or from the module workspace, the dedicated toggle serverFn MUST call
`requireExtractorPlus` and MUST insert or delete a row in the named favorites table for **that
caller and that ModuleDescription only**. The Modules table MUST expose the toggle on each
in-progress row. WHILE a ModuleDescription exists on the workspace, the UI MUST expose a labeled
**Add as favourites** / **Remove from favourites** control (not a star icon).

**Upstream:** R-MOD-26, R-MOD-13

**S-MOD-28 (Ubiquitous):** List and toggle handlers MUST NOT return another user’s `isFavorite`, MUST
NOT insert or delete another user’s favorites-table rows, and MUST NOT store favorites as a shared
flag on `ModuleDescription` or as an implicit many-to-many join without a named model.

**Upstream:** R-MOD-28

**S-MOD-25 (Event-Driven):** WHEN `listModuleDescriptions` returns rows, each item MUST include
`faculty` and `subjectArea` from hierarchy via `getModuleSearchEntry` (null when absent), and WHEN
the Modules table on `/module-descriptions` renders a row that has either value, the UI MUST show
those values in muted text beneath the module title (omit the missing part when only one is present;
omit the subtitle when both are null).

**Upstream:** R-MOD-25, R-MOD-18

**S-MOD-26 (Event-Driven):** WHEN `listModuleDescriptions` returns rows, each item MUST include
`createdBy` with `firstName`, `lastName`, and `email`, and WHEN the Modules table on
`/module-descriptions` renders a row, the UI MUST expose that attribution via an info control (tooltip
with display name and email).

**Upstream:** R-MOD-26

**S-MOD-30 (Event-Driven):** WHEN `listModuleDescriptions` returns rows, each item MUST include
`definitionCount` equal to the number of definition FloDown blocks linked to that
`ModuleDescription`, and WHEN the Modules table on `/module-descriptions` renders a row, the UI MUST
show that count in muted text beneath the module title (e.g. `3 definitions`).

**Upstream:** R-MOD-29

**S-MOD-03 (Event-Driven):** WHEN `createModuleDescription` succeeds, the system MUST seed
`titleStatement`, `inhaltStatement`, and `lernzieleStatement` from `seedStatementsFromCatalog` and
MUST reject the request if a row already exists for that `moduleId`.

**Upstream:** R-MOD-03

**S-MOD-19 (Event-Driven):** WHEN `searchModuleDescriptions` returns catalog hits, the handler MUST
read the catalog duplicate index and MUST attach, for each hit, that hit’s `exact` and `near` peer
lists plus a **C2** suggestion: among `exact` peers prefer a `moduleId` that already has a
`ModuleDescription` (lowest numeric id if several), else the same rule on `near` peers, else the
lowest numeric peer id among `exact` then `near`. The search UI MUST keep the hit’s `moduleId`
visible and MUST show exact vs near peer counts and listed peer identifiers (extracted vs duplicate
icons; extracted identifiers clickable). U1 copy MUST sit alongside the existing faculty/subject-area
subtitle (**S-MOD-16**); it MUST NOT replace or hide that subtitle. The running app MUST NOT scan all
catalog module JSON files to compute peers. Offline generation MUST emit the index file shape.

**Upstream:** R-MOD-19

**S-MOD-07 (Ubiquitous):** `createModuleDescription` MUST persist `futureRepo`, `modulesFilePath`,
`defsFilePath`, and `language`, falling back to the FAU module-description defaults when the client
omits or blanks a field. WHEN the client omits or blanks `defsFilePath`, the handler MUST derive the
definitions path as `defs/{subject-area-slug}` from the module’s hierarchy catalog `subjectArea`
(lowercase, spaces as hyphens) via `getModuleSearchEntry`; WHEN hierarchy has no subject area, the
handler MUST fall back to `defs`. The same derivation MUST apply when mark-as-duplicate creates a new
`ModuleDescription` row. An explicit non-blank client `defsFilePath` MUST be persisted unchanged.

**Upstream:** R-MOD-07

### Statement & definition semantics

**S-MOD-04 (Event-Driven):** WHEN a statement field is updated via `updateModuleDescriptionStatement`,
`updateModuleDescriptionAst`, or `moduleDescriptionSymbolicRef`, the handler MUST call
`requireExtractorPlus` and MUST persist FTML that may include definienda and symrefs on title,
inhalt, or lernziele. This rule does **not** apply WHILE `duplicateOfModuleId` is set (S-MOD-21).

**Upstream:** R-MOD-04

**S-MOD-05 (Event-Driven):** WHEN `createModuleDefinitionBlock` succeeds, the system MUST create a
`FloDownBlock` linked to the ModuleDescription with `documentId` null, MUST create or link a Symbol
keyed by the module definition export identity (`futureRepo`, `defsFilePath`, paragraph `fileName`,
`language`), and MUST write an initial `FloDownBlockVersion`. This rule does **not** apply WHILE
`duplicateOfModuleId` is set (S-MOD-21).

**Upstream:** R-MOD-05

**S-MOD-06 (Event-Driven):** WHEN a user edits an extracted module definition (AST, definiendum, or
symref), the system MUST persist semantics on that FloDown block statement, and WHEN the edit creates
a new local Symbol, the system MUST create an associated definition FloDown block under the same
ModuleDescription (R-MOD-05 / S-MOD-05). This rule does **not** apply WHILE `duplicateOfModuleId` is
set (S-MOD-21).

**Upstream:** R-MOD-06

### Delete & reset

**S-MOD-08 (Event-Driven):** WHEN `deleteModuleDescription` succeeds, the system MUST remove orphaned
Symbols declared only by that module's blocks, then MUST delete the ModuleDescription (cascading its
FloDown blocks).

**Upstream:** R-MOD-08

**S-MOD-29 (Event-Driven):** WHEN `deleteModuleDescription` succeeds, the system MUST leave no
favorites-table rows for that ModuleDescription.

**Upstream:** R-MOD-26

**S-MOD-09 (Event-Driven):** WHEN `resetModuleSemantics` succeeds, the system MUST delete all FloDown
blocks for the ModuleDescription, MUST re-seed the three statement fields from the current catalog
JSON, and MUST clean up Symbols orphaned by the deleted blocks.

**Upstream:** R-MOD-09

**S-MOD-20 (Event-Driven):** WHEN `markModuleDescriptionDuplicate` runs, the handler MUST call
`requireExtractorPlus`. The target `canonicalModuleId` MUST already have a `ModuleDescription` row
(T1), MUST have `duplicateOfModuleId` null, and MUST not be this same row. WHEN this description
does not yet exist, the handler MUST create it first then mark. WHEN this description already exists,
the handler MUST persist `duplicateOfModuleId`, retain `titleStatement` from catalog, MUST delete
this module’s definition FloDown blocks with the same orphan-symbol cleanup as `resetModuleSemantics`,
and MUST drop curated Inhalt and Lernziele. The workspace MUST warn before that delete only when the
row already exists; the warning MUST state that extracted Inhalt, Lernziele, definitions, and related
glossary blocks on this module will be permanently removed. The workspace MUST pre-fill the canonical
field only from an exact (else near) catalog peer that already has a non-duplicate
`ModuleDescription`. WHEN any such peers exist, the workspace MUST list them as `Potential duplicates`,
grouped by exact vs near.

**Upstream:** R-MOD-20

**S-MOD-21 (State-Driven):** WHILE `duplicateOfModuleId` is set, `updateModuleDescriptionStatement`,
`updateModuleDescriptionAst`, `moduleDescriptionSymbolicRef`, `createModuleDefinitionBlock`,
`resetModuleSemantics`, `extractFloDownBlock`, `createFloDownBlockWithDeclaredSymbol`, and
`updateFloDownBlock` for this description’s statements or definitions MUST fail. The workspace MUST
hide statement and definition panels (not disabled editors). Title and “Marked duplicate of …” remain.

**Applies as exception to:** S-MOD-04, S-MOD-05, S-MOD-06.

**Upstream:** R-MOD-21

**S-MOD-22 (Event-Driven):** WHEN `unmarkModuleDescriptionDuplicate` runs, the handler MUST call
`requireExtractorPlus`, MUST clear `duplicateOfModuleId`, and MUST re-seed title, Inhalt, and
Lernziele from this module’s catalog JSON (same seed path as create / `resetModuleSemantics`).

**Upstream:** R-MOD-22

### Index status & access

**S-MOD-10 (State-Driven):** WHILE the caller is Curator or Admin, `updateModuleDescriptionIndexStatus`
MUST persist the new `IndexStatus`; Extractor callers MUST be rejected by `requireCuratorOrAdmin`, and
the detail UI MUST show index status as read-only for Extractors.

**Upstream:** R-MOD-10, R-MOD-14

**S-MOD-13 (Ubiquitous):** Module description route loaders and dedicated module serverFns MUST reject
unauthenticated callers and callers whose role is not Extractor, Curator, or Admin (includes the
favorite toggle).

**Upstream:** R-MOD-13

**S-MOD-14 (Ubiquitous):** `updateModuleDescriptionIndexStatus` MUST use `requireCuratorOrAdmin` and
MUST NOT succeed for Extractor-role users.

**Upstream:** R-MOD-14

### Module review mode (teaching promise)

#### Domain vocabulary

A **triple** is one row `(subject, predicate, object)`. A classification edge links the module's
FloDown document URI to a concept–dimension pair via `teachingPromise`, `otherCompetency`,
or `hasPreReq`. Every predicate runs module (subject) → competency pair node (object). All
classified pairs for one symbol in a module have the same predicate. The
symbol's **status** is that predicate, or *none* when there are no pairs. A **declared** symbol is one that a
definition block of this module declares (`declaredSymbolsInfo`, falling back to its definiendum
URIs). A **referenced** symbol has a triple but is declared by no definition block of this module.

#### Storage

**S-MOD-33 (Ubiquitous):** Prisma model `Triple` MUST have `id` (uuid), `subject`, `predicate`,
`object` (text), `updatedById` (FK `User`), `createdAt`, `updatedAt`, `@@unique([subject,
predicate, object])`, and indexes on `(subject, predicate)` and `object`. It MUST NOT have a foreign
key to `ModuleDescription` or `FloDownBlock`, and no column of `ModuleDescription`, `FloDownBlock`,
or any existing table changes. A new migration creates the table; the superseded
`ModuleDefinitionPlacement` model, enum, and migration MUST NOT exist.

Each selected dimension MUST have a separate, module-owned internal pair node, stored using an
opaque blank-node ID and exactly two outgoing ULO edges: `ulo:po-symbol` to the unmodified symbol
IRI and `ulo:cognitive-dimension` to the dimension IRI. The `ulo` namespace is
`http://mathhub.info/ulo#`; the supported terms are `cd-remember`, `cd-understand`, `cd-apply`,
`cd-analyze` (UI: Analyse), `cd-evaluate`, and `cd-create`. No schema migration is required.

**Upstream:** R-MOD-36, R-MOD-38

**S-MOD-34 (Ubiquitous):** The module subject URI MUST be
`documentUriFromGlox({ futureRepo, filePath: modulesFilePath, fileName: moduleId, language })` of
that `ModuleDescription` (the module's FloDown document URI). Predicates MUST be validated against
the allow-list in `src/lib/moduleTeachingPromise.ts`; adding a predicate MUST NOT require a schema
change.

**Upstream:** R-MOD-36

#### Write path

**S-MOD-35 (Event-Driven):** `setModuleSymbolStatus` accepts `moduleDescriptionId`, `symbolUri`,
and either `status`, a dimension toggle (`dimension`, `selected`), or a per-dimension category
(`dimension`, `dimensionStatus`). It
MUST call `requireCuratorOrAdmin` first, MUST take `updatedById` from the session (never the
request), and MUST NOT call or reuse the shared FloDown mutation serverFns (BUG-002). It MUST
reject: an unknown `status` or `dimensionStatus` (allowed: `teachingPromise`, `otherCompetency`, `prereq`, `none`);
an empty `symbolUri`; an unknown `moduleDescriptionId`; a module description with
`duplicateOfModuleId` set; and, for a status other than `none`, a `symbolUri` that is not an
absolute http(s) URI with an `s` parameter (`assertSymbolUri`). The symbol need not occur in the
module: a reviewer may classify any symbol reached through a MathHub definition (S-MOD-42). The
handler MUST serialize updates on the module row, read every pair of the symbol, apply the edit, and
replace its pair graph in one transaction. It MUST reject unknown dimensions and, while the symbol's
dimensions span categories, any `status` or toggle edit that would rewrite every dimension
(`Assign by dimension` is required); a per-dimension `none` MAY clear the final pair. It MUST
reject removing the final selected dimension through a toggle. An initial classification selects
Remember; a category change on a uniform concept retains the dimensions; status `none` removes the
entire classification graph for that symbol. It
MUST NOT write `FloDownBlock`, `FloDownBlockVersion`, or `ModuleDescription`. Input checks that
need no database live in `src/server/modules/moduleTeachingGuards.ts`.

**Upstream:** R-MOD-34, R-MOD-36, R-MOD-38

**S-MOD-36 (Event-Driven):** `deleteModuleDescription`, `resetModuleSemantics`, and
`markModuleDescriptionDuplicate` MUST use the same module lock as classification edits and delete
its classification edges and their pair-node ULO edges in the same transaction as their other
writes. They MUST NOT delete unrelated triples. `Triple` has no module foreign key to cascade this.

**Upstream:** R-MOD-39

#### Read path and pure logic

**S-MOD-37 (Ubiquitous):** One pure module `src/lib/moduleTeachingPromise.ts` MUST provide, for
both the workspace and the TeX export: the predicate allow-list and status mapping; subject-URI
building; `statementSymbols(statement)` (unique symref and definiendum URIs, with the first text
seen as label); `blockSymbols(block)` (declared symbols first, flagged `declaredHere`, then the
statement's other symbols); `statusBySymbol(triples)` (the single category, or `mixed`);
`categoriesBySymbol(triples)` (every category with its dimensions); `buildReviewPanel({ blocks,
triples, statements })` returning always-present groups `unclassified`, `teachingPromise`, `otherCompetency`,
`prereq` (definition cards and referenced entries; a block sits in the group of the first of its
declared symbols that has a status, else in `unclassified`; a triple whose object no block declares
is a referenced entry); and `buildTeachingConcepts({ blocks, statements, triples })` returning
`{ teachingPromise, otherCompetency, prereq }` lists of `{ uri, label }` (declared-by-block first in block order,
then referenced sorted by label then URI; labels: declared symbol name, else symref text, else the
URI's symbol segment, else the URI). `buildReviewPanel` also lists, as referenced entries in `unclassified` (after the blocks, sorted by
label), the symbols the module uses (`moduleSymbolUris`) that have no status and that no block
declares. A symbol whose dimensions span categories MUST appear in each assigned group; its full
block or referenced card appears once, in the first assigned group of Teaching promise, Other competency,
Prerequisite, and other assigned groups receive a `compact` entry with that group's category. A
function MUST NOT classify a block, and MUST NOT list in `buildTeachingConcepts` a symbol that has
no status.

**Upstream:** R-MOD-35, R-MOD-36, R-MOD-37, R-MOD-40

**S-MOD-38 (Ubiquitous):** `getModuleDescriptionPage` MUST include the concept projection
`triples` (`{ predicate, object, dimensions }[]`, with the symbol URI as `object`) on
`moduleDescription`, and the canonical row's `definitionBlocks` and `triples` in `canonical` for a
duplicate. The handler MUST read only the classification edges and their ULO child edges in a
consistent snapshot, and project one record per `(predicate, symbol)` pair with its dimension set;
a symbol whose dimensions span categories therefore has several records. The
superseded `placement`, `knownFromModuleTitles`, and
`setModuleDefinitionPlacement` MUST NOT exist.

**Upstream:** R-MOD-35, R-MOD-37, R-MOD-41

#### UI

**S-MOD-39 (State-Driven):** The route MUST hold the mode in component state initialised to
`extract`, then set from the single `localStorage` key `glox:module-description-mode` after mount
(one browser-wide entry, not per module; written on every toggle). A mode toggle MUST render only when the caller is
Curator or Admin and the description exists and is not a duplicate. In `extract` mode the
statements panel and the definitions panel (`ModuleDefinitionsSection`) MUST render exactly as
before this feature (flat definitions list; no widgets; no classification UI). In `review` mode:

- `ExtractedTextPanel` has an optional `renderFooter(item)` prop (nothing rendered by default);
  `ModuleStatementsSection` uses it (via `reviewTriples`) to render, under Title, Inhalt, and
  Lernziele, one **symbol widget** per symbol of that statement (`statementSymbols`).
- The right panel is `ModuleReviewPanel` (replacing `ModuleDefinitionsSection`, which is unchanged):
  `buildReviewPanel` as four headed groups (⭐ Teaching promises, 🎯 Other competencies,
  🪜 Prerequisites, ◯ Unclassified; emojis from `STATUS_EMOJI`), always shown, with counts and an
  empty-state line. The Unclassified group lists the unclassified definition cards followed by the unclassified
  symbols as referenced-style cards (same card, widget and MathHub definition as other referenced concepts). Definition cards are read-only (FTML preview plus widgets from `blockSymbols`,
  declared symbols first and in bold); referenced entries render as read-only cards (label, muted
  "referenced, not owned by this module", **Remove** that calls the same serverFn with `none`).
  A `compact` entry (a mixed concept's secondary group) renders just its widget, scoped to that
  group's category and dimensions, with no definition content.
- **Concept rows are collapsed by default** (`buildReviewPanelView`, `moduleReviewPanel.ts`): a
  module can anticipate thousands of concepts, so every entry — definition card, MathHub concept,
  and other-module concept — renders as one row holding the concept widget and a provenance chip
  (`this module`, `MathHub`, another module's id, `not found`, `looking up…`). A chip for another
  module MUST show the last 16 characters of that module's title prefixed with `…` (falling back to
  the id when the catalog has no title), and MUST show the full `Title (moduleId)` on hover. A chip with a target
  MUST be a link that opens in a new tab: `MathHub` opens the MathHub page, and another module's id
  opens that module's `/module-description/<id>` page; both show the external-link icon, and the
  link MUST NOT toggle the row. Only the row whose
  chevron is open renders its definition body; several rows may be open at once, and the body MUST
  be unmounted when closed, not hidden. `SymbolStatusWidgets` in a row uses `dense` mode: the first
  symbol is named and the rest collapse into a `+N` control that reveals them.
- **Group headers collapse.** Each of the four groups is a header showing its heading and concept
  count; the open/closed state persists browser-wide in
  `localStorage` under `glox:module-review-collapsed-groups` (Unclassified and Main open by
  default). A group is always listed; a collapsed group MUST NOT render its rows. A single
  collapse/expand-all button beside the filter box MUST act on all four groups at once and MUST
  read **Collapse all** unless every group is already collapsed, in which case it reads
  **Expand all** (a partially open panel therefore offers "collapse all").
- **Each status group has an add control.** A plus button beside the group's count (`AddConceptDialog`)
  MUST open a search over the local catalog and MathHub (`SymbolResult` / `useSymbolSearch`) and
  MUST add the chosen symbol to that group by calling `setModuleSymbolStatus` with the group's
  category, which writes the teaching triples. The symbol need not occur in this module or have a
  definition here (`assertSymbolUri` allows any well-formed symbol URI). The control MUST NOT
  collapse or expand the group, and the Unclassified group MUST NOT offer it — that group is the
  unclassified queue, not a chosen category.
- **An expanded concept lists the modules that classify it** (`ConceptModuleWidgets`). One button per
  classifying module shows that module's status icon (🔀 when the module assigns more than one
  category — a legitimate state, e.g. Prerequisite for `understand` and Other competency for `create`),
  the last 16 characters of the module title, and that module's own Bloom dimensions; hovering MUST
  show `Title (moduleId)`, and clicking MUST open that module's `/module-description/<id>` in a new
  tab. Only modules with teaching triples for the concept appear — a module that merely declares it
  is not a relationship — and the row MUST render nothing when no module classifies the concept.
  `resolveConceptModules` MUST resolve these with a reverse lookup on `Triple.object` (indexed)
  rather than scanning the teaching graph, then map each triple subject back to its module id.
- **The workspace splits left/right with a draggable divider** (`PanelSplitter`,
  `modulePanelSplit.ts`). The left panel (Title, Inhalt, Lernziele, definitions) and the right panel
  (Review or Extract) MUST share the workspace at a user-adjustable ratio; the right panel's share
  is stored as a **percentage** in `localStorage` under `glox:module-description-split` (one
  browser-wide entry, not per module) so the ratio survives a window resize, and it MUST be clamped
  to `MIN_RIGHT_PERCENT`–`MAX_RIGHT_PERCENT`. Dragging the divider MUST resize both panels, and a
  **double click** on the divider MUST restore `DEFAULT_RIGHT_PERCENT` (40%, the old fixed 440px).
  The divider MUST also be adjustable from the keyboard (Arrow keys, Shift for a larger step, Home
  to reset). Below the tablet breakpoint the panels stack and the divider MUST NOT render.
- **The panel filters before it renders.** A filter box matches concept name, URI, and definition
  text; groups the filter empties are hidden. Above `VIRTUALIZE_THRESHOLD` rows the list virtualizes
  with `@tanstack/react-virtual`; below it the rows render plainly.
- A **symbol widget** (`SymbolStatusWidgets`) is one compact, outlined button per symbol showing
  the category emoji (or 🔀 for a mixed concept), concept name, then selected Bloom icons. Hovering
  shows the symbol URI, with the per-category breakdown for a mixed concept. Its dropdown offers,
  for a uniformly classified concept, the four statuses, a separate row of six ALeA Bloom toggles
  with hover and accessible labels, and **Copy URI**; an **Assign by dimension** action reveals six
  rows, each with the four category choices. A mixed concept opens directly in that per-dimension
  view, and its URI tooltip lists each category's dimensions. Dimension edits keep the dropdown
  open and are unavailable for unclassified concepts. Status and dimension edits call
  `setModuleSymbolStatus` and invalidate `["module-description", moduleId]`. All widgets for the
  same symbol read the same module query data, including widgets inside MathHub definitions.
- A referenced concept that exists on MathHub shows its definition(s) when its row is expanded
  (**S-MOD-42**). `resolveReferencedConcepts` MUST answer every referenced URI the panel sends (up
  to `MAX_REFERENCED_URIS`), probing MathHub with bounded concurrency
  (`MATHHUB_PROBE_CONCURRENCY`) and querying declaring blocks in chunks
  (`REFERENCED_CHUNK_SIZE`) rather than one sequential round trip per concept.
- **Concept ownership is derived from `FloDownBlock`, not stored as a relation.** A module owns its
  definition blocks through `FloDownBlock.moduleDescriptionId`; a block declares its symbols in
  `declaredSymbolsInfo`. To answer "where does this concept come from", the handler scans **all**
  non-discarded module blocks (`moduleDescriptionId` set, `documentId` null, status not
  `DISCARDED`) whose `declaredSymbolsInfo` contains the `symbolUri`, then maps each hit to its
  `moduleDescription.moduleId`. The scan is deliberately not scoped to the current module: it is how
  the panel distinguishes `this module` from another module's id. A referenced concept is by
  definition not declared by any block of the current module (`buildReviewPanel` places such
  concepts as `own` entries instead), so `this module` is never produced for a referenced row. Under
  R-SYM-02 a concept has exactly one owner; the chip's `+N` suffix reports the count when that
  invariant is violated.

**S-MOD-42 (Event-Driven):** WHILE a referenced concept exists on MathHub, `ModuleReviewPanel`
MUST render `MathHubDefinitionViewer` in its card **when the reviewer expands that card**, and MUST
NOT fetch the definition while the card is collapsed (`useMathHubDefinitions` takes `enabled`).
When the symbol has more than one definition, the `← N of M →` navigator MUST render in the card's
**header**, beside the concept widget, so an expanded card does not spend a whole line on it; the
rendered definition stays in the body. The navigator's controls MUST NOT toggle the card.
`listMathHubDefinitions` MUST call
`requireCuratorOrAdmin` and return the definition URIs of the symbol from the FLAMS knowledge
graph (`SELECT ?q WHERE { ?q ulo:defines <symbol> }` on `{VITE_FTML_SERVER_URL}/api/backend/query`,
IRI percent-encoded by `encodeSparqlIri`), the module's language first. `getMathHubDefinition`
MUST call `requireCuratorOrAdmin`, fetch `{backend}/content/fragment?uri=<definitionUri>`, and
return the HTML, CSS links, and the definienda (`data-ftml-definiendum`, `data-ftml-fors`) and
symrefs (`data-ftml-head`) restricted to concept symbols (`s` parameter, not `FTML/meta`). Both
MUST return empty or `null` on failure (the card then shows only the MathHub link). The HTML MUST
render only in an iframe with `sandbox="allow-same-origin"` (no scripts). The viewer MUST offer
Previous / Next when the symbol has more than one definition and one status widget per definiendum
and symref other than the concept itself; it MUST NOT add any concept to the module until the
reviewer picks a status. The knowledge graph's `ulo:crossrefs` is incomplete and MUST NOT be used
for symrefs. The viewer takes the shared `MathHubDefinitionsState` from `useMathHubDefinitions`, so
the header's navigator and the body's definition read the same index.

**Upstream:** R-MOD-37

**Upstream:** R-MOD-33, R-MOD-34, R-MOD-35, R-MOD-37, R-MOD-38

## Operations

- Bloom pair graph cutover: the operator clears the legacy rows from `Triple` in every target
  database before deploying this change. There is no backfill or automatic deletion.

- Catalog duplicate index: after catalog refresh, operators regenerate `MODULES_DIR/duplicates.json`
  with `pnpm detect:module-duplicates -- --write-index`. The running app **reads** that file; it does
  not regenerate it on search. Missing file: search still works with no duplicate hints.
- Tests that load `searchModules` or the duplicate index MUST isolate `MODULES_DIR` to a fixture tree
  (never the real `modules/` catalog). A fixture `duplicates.json` lives beside test `hierarchy.json`
  / empty `modules-index.json`.

## Test mapping

| SDD rule | PRD rule | Test |
| --- | --- | --- |
| S-MOD-01 | R-MOD-01 | Gap (auth); contract covered via `searchModules` tests |
| S-MOD-31 | R-MOD-31 | `moduleCatalog.test.ts` — `elementnr` prefix/substring match; catalog search UI optional |
| S-MOD-16 | R-MOD-16, R-MOD-18 | `moduleCatalog.test.ts` — hierarchy faculty/subjectArea on results; UI muted subtitle optional |
| S-MOD-17 | R-MOD-17 | `moduleCatalog.test.ts` — faculty → subjectArea → title → moduleId; null org as empty; bare compare |
| S-MOD-18 | R-MOD-18 | `moduleCatalog.test.ts` — null when omitted; no invented “Unclassified”; hierarchy over JSON org |
| S-MOD-43 | R-MOD-43 | `moduleCatalogFilter.test.ts` — facet grouping, dedupe, no invented labels; `moduleCatalog.test.ts` — browse with blank query, narrow/unite selections, exclude missing subject area, result cap, `listSubjectAreaFacets`; `StudyProgramFilter.test.tsx` — grouped dropdown, selection, search, empty state |
| S-MOD-44 | R-MOD-44 | `moduleCatalog.test.ts` — `moduleIdsForSubjectAreas` resolves/unions selections, empty selection yields no ids, modules without subject area never resolve; `moduleDescriptionFavorite.test.ts` — list applies a `moduleId IN (…)` predicate and skips it when empty |
| S-MOD-02 | R-MOD-02 | Gap |
| S-MOD-25 | R-MOD-25, R-MOD-18 | `moduleCatalog.test.ts` — `getModuleSearchEntry`; Modules table UI optional |
| S-MOD-26 | R-MOD-26 | Gap (list UI optional) |
| S-MOD-30 | R-MOD-29 | `moduleDescriptionFavorite.test.ts` — `definitionCount` from `floDownBlocks` _count (integration waived) |
| S-MOD-03 | R-MOD-03 | Gap |
| S-MOD-04 | R-MOD-04 | Gap |
| S-MOD-05 | R-MOD-05 | Gap |
| S-MOD-06 | R-MOD-06 | Gap |
| S-MOD-07 | R-MOD-07 | `moduleDefsFilePath.test.ts` — slug + blank fallback; server `resolveModuleDefsFilePath` on create |
| S-MOD-08 | R-MOD-08 | Gap |
| S-MOD-09 | R-MOD-09 | Gap |
| S-MOD-10 | R-MOD-10, R-MOD-14 | Gap |
| S-MOD-13 | R-MOD-13 | `moduleDuplicates.integration.test.ts` — unauthenticated mark rejected (policy helper; no live JWT) |
| S-MOD-14 | R-MOD-14 | Gap |
| S-MOD-19 | R-MOD-19 | `moduleDuplicateHints.test.ts`; `moduleDuplicates.integration.test.ts` — fixture `62083` exact peer `42438`; hit id stays listed. Index shape: `scripts/moduleDescriptionDuplicates.test.ts` |
| S-MOD-20 | R-MOD-20 | `moduleDuplicates.integration.test.ts` + `moduleDuplicateHints.test.ts` — missing canonical / alias target / eligible originals (guard/helpers; no live Prisma) |
| S-MOD-21 | R-MOD-21 | `moduleDuplicates.integration.test.ts` — statement and create-definition fail WHILE duplicate (guards) |
| S-MOD-22 | R-MOD-22 | `moduleDuplicates.integration.test.ts` — unmark clears FK and re-seeds (policy; no live Prisma) |
| S-MOD-26 | R-MOD-27 | `moduleDescriptionFavorite.test.ts` — `favoritesOnly` + `isFavorite` contract (integration waived) |
| S-MOD-27 | R-MOD-26 | `moduleDescriptionFavorite.test.ts` — toggle export + `requireExtractorPlus`; page `isFavorite` (integration waived) |
| S-MOD-28 | R-MOD-28 | `moduleDescriptionFavorite.test.ts` — named model, unique pair, no shared boolean (integration waived) |
| S-MOD-29 | R-MOD-26 | `moduleDescriptionFavorite.test.ts` — cascade on `moduleDescription` FK (integration waived) |
| S-MOD-33 | R-MOD-36, R-MOD-38 | `moduleTeaching.test.ts` — Triple columns, unique, indexes, no module/block FK, migration, superseded model absent |
| S-MOD-34 | R-MOD-36 | `moduleTeachingPromise.test.ts` — subject URI, predicate allow-list |
| S-MOD-35 | R-MOD-34, R-MOD-36, R-MOD-38 | `moduleTeachingGuards.test.ts`, `moduleTeaching.test.ts`, `moduleTeachingGraph.test.ts`, `moduleTeachingStore.test.ts` — guards, transaction wiring, dimension transitions, per-dimension reassignment and stale mixed edits. Live PostgreSQL/auth: Gap |
| S-MOD-36 | R-MOD-39 | `moduleTeaching.test.ts`, `moduleTeachingStore.test.ts` — shared lifecycle lock wiring and cleanup preserves unrelated rows |
| S-MOD-37 | R-MOD-35, R-MOD-36, R-MOD-37 | `moduleTeachingPromise.test.ts` — symbols, status and category maps, mixed Review groups without duplicate definitions, concepts. `moduleReviewPanel.test.ts` — collapsed rows, group split and persistence, filtering, source chips, thousands of rows |
| S-MOD-38 | R-MOD-35, R-MOD-37, R-MOD-41 | `moduleTeaching.test.ts` — page payload contract |
| S-MOD-39 | R-MOD-33, R-MOD-34, R-MOD-35, R-MOD-37, R-MOD-38 | `SymbolStatusWidgets.test.tsx`, `BloomDimensionButtons.test.tsx` — icon order, dropdown interaction, per-dimension view, mixed trigger and group scoping. `ModuleReviewPanel.test.tsx` — groups collapsed/expanded by default, collapse/expand all (including the partial-state label), add-concept control per status group, several definitions open at once, provenance chips, filter, chip links. `modulePanelSplit.test.ts` — percentage parse/clamp, pointer-to-percent, width split. Signed-in browser: Gap |
| S-MOD-42 | R-MOD-37 | `mathhubDefinition.test.ts` — URI checks, IRI encoding, ordering, symbols from a real fragment, srcdoc. Network calls and viewer UI: Gap |

## Open documentation gaps

- Catalog markdown is stripped to plain text on seed (`seedStatementsFromCatalog`) — structured FTML conversion is a code TODO.

## Implementation bugs

| ID | File(s) | Description |
| --- | --- | --- |
| BUG-002 | Shared FloDown serverFns used by module definition edits (`updateFloDownBlock*`, `symbolicRef`, etc.) | Mutations check login only — not `requireExtractorPlus` and not ModuleDescription association. Dedicated module serverFns are correctly gated. |

## Related docs

- [`module-descriptions.md`](../../../prds/domains/module-descriptions.md)
- [`export.md`](./export.md)
- [`../flodown-blocks/lifecycle.md`](../flodown-blocks/lifecycle.md)
- [`../symbols-semantics/registry.md`](../symbols-semantics/registry.md)
