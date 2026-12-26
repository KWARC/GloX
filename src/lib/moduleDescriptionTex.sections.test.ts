import { describe, expect, it } from "vitest";
import {
  buildModuleDescriptionStatement,
  composeModuleTexInputForExport,
  plannedTexZipFileNames,
  type GenerateModuleTexInput,
} from "@/lib/moduleDescriptionTex";
import type { ModuleTeachingConcepts } from "@/lib/moduleTeachingPromise";
import type { FloDownStatement } from "@/types/floDown.types";

function paragraph(text: string): FloDownStatement {
  return { type: "paragraph", content: [text] };
}

const STETIGKEIT = "http://mathhub.info?a=a&p=defs&d=s&l=de&s=Stetigkeit";
const GRENZWERT = "http://mathhub.info?a=x&p=y&m=m&s=Grenzwert";

const EMPTY: ModuleTeachingConcepts = { teachingPromise: [], otherCompetency: [], prereq: [] };

const concepts: ModuleTeachingConcepts = {
  teachingPromise: [{ uri: STETIGKEIT, label: "Stetigkeit" }],
  otherCompetency: [],
  prereq: [{ uri: GRENZWERT, label: "Grenzwert" }],
};

function baseInput(
  overrides: Partial<GenerateModuleTexInput> = {},
): GenerateModuleTexInput {
  return {
    moduleId: "72096",
    language: "de",
    titleStatement: paragraph("Analysis I"),
    inhaltStatement: paragraph("inhalt text"),
    lernzieleStatement: paragraph("lernziele text"),
    futureRepo: "courses/FAU/module-descriptions",
    modulesFilePath: "modules",
    definitionBlocks: [
      {
        id: "d1",
        statement: paragraph("def one"),
        declaredSymbols: [],
        futureRepo: "courses/FAU/module-descriptions",
        filePath: "defs",
        fileName: "stetigkeit",
        language: "de",
      },
    ],
    ...overrides,
  };
}

type Node = { type?: string; level?: string; content?: unknown[]; uri?: string };

function nodes(statement: FloDownStatement): Node[] {
  // The builder returns the top-level block array itself.
  return statement as unknown as Node[];
}

function headings(statement: FloDownStatement): string[] {
  return nodes(statement)
    .filter((n) => n.type === "heading")
    .map((n) => String((n.content ?? [])[0]));
}

/** Content nodes between a heading and the next heading. */
function under(statement: FloDownStatement, heading: string): Node[] {
  const all = nodes(statement);
  const start = all.findIndex(
    (n) => n.type === "heading" && (n.content ?? [])[0] === heading,
  );
  expect(start, `heading ${heading}`).toBeGreaterThanOrEqual(0);
  const rest = all.slice(start + 1);
  const end = rest.findIndex((n) => n.type === "heading");
  return end === -1 ? rest : rest.slice(0, end);
}

describe("module TeX sections (S-MOD-40, R-MOD-40)", () => {
  it("appends Teaching promises / Other competencies / Prerequisites after the existing three sections", () => {
    const statement = buildModuleDescriptionStatement(baseInput({ concepts }));
    expect(headings(statement)).toEqual([
      "Title",
      "Inhalt",
      "Lernziele und Kompetenzen",
      "Teaching promises",
      "Other competencies",
      "Prerequisites",
    ]);
  });

  it("always shows all three sections, even without concepts", () => {
    for (const input of [baseInput(), baseInput({ concepts: EMPTY })]) {
      const statement = buildModuleDescriptionStatement(input);
      expect(headings(statement).slice(3)).toEqual([
        "Teaching promises",
        "Other competencies",
        "Prerequisites",
      ]);
      expect(under(statement, "Teaching promises")).toEqual([]);
      expect(under(statement, "Prerequisites")).toEqual([]);
    }
  });

  it("lists each concept as a symbol link under its section", () => {
    const statement = buildModuleDescriptionStatement(baseInput({ concepts }));
    const promised = under(statement, "Teaching promises");
    expect(promised).toHaveLength(1);
    expect(promised[0]).toEqual({
      type: "paragraph",
      content: [{ type: "symref", uri: STETIGKEIT, content: ["Stetigkeit"] }],
    });
    expect(under(statement, "Other competencies")).toEqual([]);
    const prereq = under(statement, "Prerequisites");
    expect(JSON.stringify(prereq)).toContain(GRENZWERT);
  });

  it("keeps the module statement content and the definition file list unchanged", () => {
    const statement = buildModuleDescriptionStatement(baseInput({ concepts }));
    const serialized = JSON.stringify(statement);
    expect(serialized).toContain("inhalt text");
    expect(serialized).toContain("lernziele text");
    // Definition files are not affected by concepts.
    const names = plannedTexZipFileNames([baseInput({ concepts })]);
    expect(names).toEqual(plannedTexZipFileNames([baseInput()]));
    expect(names).toContain("stetigkeit.de.tex");
  });
});

describe("duplicates follow the canonical (S-MOD-41, R-MOD-41)", () => {
  it("takes the three sections from the canonical and keeps the alias Title and no definition files", () => {
    const composed = composeModuleTexInputForExport(
      baseInput({
        moduleId: "62083",
        titleStatement: paragraph("Alias title"),
        duplicateOfModuleId: "72096",
        concepts: EMPTY,
      }),
      {
        inhaltStatement: paragraph("canonical inhalt"),
        lernzieleStatement: paragraph("canonical lernziele"),
        concepts,
      },
    );

    expect(composed.definitionBlocks).toEqual([]);
    expect(composed.moduleId).toBe("62083");
    const statement = buildModuleDescriptionStatement(composed);
    const serialized = JSON.stringify(statement);
    expect(serialized).toContain("Alias title");
    expect(serialized).toContain("canonical inhalt");
    expect(JSON.stringify(under(statement, "Teaching promises"))).toContain(STETIGKEIT);
    expect(JSON.stringify(under(statement, "Prerequisites"))).toContain(GRENZWERT);
  });

  it("MUST NOT use the duplicate's own concepts when the canonical has none", () => {
    const composed = composeModuleTexInputForExport(
      baseInput({ duplicateOfModuleId: "72096", concepts }),
      {
        inhaltStatement: paragraph("canonical inhalt"),
        lernzieleStatement: paragraph("canonical lernziele"),
      },
    );
    const statement = buildModuleDescriptionStatement(composed);
    expect(under(statement, "Teaching promises")).toEqual([]);
    expect(under(statement, "Prerequisites")).toEqual([]);
  });
});
