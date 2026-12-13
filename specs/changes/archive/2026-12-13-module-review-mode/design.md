# Design: Module review mode (teaching-promise triples)

> **Layer:** *how* — **SDD / tech-spec delta** for the current stack. Do not edit canonical tech
> specs until Archive.
>
> **Depends on:** Signed `clarify.md`; `proposal.md`. SDD = policy and boundaries on the current
> stack — not pseudo-code.

---

## SDD delta

Fold into [`workspace.md`](../engineering/features/module-descriptions/workspace.md) (S-MOD-33…39)
and [`export.md`](../engineering/features/module-descriptions/export.md) (S-MOD-40…41; amends
S-MOD-11 and S-MOD-23) at Archive. S-MOD-12, S-MOD-15, S-MOD-24, S-MOD-32 are unchanged.

### Domain vocabulary

A **triple** is one row `(subject, predicate, object)`. For this change the **subject** is the
module's FloDown document URI, the **object** is a symbol URI, and the **predicate** is one of
`hasMainConcept`, `hasAnticipatedConcept`, `hasPreReq`. A symbol's **status** for a module is the
predicate of its triple, or *none* when there is no triple. A **declared** symbol is one that a
definition block of this module declares (`declaredSymbolsInfo`, falling back to its definiendum
URIs). A **referenced** symbol has a triple but is declared by no definition block of this module.

### Storage

**S-MOD-33 (Ubiquitous):** Prisma model `Triple` MUST have `id` (uuid), `subject`, `predicate`,
`object` (text), `updatedById` (FK `User`), `createdAt`, `updatedAt`, `@@unique([subject,
predicate, object])`, and indexes on `(subject, predicate)` and `object`. It MUST NOT have a foreign
key to `ModuleDescription` or `FloDownBlock`, and no column of `ModuleDescription`, `FloDownBlock`,
or any existing table changes. A new migration creates the table; the superseded
`ModuleDefinitionPlacement` model, enum, and migration MUST NOT exist.

**Upstream:** R-MOD-36, R-MOD-38

**S-MOD-34 (Ubiquitous):** The module subject URI MUST be
`documentUriFromGlox({ futureRepo, filePath: modulesFilePath, fileName: moduleId, language })` of
that `ModuleDescription` (the module's FloDown document URI). Predicates MUST be validated against
the allow-list in `src/lib/moduleTeachingPromise.ts`; adding a predicate MUST NOT require a schema
change.

**Upstream:** R-MOD-36

### Write path

**S-MOD-35 (Event-Driven):** `setModuleSymbolStatus({ moduleDescriptionId, symbolUri, status })`
MUST call `requireCuratorOrAdmin` first, MUST take `updatedById` from the session (never the
request), and MUST NOT call or reuse the shared FloDown mutation serverFns (BUG-002). It MUST
reject: an unknown `status` (allowed: `main`, `anticipated`, `prereq`, `none`); an empty
`symbolUri`; an unknown `moduleDescriptionId`; a module description with `duplicateOfModuleId`
set; and, for a status other than `none`, a `symbolUri` that the module neither declares in a
definition block nor references (`symref`/`definiendum`) in its Title, Inhalt, Lernziele, or
definition statements. In one transaction it MUST delete the module subject's rows for that symbol
under every allow-listed predicate and, unless `status` is `none`, create the one new row. It
MUST NOT write `FloDownBlock`, `FloDownBlockVersion`, or `ModuleDescription`. Input checks that
need no database live in `src/server/modules/moduleTeachingGuards.ts`.

**Upstream:** R-MOD-34, R-MOD-36, R-MOD-38

**S-MOD-36 (Event-Driven):** `deleteModuleDescription`, `resetModuleSemantics`, and
`markModuleDescriptionDuplicate` MUST delete all `Triple` rows whose subject is that module's
subject URI in the same transaction as their other writes. Because `Triple` has no foreign key, the
database does not cascade; omitting this is the defect to test for.

**Upstream:** R-MOD-39

### Read path and pure logic

**S-MOD-37 (Ubiquitous):** One pure module `src/lib/moduleTeachingPromise.ts` MUST provide, for
both the workspace and the TeX export: the predicate allow-list and status mapping; subject-URI
building; `statementSymbols(statement)` (unique symref and definiendum URIs, with the first text
seen as label); `blockSymbols(block)` (declared symbols first, flagged `declaredHere`, then the
statement's other symbols); `statusBySymbol(triples)`; `buildReviewPanel({ blocks, triples,
statements })` returning always-present groups `unclassified`, `main`, `anticipated`, `prereq`
(definition cards and referenced entries; a block sits in the group of the first of its declared
symbols that has a status, else in `unclassified`; a triple whose object no block declares is a
referenced entry); and `buildTeachingConcepts({ blocks, statements, triples })` returning
`{ main, anticipated, prereq }` lists of `{ uri, label }` (declared-by-block first in block order,
then referenced sorted by label then URI; labels: declared symbol name, else symref text, else the
URI's symbol segment, else the URI). A function MUST NOT classify a block, and MUST NOT list a
symbol that has no status.

**Upstream:** R-MOD-35, R-MOD-36, R-MOD-37, R-MOD-40

**S-MOD-38 (Ubiquitous):** `getModuleDescriptionPage` MUST include `triples` (`{ predicate,
object }[]` for the module's own subject) on `moduleDescription`, and, for a duplicate, the
canonical row's `definitionBlocks` and `triples` in `canonical`. The handler MUST load the rows
with the allow-listed predicates only. The superseded `placement`, `knownFromModuleTitles`, and
`setModuleDefinitionPlacement` MUST NOT exist.

**Upstream:** R-MOD-35, R-MOD-37, R-MOD-41

### UI

**S-MOD-39 (State-Driven):** The route MUST hold the mode in component state initialised to
`extract` on every mount (not persisted). A mode toggle MUST render only when the caller is
Curator or Admin and the description exists and is not a duplicate. In `extract` mode the
statements panel and the definitions panel MUST render exactly as before this change (flat
definitions list; no widgets; no classification UI). In `review` mode:

- `ExtractedTextPanel` gets an optional `renderFooter(item)` prop (nothing rendered by default);
  `ModuleStatementsSection` and `ModuleDefinitionsSection` use it to render one **symbol widget**
  per symbol of that statement or definition (`statementSymbols` / `blockSymbols`), in a wrapping
  row, each showing the symbol's label, a "declared here" marker when applicable, and a select with
  *None*, *Main concept*, *Anticipated concept*, *Prerequisite*. Changing it calls
  `setModuleSymbolStatus` and invalidates `["module-description", moduleId]`. Widgets of the same
  symbol read the same `statusBySymbol` map.
- `ModuleDefinitionsSection` renders `buildReviewPanel` as four headed groups, always shown, with
  counts and an empty-state line; definition cards keep every existing control; referenced entries
  render as read-only cards (label, URI link text, muted "referenced, not owned by this module",
  **Remove** that calls the same serverFn with `none`).

**Upstream:** R-MOD-33, R-MOD-34, R-MOD-35, R-MOD-37, R-MOD-38

### Export

**S-MOD-40 (Event-Driven):** `buildModuleDescriptionStatement` MUST append, after Title, Inhalt,
and Lernziele und Kompetenzen, level-Section headings **Main concepts**, **Anticipated lecture
contents**, **Prerequisites** in that order, always present, each followed by one `symref`
paragraph per concept of `GenerateModuleTexInput.concepts` (default: empty lists). The paragraph
content is a `symref` to the concept URI with the concept label as text. Definition TeX
generation and file names MUST NOT change. Preview LaTeX and **Show FTML** MUST use this same
builder output.

**Upstream:** R-MOD-40

**S-MOD-41 (Event-Driven):** `composeModuleTexInputForExport` for a duplicate MUST keep
`definitionBlocks` empty and MUST take `concepts` from the canonical input. The page payload
(`canonical.triples`, `canonical.definitionBlocks`) and `listModuleDescriptionsForTexExport` MUST
supply the canonical's concepts (built with `buildTeachingConcepts`); `listModuleDescriptionsForTexExport`
MUST load triples for all exported subjects in one query and MUST keep calling
`requireCuratorOrAdmin`.

**Upstream:** R-MOD-41, R-MOD-23

## Boundaries

| Area | Paths / identifiers |
| --- | --- |
| Code (new) | `src/lib/moduleTeachingPromise.ts` (pure); `src/server/modules/moduleTeachingGuards.ts` (pure); `src/components/module-descriptions/SymbolStatusWidgets.tsx`; `src/components/module-descriptions/ModuleReviewPanel.tsx` (review groups, referenced cards); `src/hooks/module-descriptions/useSymbolStatus.ts` |
| Code (changed) | `src/serverFns/moduleDescription.server.ts` (`setModuleSymbolStatus`, page and export payloads, cleanup in delete/reset/mark); `src/lib/moduleDescriptionTex.ts` (`concepts`, sections, compose); `src/components/ExtractedTextList.tsx` (`renderFooter` only); `src/components/module-descriptions/ModuleStatementsSection.tsx`, `ModuleDefinitionsSection.tsx`; `src/routes/module-description/$moduleId.tsx` (mode toggle, wiring) |
| Removed (superseded, uncommitted) | `ModuleDefinitionPlacement` model, enum, migration `20261130120000_module_definition_placement`; `src/lib/moduleDefinitionSections*`; `src/server/modules/moduleDefinitionPlacement*`; `ModuleDefinitionPlacementDialog.tsx`; `ModuleDefinitionSectionList.tsx`; `renderExtraActions`; the earlier fold-in edits to canonical specs and `archive/2026-12-12-module-definition-sections/` |
| Data | `prisma/schema.prisma`: model `Triple` and relation field on `User`; new migration `20261213120000_triple`. No other column changes. |
| Tenants / tiers | Role gate: Curator/Admin write and Review; Extractor sees Extract only. |

## ADR alignment

Pass. Statements and version history are untouched; export remains client-side FloDown WASM
([`flodown-persist-and-boundary.md`](../engineering/decisions/flodown-persist-and-boundary.md)).
No new ADR.

## Operations

| Concern | Link or N/A |
| --- | --- |
| Vendors | N/A — no new MathHub, FloDown, or OpenAI call |
| Deployment / flags | New Prisma migration must be applied (`prisma migrate deploy`); no flag or secret. A database that already ran the superseded `20261130120000_module_definition_placement` migration must drop that table manually; the migration is removed because it was never committed. |

## Test mapping

| Rule ID / summary | Test (file or describe block) | Layer |
| --- | --- | --- |
| S-MOD-34 subject URI; predicate allow-list | `src/lib/moduleTeachingPromise.test.ts` | unit |
| S-MOD-37 `statementSymbols`, `blockSymbols` (declared first, others after, no duplicates) | same | unit |
| S-MOD-37 `statusBySymbol`; `buildReviewPanel` four fixed groups, unclassified, first-classified-symbol rule, referenced entries; no block is classified | same | unit |
| S-MOD-37 `buildTeachingConcepts` order, labels, unclassified omitted | same | unit |
| S-MOD-35 guards: unknown status, empty symbol, duplicate module, symbol not in module (non-none), `none` always allowed | `src/server/modules/moduleTeachingGuards.test.ts` | unit |
| S-MOD-33 schema: columns, unique, indexes, no FK to module/block; migration SQL; superseded model absent | `src/server/modules/moduleTeaching.test.ts` (schema + migration contract) | unit (contract) |
| S-MOD-35 / R-MOD-34 MUST NOT: `requireCuratorOrAdmin` first, no client user id, no shared mutations, no block/version writes, transaction | same (source contract) | unit (contract) |
| S-MOD-36 delete/reset/mark remove triples in their transaction | same (source contract per function) | unit (contract) |
| S-MOD-38 page payload `triples`, canonical `triples` + blocks; superseded names absent | same (source contract) | unit (contract) |
| R-MOD-34 Extractor MUST NOT / live auth | **Gap** — no auth/Postgres harness. Owner: Abhishek Chugh. Code review confirms the gate. | integration Gap |
| S-MOD-39 mode toggle only for Curator/Admin; Extract renders as before; widgets; Remove | **Gap** — no component runner. Owner: Abhishek Chugh. `renderFooter` is optional and defaults to nothing (reviewed). | E2E Gap |
| S-MOD-40 headings order, always present, symref paragraphs, definition files unchanged | `src/lib/moduleDescriptionTex.sections.test.ts` | unit |
| S-MOD-41 duplicate: concepts from canonical, no definition files, own Title; same builder for FTML | same | unit |

---

<!-- Upstream review sign-off (REVIEW_GUIDE §1.4):

Upstream review: Abhishek Chugh (delegated: "go through each phase without me needing to review") — 2026-12-13
Scope: design
Teach-back: not performed (delegated)
-->
