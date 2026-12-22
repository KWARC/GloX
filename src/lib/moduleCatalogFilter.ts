/**
 * Shared catalog-search filter shapes: the study-program facet built from `hierarchy.json`
 * (subject areas grouped under their faculty) and the catalog result limit.
 *
 * A **study program** here is the hierarchy `subjectArea` the catalog search table already shows
 * beneath a module title. It is not the per-module JSON `programs` list (`rootUnitId` entries).
 */

/** Upper bound on catalog search / browse results, shared by the server query and the UI notice. */
export const MODULE_SEARCH_RESULT_LIMIT = 50;

export type SubjectAreaFacet = {
  /** Null only for a subject area whose hierarchy entry has no faculty. */
  faculty: string | null;
  subjectAreas: string[];
};

export type SubjectAreaFacetSource = {
  faculty: string | null;
  subjectArea: string | null;
};

/** Mantine combobox data: a labeled group per faculty, plain items for faculty-less programs. */
export type SubjectAreaComboboxData = string | { group: string; items: string[] };

function compareStrings(a: string, b: string): number {
  return a.localeCompare(b);
}

/** Faculties first, then subject areas; programs without a faculty sort last. */
function compareFaculties(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return compareStrings(a, b);
}

/**
 * Builds the study-program facet from hierarchy entries. Blank or missing subject areas are
 * skipped (no invented labels); each subject area appears once even if several entries repeat it.
 */
export function buildSubjectAreaFacets(
  entries: readonly SubjectAreaFacetSource[],
): SubjectAreaFacet[] {
  const byFaculty = new Map<string | null, Set<string>>();
  for (const entry of entries) {
    const subjectArea = entry.subjectArea?.trim();
    if (!subjectArea) continue;
    const faculty = entry.faculty?.trim() || null;
    const bucket = byFaculty.get(faculty) ?? new Set<string>();
    bucket.add(subjectArea);
    byFaculty.set(faculty, bucket);
  }

  return [...byFaculty.entries()]
    .sort(([a], [b]) => compareFaculties(a, b))
    .map(([faculty, areas]) => ({
      faculty,
      subjectAreas: [...areas].sort(compareStrings),
    }));
}

/** Drops blanks and duplicates, then sorts, so the selected set stays stable in query keys. */
export function normalizeSubjectAreaSelection(
  values: readonly string[],
): string[] {
  const trimmed = values.map((value) => value.trim()).filter(Boolean);
  return [...new Set(trimmed)].sort(compareStrings);
}

/** Flattens facets into dropdown data, skipping a subject area already listed under another faculty. */
export function toSubjectAreaComboboxData(
  facets: readonly SubjectAreaFacet[],
): SubjectAreaComboboxData[] {
  const data: SubjectAreaComboboxData[] = [];
  const seen = new Set<string>();

  for (const facet of facets) {
    const items = facet.subjectAreas.filter((area) => {
      if (seen.has(area)) return false;
      seen.add(area);
      return true;
    });
    if (items.length === 0) continue;

    if (facet.faculty) {
      data.push({ group: facet.faculty, items });
    } else {
      data.push(...items);
    }
  }

  return data;
}
