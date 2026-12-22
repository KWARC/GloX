import { describe, expect, it } from "vitest";
import {
  buildSubjectAreaFacets,
  normalizeSubjectAreaSelection,
  toSubjectAreaComboboxData,
} from "./moduleCatalogFilter";

describe("buildSubjectAreaFacets", () => {
  it("groups subject areas under their faculty, sorted (S-MOD-43)", () => {
    expect(
      buildSubjectAreaFacets([
        { faculty: "Technische Fakultät", subjectArea: "Optics" },
        { faculty: "Medizinische Fakultät", subjectArea: "Logopädie" },
        { faculty: "Technische Fakultät", subjectArea: "Materials" },
      ]),
    ).toEqual([
      { faculty: "Medizinische Fakultät", subjectAreas: ["Logopädie"] },
      {
        faculty: "Technische Fakultät",
        subjectAreas: ["Materials", "Optics"],
      },
    ]);
  });

  it("lists a subject area once when several modules share it (S-MOD-43)", () => {
    const facets = buildSubjectAreaFacets([
      { faculty: "Technische Fakultät", subjectArea: "Materials" },
      { faculty: "Technische Fakultät", subjectArea: "Materials" },
    ]);
    expect(facets).toEqual([
      { faculty: "Technische Fakultät", subjectAreas: ["Materials"] },
    ]);
  });

  it("skips modules without a subject area and invents no label (S-MOD-43, S-MOD-18)", () => {
    const facets = buildSubjectAreaFacets([
      { faculty: null, subjectArea: null },
      { faculty: "Technische Fakultät", subjectArea: null },
      { faculty: "Technische Fakultät", subjectArea: "   " },
    ]);
    expect(facets).toEqual([]);
    expect(JSON.stringify(facets)).not.toMatch(/Unclassified/i);
  });

  it("keeps a subject area that has no faculty in a null-faculty group (S-MOD-43)", () => {
    expect(
      buildSubjectAreaFacets([
        { faculty: null, subjectArea: "Lehramt" },
        { faculty: "Technische Fakultät", subjectArea: "Materials" },
      ]),
    ).toEqual([
      { faculty: "Technische Fakultät", subjectAreas: ["Materials"] },
      { faculty: null, subjectAreas: ["Lehramt"] },
    ]);
  });
});

describe("toSubjectAreaComboboxData", () => {
  it("emits one labeled group per faculty (S-MOD-43)", () => {
    expect(
      toSubjectAreaComboboxData([
        { faculty: "Technische Fakultät", subjectAreas: ["Materials"] },
        { faculty: null, subjectAreas: ["Lehramt"] },
      ]),
    ).toEqual([
      { group: "Technische Fakultät", items: ["Materials"] },
      "Lehramt",
    ]);
  });

  it("lists a duplicated subject area under the first faculty only (S-MOD-43)", () => {
    expect(
      toSubjectAreaComboboxData([
        { faculty: "A", subjectAreas: ["Shared", "Only A"] },
        { faculty: "B", subjectAreas: ["Shared"] },
      ]),
    ).toEqual([{ group: "A", items: ["Shared", "Only A"] }]);
  });
});

describe("normalizeSubjectAreaSelection", () => {
  it("trims, de-duplicates, and sorts so query keys stay stable (S-MOD-43)", () => {
    expect(
      normalizeSubjectAreaSelection([" Optics", "Materials", "Optics", "  "]),
    ).toEqual(["Materials", "Optics"]);
  });
});
