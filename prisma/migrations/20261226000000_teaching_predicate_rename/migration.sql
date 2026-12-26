-- Rename the two teaching predicates. The prerequisite predicate `hasPreReq` is unchanged.
-- Predicate values are plain text, so this is a data-only migration with no DDL. Both statements
-- are idempotent: running them by hand before deploy and again here is harmless.

UPDATE "Triple"
SET "predicate" = 'teachingPromise', "updatedAt" = now()
WHERE "predicate" = 'hasMainConcept';

UPDATE "Triple"
SET "predicate" = 'otherCompetency', "updatedAt" = now()
WHERE "predicate" = 'hasAnticipatedConcept';
