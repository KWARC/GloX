import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getModuleSearchEntry,
  listSubjectAreaFacets,
  moduleIdsForSubjectAreas,
  normalizeModuleCatalogJson,
  normalizeOrganizations,
  normalizePrograms,
  resetModuleCatalogForTests,
  searchModules,
  type ModuleCatalogJson,
} from "./moduleCatalog";

const catalogSearchFixtureDir = path.join(
  import.meta.dirname,
  "__fixtures__",
  "catalog-search",
);

describe("normalizeOrganizations", () => {
  it("drops null entries used by unclassified catalog modules", () => {
    expect(normalizeOrganizations([null])).toEqual([]);
  });

  it("keeps rows that have faculty or subject area", () => {
    expect(
      normalizeOrganizations([
        { faculty: "Medizinische Fakultät", subjectArea: "Logopädie" },
        { faculty: "Phil", subjectArea: null },
      ]),
    ).toEqual([
      { faculty: "Medizinische Fakultät", subjectArea: "Logopädie" },
      { faculty: "Phil", subjectArea: null },
    ]);
  });
});

describe("normalizePrograms", () => {
  it("drops null entries and rows without a root unit", () => {
    expect(
      normalizePrograms([
        null,
        { ancestorChain: ["Staatsexamen"] },
        { rootUnitId: "5572", ancestorChain: ["Staatsexamen", "Gesamtkonto"] },
      ]),
    ).toEqual([
      {
        rootUnitId: "5572",
        ancestorChain: ["Staatsexamen", "Gesamtkonto"],
        category: undefined,
      },
    ]);
  });
});

describe("normalizeModuleCatalogJson", () => {
  it("normalizes sparse 58903-style catalog JSON", () => {
    const json = {
      moduleId: "58903",
      title: "Wissenschaftliches Arbeiten",
      descriptionSections: { Inhalt: "text" },
      organizations: [null],
      programs: [{ rootUnitId: "5572" }],
    } as unknown as ModuleCatalogJson;

    expect(normalizeModuleCatalogJson(json).organizations).toEqual([]);
    expect(normalizeModuleCatalogJson(json).programs).toEqual([
      { rootUnitId: "5572", ancestorChain: undefined, category: undefined },
    ]);
  });
});

describe("searchModules hierarchy faculty and subject area", () => {
  const previousModulesDir = process.env.MODULES_DIR;

  beforeEach(() => {
    process.env.MODULES_DIR = catalogSearchFixtureDir;
    resetModuleCatalogForTests();
  });

  afterEach(() => {
    if (previousModulesDir === undefined) {
      delete process.env.MODULES_DIR;
    } else {
      process.env.MODULES_DIR = previousModulesDir;
    }
    resetModuleCatalogForTests();
  });

  it("returns faculty and subjectArea from hierarchy.json (S-MOD-16)", async () => {
    const results = await searchModules("Gamma");
    expect(results).toEqual([
      {
        moduleId: "m3",
        elementnr: "26002",
        title: "Gamma Course",
        faculty: "Medizinische Fakultät",
        subjectArea: "Logopädie",
        missing: false,
      },
    ]);
  });

  it("uses null when hierarchy omits org fields and does not invent Unclassified (S-MOD-18)", async () => {
    const results = await searchModules("Delta");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      moduleId: "m4",
      elementnr: null,
      title: "Delta Course",
      faculty: null,
      subjectArea: null,
      missing: true,
    });
    expect(JSON.stringify(results[0])).not.toMatch(/Unclassified/i);
  });

  it("orders by faculty, then subjectArea, then title, then moduleId (S-MOD-17)", async () => {
    const results = await searchModules("Course");
    expect(results.map((row) => row.moduleId)).toEqual([
      "m4",
      "m3",
      "m1",
      "m5",
      "m2",
    ]);
  });

  it("treats absent org as empty for sort without a German locale (S-MOD-17)", async () => {
    const results = await searchModules("Course");
    const first = results[0];
    expect(first?.moduleId).toBe("m4");
    expect(first?.faculty).toBeNull();
    expect(first?.subjectArea).toBeNull();
  });

  it("matches numeric queries by elementnr prefix (S-MOD-31)", async () => {
    const results = await searchModules("26002");
    expect(results.map((row) => row.moduleId)).toEqual(["m3"]);
  });

  it("matches numeric queries by moduleId prefix when elementnr differs (S-MOD-31)", async () => {
    const results = await searchModules("424");
    expect(results.map((row) => row.moduleId)).toEqual(["42438"]);
  });

  it("matches elementnr when moduleId does not share the numeric prefix (S-MOD-31)", async () => {
    const results = await searchModules("888");
    expect(results.map((row) => row.moduleId)).toEqual(["m-element"]);
  });

  it("still matches modules without elementnr by title (S-MOD-31)", async () => {
    const results = await searchModules("Delta");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      moduleId: "m4",
      elementnr: null,
      title: "Delta Course",
    });
  });

  it("returns nothing when neither a query nor a study program is set (S-MOD-43)", async () => {
    expect(await searchModules("")).toEqual([]);
    expect(await searchModules("   ")).toEqual([]);
  });

  it("browses a study program when the query is empty (S-MOD-43)", async () => {
    const results = await searchModules("", 50, ["Materials"]);
    expect(results.map((row) => row.moduleId)).toEqual([
      "m1",
      "m5",
      "m-element",
    ]);
  });

  it("narrows query matches to the selected study programs (S-MOD-43)", async () => {
    const results = await searchModules("Course", 50, ["Logopädie"]);
    expect(results.map((row) => row.moduleId)).toEqual(["m3"]);
  });

  it("unions several selected study programs (S-MOD-43)", async () => {
    const results = await searchModules("Course", 50, ["Logopädie", "Optics"]);
    expect(results.map((row) => row.moduleId)).toEqual(["m3", "m2"]);
  });

  it("excludes modules whose hierarchy entry has no subject area (S-MOD-43)", async () => {
    const results = await searchModules("Delta", 50, ["Materials"]);
    expect(results).toEqual([]);
  });

  it("ignores blank and duplicate study program values (S-MOD-43)", async () => {
    const results = await searchModules("Course", 50, [" Materials ", "", "Materials"]);
    expect(results.map((row) => row.moduleId)).toEqual(["m1", "m5"]);
  });

  it("still applies the result limit when browsing a program (S-MOD-43)", async () => {
    const results = await searchModules("", 2, ["Materials"]);
    expect(results.map((row) => row.moduleId)).toEqual(["m1", "m5"]);
  });
});

describe("listSubjectAreaFacets", () => {
  const previousModulesDir = process.env.MODULES_DIR;

  beforeEach(() => {
    process.env.MODULES_DIR = catalogSearchFixtureDir;
    resetModuleCatalogForTests();
  });

  afterEach(() => {
    if (previousModulesDir === undefined) {
      delete process.env.MODULES_DIR;
    } else {
      process.env.MODULES_DIR = previousModulesDir;
    }
    resetModuleCatalogForTests();
  });

  it("groups hierarchy subject areas by faculty (S-MOD-43)", async () => {
    expect(await listSubjectAreaFacets()).toEqual([
      {
        faculty: "Medizinische Fakultät",
        subjectAreas: ["Logopädie"],
      },
      {
        faculty: "Naturwissenschaftliche Fakultät",
        subjectAreas: ["Mathematik", "Technomathematik"],
      },
      {
        faculty: "Technische Fakultät",
        subjectAreas: ["Materials", "Optics"],
      },
    ]);
  });
});

describe("moduleIdsForSubjectAreas", () => {
  const previousModulesDir = process.env.MODULES_DIR;

  beforeEach(() => {
    process.env.MODULES_DIR = catalogSearchFixtureDir;
    resetModuleCatalogForTests();
  });

  afterEach(() => {
    if (previousModulesDir === undefined) {
      delete process.env.MODULES_DIR;
    } else {
      process.env.MODULES_DIR = previousModulesDir;
    }
    resetModuleCatalogForTests();
  });

  it("resolves a study program to its module ids for the Modules list (S-MOD-44)", async () => {
    const ids = await moduleIdsForSubjectAreas(["Materials"]);
    expect(ids.sort()).toEqual(["m-element", "m1", "m5"]);
  });

  it("unions several study programs (S-MOD-44)", async () => {
    const ids = await moduleIdsForSubjectAreas(["Logopädie", "Optics"]);
    expect(ids.sort()).toEqual(["m2", "m3", "m3-json"]);
  });

  it("returns no ids for an empty selection so no predicate is added (S-MOD-44)", async () => {
    expect(await moduleIdsForSubjectAreas([])).toEqual([]);
    expect(await moduleIdsForSubjectAreas(["   "])).toEqual([]);
  });

  it("never resolves modules without a hierarchy subject area (S-MOD-44)", async () => {
    const ids = await moduleIdsForSubjectAreas(["Materials"]);
    expect(ids).not.toContain("m4");
  });

  it("returns no ids for an unknown study program (S-MOD-44)", async () => {
    expect(await moduleIdsForSubjectAreas(["No Such Program"])).toEqual([]);
  });
});

describe("getModuleSearchEntry hierarchy faculty and subject area", () => {
  const previousModulesDir = process.env.MODULES_DIR;

  beforeEach(() => {
    process.env.MODULES_DIR = catalogSearchFixtureDir;
    resetModuleCatalogForTests();
  });

  afterEach(() => {
    if (previousModulesDir === undefined) {
      delete process.env.MODULES_DIR;
    } else {
      process.env.MODULES_DIR = previousModulesDir;
    }
    resetModuleCatalogForTests();
  });

  it("returns hierarchy faculty and subjectArea (S-MOD-25)", async () => {
    const entry = await getModuleSearchEntry("m3");
    expect(entry).toMatchObject({
      moduleId: "m3",
      title: "Gamma Course",
      faculty: "Medizinische Fakultät",
      subjectArea: "Logopädie",
    });
  });

  it("uses null when hierarchy omits org fields and does not invent Unclassified (S-MOD-18)", async () => {
    const entry = await getModuleSearchEntry("m4");
    expect(entry).toMatchObject({
      moduleId: "m4",
      faculty: null,
      subjectArea: null,
      missing: true,
    });
    expect(JSON.stringify(entry)).not.toMatch(/Unclassified/i);
  });

  it("prefers hierarchy org over per-module JSON organizations (S-MOD-18)", async () => {
    const entry = await getModuleSearchEntry("m3-json");
    expect(entry).toMatchObject({
      moduleId: "m3-json",
      title: "Org source fixture JSON title",
      faculty: "Medizinische Fakultät",
      subjectArea: "Logopädie",
    });
    expect(entry?.faculty).not.toBe("JSON Faculty");
  });
});
