# Proposal: Module review mode (teaching-promise triples)

> **Layer:** *what* — intent, scope, and **PRD delta**. Do not edit canonical PRDs until Archive.
>
> **Prerequisites:** Signed [`clarify.md`](./clarify.md) (**Lock it**, 2026-12-13).

---

## Intent and scope

The module workspace `/module-description/<module_id>` gets two modes. **Extract** is the workspace
as it was before the section work: a flat definitions list, no classification. **Review**
(Curator/Admin only) lets the reviewer record, per **symbol**, whether the module teaches it as a
**main concept**, an **anticipated concept**, or a **prerequisite**. Under each statement (Title,
Inhalt, Lernziele on the left) and under each definition card (right) a list of **symbol
widgets** shows each symbol's current status for this module and lets the reviewer change it. The
right panel groups the module's concepts by status; concepts reached only through symrefs (not
defined by this module) appear read-only with **Remove**. The statuses are stored as
subject-predicate-object triples in a generic `Triple` table, and the module TeX gains Main /
Anticipated / Prerequisites sections built from them.

This **supersedes** the uncommitted derived-sections change (`ModuleDefinitionPlacement`,
`archive/2026-12-12-module-definition-sections/`): that code, schema, tests, and its canonical-spec
fold-in are removed (Q12).

## Non-goals

- Competency node, cognitive dimension, competency-to-competency and LO-to-competency prerequisites; the `TeachingPromise` predicate.
- Module-to-module `requires` / `activation`.
- Coordinator role, assignment, approve/pending state, conflict history.
- Symref hover buttons in the FTML viewer (replaced by symbol widgets).
- Editing referenced (not owned) concepts; editing definition text from Review mode.
- "Known from module", "not in study program", study programs, catalog search for placement.
- PDF generation; `\inputref` expansion of definitions; RDF/triple-store export.
- Any change to definition TeX files, `IndexStatus`, `FloDownBlockStatus`, or FloDown block versions.

## Iteration plan

### v1 (this change)

- Extract / Review toggle; Review for Curator/Admin; default Extract.
- Symbol widgets under statements and definition cards; right panel grouped by status; referenced concepts read-only with Remove.
- Generic `Triple` table; dedicated Curator/Admin server function; cleanup on delete / reset / mark-duplicate.
- Module TeX sections from the triples; duplicates follow the canonical.

### v2 (separate FR)

Competency + cognitive dimension, module `requires` / `activation`, RDF export, coordinator role.

## Upstream audit

| Check | Result | Notes |
| --- | --- | --- |
| Specs read | done | `module-descriptions.md` (R-MOD-01…32), `workspace.md`, `export.md`; `AGENTS.md` |
| ADR alignment | pass | Triples are metadata beside blocks; statements and version history untouched ([`flodown-persist-and-boundary.md`](../engineering/decisions/flodown-persist-and-boundary.md)). No new ADR. |
| Compliance | pass | No compliance PRDs. |
| Blocking questions | none | Q1–Q15 resolved. |

## PRD delta

Add to [`module-descriptions.md`](../prds/domains/module-descriptions.md) at Archive
(rule numbers continue after R-MOD-32).

**R-MOD-33 (State-Driven):** WHILE an authenticated Extractor, Curator, or Admin works in a module
description workspace, the system MUST offer the **Extract** mode, in which definitions are listed
without any classification into main, anticipated, or prerequisite concepts. The workspace MUST
open in Extract mode on every visit.

**R-MOD-34 (Ubiquitous):** The system MUST NOT offer **Review** mode, or accept a change of a
symbol's status, from unauthenticated users or from users who are neither Curator nor Admin, and
MUST NOT offer or accept either for a module description that is marked as a duplicate.

**Rationale:** Status drives what the publication-facing module TeX contains; premature changes by
Extractors would bypass curator review (same class as R-MOD-14/15).

**R-MOD-35 (State-Driven):** WHILE a Curator or Admin is in Review mode on a module description
that is not marked as a duplicate, the system MUST show, below each of Title, Inhalt, and Lernziele
und Kompetenzen and below each definition, one widget per symbol that the text uses or the
definition declares, MUST show in each widget the symbol's current status for this module (none,
main concept, anticipated concept, or prerequisite), and MUST let the reviewer change that status.
All widgets for the same symbol MUST show the same status.

**R-MOD-36 (Event-Driven):** WHEN a Curator or Admin sets a symbol's status to main concept,
anticipated concept, or prerequisite, the system MUST persist exactly one statement "this module
teaches this symbol as …" for that module and symbol, replacing any earlier status for that pair;
WHEN the status is set to none, the system MUST remove it. Only symbols are classified; a
definition itself is never classified.

**R-MOD-37 (State-Driven):** WHILE in Review mode, the system MUST present the right panel in
four always-visible groups — definitions with no classified symbol (**Unclassified**), **Main
concepts**, **Anticipated lecture contents**, **Prerequisites** — and MUST list under the status
groups the concepts that this module's definitions declare (as the editable definition cards) and
the classified concepts that no definition of this module declares (as read-only entries that
state they are referenced, not owned by this module, with a **Remove** control that sets the
status to none). The system MUST NOT allow editing a referenced concept.

**R-MOD-38 (Ubiquitous):** Changing a symbol's status MUST NOT change any definition's text,
statement, version history, or status, and MUST NOT change the behaviour of any existing
definition control in Extract mode.

**R-MOD-39 (Event-Driven):** WHEN a module description is deleted, its semantics are reset, or it
is marked as a duplicate, the system MUST NOT retain any symbol status for that module.

**R-MOD-40 (Event-Driven):** WHEN a Curator or Admin exports or previews a module description, the
module TeX MUST contain, below the existing Title, Inhalt, and Lernziele und Kompetenzen sections,
the sections **Main concepts**, **Anticipated lecture contents**, and **Prerequisites** (always
present, in that order), each listing the module's symbols of that status as symbol links; symbols
with no status MUST NOT appear. Definition TeX files and their names MUST remain as before
(**R-MOD-12** unchanged). **R-MOD-11** is amended accordingly.

**R-MOD-41 (Event-Driven):** WHEN a Curator or Admin exports or previews a module description that
is marked as a duplicate, the three added sections MUST be those of the **canonical** description;
the Title and file name remain the duplicate's own (**R-MOD-23** otherwise unchanged).

## Upstream links

| Kind | Link |
| --- | --- |
| Compliance | N/A |
| Commercial | N/A |
| Product context | [`glox-features.md`](../product/glox-features.md) |
| Existing PRDs | [`module-descriptions.md`](../prds/domains/module-descriptions.md) (R-MOD-10, -11, -12, -13, -14, -15, -21, -23) |

## Resolved questions

Mirrors [`clarify.md`](./clarify.md); no drift.

| Question | Resolution | Owner | Date |
| --- | --- | --- | --- |
| Q1 | Curator and Admin | Abhishek | 2026-12-13 |
| Q2, Q14 | Generic `Triple` table (subject, predicate, object), no module FK, allow-listed predicates, URI subject | Abhishek | 2026-12-13 |
| Q3 | Object is the symbol URI; no Competency / cognitive dimension | Abhishek | 2026-12-13 |
| Q4, Q7 | Only symbols are classified; declared-here widget on definition cards; one shared status per symbol | Abhishek | 2026-12-13 |
| Q5 | No derivation; Unclassified group; empty groups shown | Abhishek | 2026-12-13 |
| Q6 | Symbol widgets under each statement and definition card | Abhishek | 2026-12-13 |
| Q8 | Referenced concepts read-only with Remove | Abhishek | 2026-12-13 |
| Q9, Q10 | Duplicates: no Review mode; TeX sections follow canonical | Abhishek | 2026-12-13 |
| Q11 | Toggle, default Extract, not persisted | Abhishek | 2026-12-13 |
| Q12 | Superseded uncommitted work removed | Abhishek | 2026-12-13 |
| Q13 | Earlier extra placement kinds dropped | Abhishek | 2026-12-13 |
| Q15 | One predicate per symbol per module, replaced in one transaction | Abhishek | 2026-12-13 |

---

<!-- Upstream review sign-off (REVIEW_GUIDE §1.4):

Upstream review: Abhishek Chugh (delegated: "go through each phase without me needing to review") — 2026-12-13
Scope: proposal
Teach-back: not performed (delegated)
-->
