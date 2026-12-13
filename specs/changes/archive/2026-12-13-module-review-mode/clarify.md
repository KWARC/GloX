# Clarify: Module review mode (teaching-promise triples)

> **Phase:** Clarify — decision record before delta files. Do **not** draft `proposal.md`,
> `design.md`, or `tasks.md` until **Human decisions** below are complete and signed.
>
> **Canonical guide:** [CLARIFY_AND_PROPOSE.md](../CLARIFY_AND_PROPOSE.md).

**Mode:** Full SDD (module curation + export, role gates, FloDown block context — critical areas per `AGENTS.md`).

**Relation to the earlier change** (`archive/2026-12-12-module-definition-sections/`, never committed):
same goal (classify a module's concepts as main / anticipated / prerequisite), **different
implementation**. This change **supersedes** it: derived sections, the `ModuleDefinitionPlacement`
table, "known from module X" / "not in study program", and the folded-in R-MOD-33…40 are replaced
(see Q12).

---

## Feature request (input)

Diagram: `assets/Gemini_Generated_Image-a071832a-de90-4fec-8c71-38b6defd7275.png`, plus:

1. The module description page has two modes: **Extract** and **Review**.
2. Extract mode: definitions are extracted as before the section work (flat list), **no

   classification** into main / anticipated / pre-req.
3. Review mode: the reviewer classifies extracted definitions with the diagram's predicates

   (`hasMainConcept`, `hasAnticipatedConcept`, `hasPreReq`). The reviewer can also add **referenced
      concepts** from symrefs under those predicates: hover a symref, buttons appear at the bottom.
      3a. The right panel shows both kinds: definitions extracted in this module, and concepts added
      from symrefs (not owned by this module description). Symref-added concepts can be **removed** and
      are **not editable**.
4. For now Review mode is accessible only to the **Curator** role.
5. The triples are stored in the main (Prisma/PostgreSQL) database, in a suitable table.
6. This change may override uncommitted code (including the Prisma update).

## Reading of the diagram

| Diagram element | Meaning in GloX | This change |
| --- | --- | --- |
| C.Module `owns` N FloDown Block | `ModuleDescription` → `FloDownBlock` | existing |
| FloDown Block → LO `Defines` / `crossRefs` N Symbol | Block declares symbols (`declaredSymbolsInfo`) and references them (`symref`) | existing, read only |
| Module `TeachingPromise` (`hasMainConcept`, `hasAnticipatedConcept`, `hasPreReq`) → Competency | The new triples | **new** |
| Competency (`concept`, BD) blank node, `ref-Symbol` → Symbol | A competency points at one symbol | **new**, as (module, predicate, symbol) |
| `cd` remember / understand / apply ("cognitive dimension") | Competency attribute | not v1 (Q3) |
| Competency self-loop; LO `obj:pre-req` → Competency | Competency/LO prerequisites | not v1 |
| Module `requires N` / `activation 1` (red) | Module-to-module prerequisites | not v1 |
| FLAMS DOC / MODULE `declares` Symbol | MathHub/FTML side | existing, read only |

## Restatement

A Curator switches a module description to **Review** mode and records, per concept, one
teaching-promise triple: **main**, **anticipated**, or **prerequisite**. A concept is either a
definition extracted in this module (its declared symbol) or a concept reached through a symref in
the module's text (a symbol this module does not own). Triples live in a dedicated table.
**Extract** mode stays the plain flat list with no classification.

**Human approval:** approved 2026-12-13 by Abhishek Chugh.

## Upstream audit

| Check | Result | Notes |
| --- | --- | --- |
| Specs read | done | `module-descriptions.md` PRD (R-MOD-01…32 canonical; R-MOD-33…40 are the uncommitted fold-in of the superseded change); `workspace.md`, `export.md`; `AGENTS.md`; superseded change set |
| ADR alignment | pass (tentative) | Triples are metadata beside blocks; statements and version history untouched ([`flodown-persist-and-boundary.md`](../engineering/decisions/flodown-persist-and-boundary.md)). No new ADR expected. |
| Compliance | pass | No compliance PRDs. |
| Blast radius (`code` in frontmatter) | Medium–high | `moduleDescription.server.ts`, `routes/module-description/$moduleId.tsx`, `ModuleDefinitionsSection.tsx`, `ModuleStatementsSection.tsx`, `moduleDescriptionTex.ts`, `prisma/schema.prisma`, new migration; replaces uncommitted `moduleDefinitionSections*` and `ModuleDefinitionPlacement*`. |
| Binding rules affected | see notes | **R-MOD-13** unchanged; new Curator gate for Review mode (R-MOD-10/14 class). **R-MOD-21**: duplicates have no workspace of their own (Q9). **R-MOD-11/12/15/23**: module TeX depends on Q10. **BUG-002**: the write path must be a dedicated gated serverFn, not the shared FloDown mutations. |
| Technical risk | retired | The symref-hover idea needed changes inside the FTML WASM viewer; Q6 replaced it with symbol widgets under each statement, so `FtmlPreview.tsx` is not touched. Design must still list a statement's symrefs (walk the statement JSON; `collectSymrefs` exists). |
| Blocking questions | none | Q1–Q15 resolved 2026-12-13. |

## Open questions

| # | Question | Status | Recommendation / resolution | Date |
| --- | --- | --- | --- | --- |
| Q1 | Who may use Review mode? | **resolved** | **Curator and Admin.** Extractors never see the toggle. | 2026-12-13 |
| Q2 | Triple storage shape | **resolved (direction)** | **Generic triple table** with `subject`, `predicate`, `object`, able to hold any future kind of triple. `TeachingPromise` is the diagram's fourth predicate, not a category: ignored for now. Column details in Q14. | 2026-12-13 |
| Q3 | Competency node and cognitive dimension | **resolved** | v1: the object is the **concept (symbol URI) directly**; no Competency node. Cognitive dimension (`cd`) is v2. | 2026-12-13 |
| Q4 | Classification target | **resolved** | **Only symbols are classified; definition blocks are not.** A triple's object is a symbol URI. A definition card is just the place where its declared symbol(s) are shown. | 2026-12-13 |
| Q5 | Unclassified concepts in Review mode | **resolved** | Use recommendation: no derivation. A symbol with no triple is "unclassified". Own definition cards whose symbols are all unclassified appear in an **Unclassified** group at the top; the three predicate sections are always shown, even when empty. | 2026-12-13 |
| Q6 | Where does the reviewer set a symbol's status? | **resolved** | A **list of symbol widgets at the bottom of each statement**: under Title / Inhalt / Lernziele (left panel) and at the bottom of each definition card (right panel). **One widget per symbol.** A widget shows the symbol's current status with respect to this module (none / main / anticipated / pre-req) and lets the reviewer update that predicate. This replaces the symref-hover idea; no change to the FTML viewer is needed. | 2026-12-13 |
| Q7 | Own vs. referenced symbols (worked example below). (a) Does a definition card get a widget for the symbol it declares? (b) Is a symbol that appears in several places one shared status? | **resolved** | (a) **Yes**, first widget on the card, labelled "declared here". (b) **Yes**, one triple, so all widgets for the same symbol agree. | 2026-12-13 |
| Q8 | Display of a symbol added via a widget that this module does not define | **resolved** | Use recommendation: symbol name from the URI, link to its source, muted "referenced, not owned by this module" label, **Remove** control (deletes the triple), no editing. | 2026-12-13 |
| Q9 | Duplicate modules in Review mode | **resolved** | Use recommendation: Review mode hidden on a duplicate (R-MOD-21). Its TeX follows the canonical. | 2026-12-13 |
| Q10 | Module TeX sections | **resolved** | Use recommendation: keep Main / Anticipated / Prerequisites sections, driven by the triples. Always present; concepts listed as symbol links (own and referenced); unclassified omitted. Definition TeX files unchanged. | 2026-12-13 |
| Q11 | Mode switch behaviour | **resolved** | Use recommendation: toggle at the top of the workspace; default **Extract** on every load (not persisted); Extract shows exactly today's flat list. Switching loses nothing. | 2026-12-13 |
| Q12 | Uncommitted earlier work | **resolved** | Use recommendation: delete its Prisma model/enum/migration, placement code and tests, derivation helper, and the fold-in edits to the canonical spec files plus its archive folder. Keep and adapt only reusable UI pieces and the TeX section builder; decided per file in Design. | 2026-12-13 |
| Q13 | Kinds dropped from the earlier change | **resolved** | Confirmed: "introduced in module X" / "known from module X" / "not in study program" are gone; three predicates only. | 2026-12-13 |
| Q14 | Generic table columns; can `moduleDescriptionId` be skipped (it is already the subject)? | **resolved** | Yes, **skipped**. Table `Triple`: `id`, `subject` (text), `predicate` (text), `object` (text), `updatedById`, timestamps; `@@unique([subject, predicate, object])`; indexes on `(subject, predicate)` and `object`. Subject for v1 = the module's FloDown document URI (`http://mathhub.info?a={futureRepo}&p={modulesFilePath}&d={moduleId}&l={language}`, fixed at creation); object = symbol URI. Predicate is text validated against an **allow-list in code** (v1: `hasMainConcept`, `hasAnticipatedConcept`, `hasPreReq`). **Consequence:** the subject is a URI string, not a foreign key, so the database no longer cascades. The serverFns that delete a module description, reset its semantics, or mark it duplicate MUST delete `Triple` rows whose subject is that module's URI, in the same transaction. A test must cover each of those three paths. | 2026-12-13 |
| Q15 | One predicate per symbol per module? | **resolved** | **No** second predicate: setting a status replaces the module's previous predicate for that symbol, enforced in the serverFn in one transaction. Status "none" deletes the triple. | 2026-12-13 |

### Q7 worked example (please read, then answer or accept)

Module **72096 "Analysis I"**. Its seeded text and definitions:

- **Inhalt:** "… Grenzwerte und **Stetigkeit** von Funktionen …" with symrefs to `Grenzwert` (a MathHub symbol; this module defines nothing named that) and `Stetigkeit` (declared by this module's own definition card D1).
- **Definition card D1** (extracted here, editable): "Eine Funktion ist *stetig*, wenn … Grenzwert …". It **declares** `Stetigkeit` and has symrefs to `Funktion` (MathHub) and `Grenzwert`.

Proposed Review-mode screen:

| Where | Widgets (one per symbol) |
| --- | --- |
| Left, under **Inhalt** | `Grenzwert` [none ▾], `Stetigkeit` [none ▾] |
| Right, bottom of **D1** | `Stetigkeit` (declared here) [none ▾], `Funktion` [none ▾], `Grenzwert` [none ▾] |

The reviewer sets `Stetigkeit` = main (from either place) and `Grenzwert` = pre-req (from either place). One triple each:

```
(module 72096, hasMainConcept, Stetigkeit)
(module 72096, hasPreReq,      Grenzwert)
```

Both widgets for the same symbol update together (Q7b). The right panel then shows:

| Section | Contents |
| --- | --- |
| Unclassified | none |
| Main concepts | card **D1** (editable, it declares `Stetigkeit`) |
| Anticipated lecture contents | empty (heading still shown) |
| Prerequisites | `Grenzwert`: read-only entry, "referenced, not owned by this module", **Remove** (deletes the triple). `Funktion` is not shown: no triple. |

Setting `Stetigkeit` back to none puts D1 back under **Unclassified**; it never deletes D1. A symbol that
D1 declares and that other text references is the same triple either way, so there is no duplicate.
The only thing I am unsure about is (a): whether D1's own card should show a widget for the symbol it
declares. Without it, there is no way to classify a definition, so I recommend yes.

## Options

**Triple storage (Q2)**

| Option | Product impact | Engineering cost | Risk | Recommendation |
| --- | --- | --- | --- | --- |
| A. Typed table `ModuleTeachingPromise` | Exactly three predicates; simple queries and export | Low | Low | Rejected by human (not generic) |
| B. Generic subject/predicate/object table `Triple` | Matches RDF/ULO shape; future predicates need no migration | Medium; uniqueness and exclusivity enforced in code (Q15) | Medium; mitigated by `@@unique`, allow-list, transaction | **Chosen** |
| C. Extend `ModuleDefinitionPlacement` | None | Low | Keyed by `floDownBlockId`; cannot hold referenced symbols | Not viable |

**Chosen approach:** B, generic triple table (human, 2026-12-13).

## v1 scope

- Mode toggle **Extract** / **Review** on `/module-description/<module_id>`; Review for Curator/Admin (Q1).
- Extract mode unchanged: flat list, no classification.
- Review mode: Unclassified + three predicate sections on the right; one **symbol widget** per symbol at the bottom of Title / Inhalt / Lernziele and of each definition card (status w.r.t. the module, update predicate); referenced (not owned) symbols appear read-only on the right with **Remove**.
- Generic table `Triple`; dedicated Curator/Admin serverFns (set status, remove); triples removed by code on module delete, reset, and mark-duplicate (Q14).
- Module TeX sections from the triples (Q10).

## Non-goals and v2

### Non-goals (not in this change)

- Competency node, cognitive dimension, competency-to-competency and LO-to-competency prerequisites; the `TeachingPromise` predicate.
- Symref hover buttons in the FTML viewer (replaced by symbol widgets, Q6).
- Module-to-module `requires` / `activation`.
- Coordinator role, assignment, approve/pending state, conflict history.
- Editing symref-added concepts; editing definition text from Review mode.
- "Known from module", "not in study program", study programs, catalog search for placement.
- PDF generation; `\inputref` expansion; RDF/triple-store export.

### v2 (separate FR later)

Competency + `cd`, module `requires`/`activation`, RDF export, coordinator role.

## PRD change decision

- [x] **PRD delta required (recommended)** — two modes, Review gate, classification, symref-added concepts, TeX sections; supersedes the unfolded R-MOD-33…40.
- [ ] **No PRD change**

**Human confirmation:** Abhishek Chugh, 2026-12-13.

## Accepted tradeoffs

N/A so far.

---

## Human decisions (required before Propose)

- [x] **Restatement** — outcome matches the request.
- [x] **Upstream audit** — pass; ADR alignment confirmed.
- [x] **Open questions** — all resolved 2026-12-13 (Q1–Q15).
- [x] **Approach** — Option B (generic triple table) chosen 2026-12-13.
- [x] **v1 scope** — slice approved.
- [x] **Non-goals / v2** — deferred work explicit.
- [x] **PRD change** — delta confirmed.
- [x] **Tradeoffs** — N/A.

**Lock it — sign-off**

```
Clarify approved: Abhishek Chugh — 2026-12-13
Propose may begin.
```
