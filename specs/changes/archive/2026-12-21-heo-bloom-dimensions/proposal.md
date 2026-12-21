# Proposal: HEO teaching promises with Bloom dimensions

Source: [locked Clarify](./clarify.md). PRD deltas target the [module descriptions PRD](../../../prds/domains/module-descriptions.md).

## Intent and scope

Curators and Admins assign Bloom dimensions alongside each module concept classification, and
the HEO download expresses those assignments in the same pair shape MathHub uses.

## PRD delta

- **Amend R-MOD-35:** WHILE a concept is classified in Review, the system MUST show its status
  icon to the left of its name and its selected Bloom icons to the right. WHEN the reviewer opens
  the classification dropdown, the system MUST present six Bloom buttons in a separate row,
  individually selectable for classified concepts, with labels on hover and accessible control
  names. All widgets for the same concept in the same module MUST reflect the same selection.
- **Amend R-MOD-36:** WHEN a reviewer first classifies a concept, the system MUST select Remember.
  WHEN changing category, it MUST preserve selected dimensions. WHILE classified, each concept
  MUST have exactly one category in that module and at least one selected dimension. WHEN the
  classification is cleared, the system MUST clear all its dimensions.
- **R-MOD-42:** WHEN a Curator or Admin downloads HEO RDF, the system MUST represent each
  classified concept–dimension pair as a MathHub-compatible blank node, and MUST link the
  teaching promise to every Main or Anticipated pair and no Prerequisite pair. The export
  MUST NOT emit the old boolean teaching promise.

Existing authorization, eligibility, lifecycle cleanup, Review grouping, and TeX behavior
remain in force. V2 allows differing categories by concept–dimension pair; no independent
teaching-promise editor, MathHub write, or legacy data conversion in v1.

## Audit and decisions

The [source record](./clarify.md) documents the upstream audit and Q1–Q4: store the full
pair graph, derive the teaching promise on export, operator clears legacy rows, and Remember
is the default with at least one dimension required.

Upstream review delegated by Abhishek Chugh on 2026-12-21.
