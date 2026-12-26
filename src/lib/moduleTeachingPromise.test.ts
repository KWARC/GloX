import { describe, expect, it } from "vitest";
import {
  blockSymbols,
  buildReviewPanel,
  buildTeachingConcepts,
  isTeachingPredicate,
  moduleSubjectUri,
  moduleSymbolUris,
  statementSymbols,
  statusBySymbol,
  symbolLabelFromUri,
  symbolNameFromUri,
  TEACHING_PREDICATES,
} from "@/lib/moduleTeachingPromise";
import { documentUriFromGlox } from "@/lib/flodownUris";
import type { FloDownStatement } from "@/types/floDown.types";

const GRENZWERT = "http://mathhub.info?a=x&p=y&m=m&s=Grenzwert";
const FUNKTION = "http://mathhub.info?a=x&p=y&m=m&s=Funktion";
const STETIGKEIT = "http://mathhub.info?a=a&p=defs&d=stetigkeit&l=de&s=Stetigkeit";

function para(...content: unknown[]): FloDownStatement {
  return { type: "paragraph", content } as unknown as FloDownStatement;
}

function symref(uri: string, text: string) {
  return { type: "symref", uri, content: [text] };
}

function definiendum(uri: string, text: string) {
  return { type: "definiendum", uri, symdecl: true, content: [text] };
}

function definition(...inline: unknown[]): FloDownStatement {
  return {
    type: "definition",
    for_symbols: [],
    content: [{ type: "paragraph", content: inline }],
  } as unknown as FloDownStatement;
}

/** D1 declares Stetigkeit and references Funktion and Grenzwert. */
const d1 = {
  id: "d1",
  fileName: "stetigkeit",
  statement: definition(
    "Eine ",
    symref(FUNKTION, "Funktion"),
    " ist ",
    definiendum(STETIGKEIT, "stetig"),
    ", wenn der ",
    symref(GRENZWERT, "Grenzwert"),
    " existiert.",
  ),
  declaredSymbols: [STETIGKEIT],
  declaredSymbolsInfo: [{ symbolName: "Stetigkeit", symbolUri: STETIGKEIT }],
};

const d2 = {
  id: "d2",
  fileName: "folge",
  statement: definition("Eine Folge ist eine Abbildung."),
  declaredSymbols: [] as string[],
  declaredSymbolsInfo: [] as unknown[],
};

const inhalt = para(
  "Grenzwerte und ",
  symref(STETIGKEIT, "Stetigkeit"),
  " von ",
  symref(GRENZWERT, "Grenzwert"),
);

describe("predicates and subject (S-MOD-34)", () => {
  it("allow-lists exactly the three teaching predicates", () => {
    expect(TEACHING_PREDICATES).toEqual({
      teachingPromise: "teachingPromise",
      otherCompetency: "otherCompetency",
      prereq: "hasPreReq",
    });
    expect(isTeachingPredicate("teachingPromise")).toBe(true);
    expect(isTeachingPredicate("hasPreReq")).toBe(true);
    expect(isTeachingPredicate("TeachingPromise")).toBe(false);
    expect(isTeachingPredicate("")).toBe(false);
  });

  it("builds the subject as the module's FloDown document URI", () => {
    const params = {
      futureRepo: "courses/FAU/module-descriptions",
      modulesFilePath: "modules",
      moduleId: "72096",
      language: "de",
    };
    expect(moduleSubjectUri(params)).toBe(
      documentUriFromGlox({
        futureRepo: params.futureRepo,
        filePath: params.modulesFilePath,
        fileName: params.moduleId,
        language: params.language,
      }),
    );
    expect(moduleSubjectUri(params)).toContain("d=72096");
  });

  it("reads a symbol label from the URI, falling back to the whole string", () => {
    expect(symbolLabelFromUri(GRENZWERT)).toBe("Grenzwert");
    expect(symbolLabelFromUri("not a url")).toBe("not a url");
  });
});

describe("statementSymbols / blockSymbols (S-MOD-37)", () => {
  it("lists unique symref and definiendum URIs with the first text as label", () => {
    const symbols = statementSymbols(
      para(
        symref(GRENZWERT, "Grenzwert"),
        " ",
        symref(GRENZWERT, "Limes"),
        " ",
        definiendum(STETIGKEIT, "stetig"),
      ),
    );
    expect(symbols).toEqual([
      { uri: GRENZWERT, label: "Grenzwert" },
      { uri: STETIGKEIT, label: "stetig" },
    ]);
  });

  it("lists the declared symbol first, flagged, then the other symbols without duplicates", () => {
    const symbols = blockSymbols(d1);
    expect(symbols.map((s) => [s.uri, s.declaredHere])).toEqual([
      [STETIGKEIT, true],
      [FUNKTION, false],
      [GRENZWERT, false],
    ]);
    expect(symbols[0].label).toBe("Stetigkeit");
  });

  it("returns only referenced symbols for a block that declares nothing", () => {
    expect(blockSymbols(d2)).toEqual([]);
  });

  it("collects every symbol the module declares or uses", () => {
    const uris = moduleSymbolUris({
      statements: [para("x"), inhalt, para("y")],
      blocks: [d1, d2],
    });
    expect([...uris].sort()).toEqual([FUNKTION, GRENZWERT, STETIGKEIT].sort());
  });
});

describe("statusBySymbol", () => {
  it("maps predicates to statuses and ignores unknown predicates", () => {
    const map = statusBySymbol([
      { predicate: "teachingPromise", object: STETIGKEIT },
      { predicate: "hasPreReq", object: GRENZWERT },
      { predicate: "somethingElse", object: FUNKTION },
    ]);
    expect(map.get(STETIGKEIT)).toBe("teachingPromise");
    expect(map.get(GRENZWERT)).toBe("prereq");
    expect(map.has(FUNKTION)).toBe(false);
  });
});

function ownIds(entries: { kind: string; block?: { id: string } }[]): string[] {
  return entries.flatMap((entry) => (entry.kind === "own" ? [entry.block!.id] : []));
}

describe("buildReviewPanel (S-MOD-37, R-MOD-37)", () => {
  const statements = [para("Analysis I"), inhalt, para("Ziele")];

  it("always returns the four groups, even when empty", () => {
    const panel = buildReviewPanel({ blocks: [], triples: [], statements: [para("Analysis I")] });
    expect(panel).toEqual({
      unclassified: [],
      teachingPromise: [],
      otherCompetency: [],
      prereq: [],
    });
  });

  it("puts a block with no classified symbol under unclassified (no derivation)", () => {
    const panel = buildReviewPanel({ blocks: [d1, d2], triples: [], statements });
    expect(ownIds(panel.unclassified)).toEqual(["d1", "d2"]);
    expect(panel.teachingPromise).toEqual([]);
    expect(panel.prereq).toEqual([]);
  });

  it("places a block in the group of its declared symbol's status", () => {
    const panel = buildReviewPanel({
      blocks: [d1, d2],
      triples: [{ predicate: "teachingPromise", object: STETIGKEIT }],
      statements,
    });
    expect(panel.teachingPromise).toEqual([{ kind: "own", block: d1 }]);
    expect(ownIds(panel.unclassified)).toEqual(["d2"]);
  });

  it("does NOT classify a block by a symbol it only references", () => {
    const panel = buildReviewPanel({
      blocks: [d1],
      triples: [{ predicate: "hasPreReq", object: GRENZWERT }],
      statements,
    });
    // d1 references Grenzwert but declares only Stetigkeit: still unclassified.
    expect(ownIds(panel.unclassified)).toEqual(["d1"]);
    expect(panel.prereq).toEqual([
      { kind: "referenced", uri: GRENZWERT, label: "Grenzwert" },
    ]);
  });

  it("uses the first declared symbol that has a status when a block declares several", () => {
    const multi = {
      ...d1,
      declaredSymbols: [STETIGKEIT, "http://x?s=Zwei"],
      declaredSymbolsInfo: [
        { symbolName: "Stetigkeit", symbolUri: STETIGKEIT },
        { symbolName: "Zwei", symbolUri: "http://x?s=Zwei" },
      ],
    };
    const panel = buildReviewPanel({
      blocks: [multi],
      triples: [{ predicate: "hasPreReq", object: "http://x?s=Zwei" }],
      statements,
    });
    expect(panel.prereq).toEqual([{ kind: "own", block: multi }]);
  });

  it("keeps a referenced entry out of the own cards and sorts referenced entries by label", () => {
    const panel = buildReviewPanel({
      blocks: [d1],
      triples: [
        { predicate: "hasPreReq", object: GRENZWERT },
        { predicate: "hasPreReq", object: FUNKTION },
        { predicate: "teachingPromise", object: STETIGKEIT },
      ],
      statements,
    });
    expect(panel.teachingPromise).toEqual([{ kind: "own", block: d1 }]);
    expect(panel.prereq.map((e) => (e.kind === "referenced" ? e.label : "own"))).toEqual([
      "Funktion",
      "Grenzwert",
    ]);
  });

  it("shows a mixed concept in each assigned group without duplicating its definition", () => {
    const triples = [
      { predicate: "hasPreReq", object: STETIGKEIT, dimensions: ["remember"] as const },
      { predicate: "teachingPromise", object: STETIGKEIT, dimensions: ["create", "apply"] as const },
      { predicate: "hasPreReq", object: GRENZWERT, dimensions: ["understand"] as const },
      { predicate: "otherCompetency", object: GRENZWERT, dimensions: ["apply"] as const },
    ];
    const input = { blocks: [d1], triples, statements };
    const panel = buildReviewPanel(input);
    expect(panel.teachingPromise).toEqual([{ kind: "own", block: d1 }]);
    expect(panel.otherCompetency).toEqual([{ kind: "referenced", uri: GRENZWERT, label: "Grenzwert" }]);
    expect(panel.prereq).toEqual([
      { kind: "compact", status: "prereq", uri: GRENZWERT, label: "Grenzwert" },
      { kind: "compact", status: "prereq", uri: STETIGKEIT, label: "Stetigkeit" },
    ]);
    expect(buildTeachingConcepts(input)).toEqual({
      teachingPromise: [{ uri: STETIGKEIT, label: "Stetigkeit" }],
      otherCompetency: [{ uri: GRENZWERT, label: "Grenzwert" }],
      prereq: [{ uri: STETIGKEIT, label: "Stetigkeit" }, { uri: GRENZWERT, label: "Grenzwert" }],
    });
  });
});

describe("buildTeachingConcepts (S-MOD-37, R-MOD-40)", () => {
  const statements = [para("t"), inhalt, para("l")];

  it("returns three empty lists when nothing is classified", () => {
    expect(buildTeachingConcepts({ blocks: [d1], triples: [], statements })).toEqual({
      teachingPromise: [],
      otherCompetency: [],
      prereq: [],
    });
  });

  it("lists own symbols first (declared name), then referenced by label; omits unclassified", () => {
    const concepts = buildTeachingConcepts({
      blocks: [d1],
      triples: [
        { predicate: "hasPreReq", object: GRENZWERT },
        { predicate: "hasPreReq", object: STETIGKEIT },
        { predicate: "otherCompetency", object: FUNKTION },
      ],
      statements,
    });
    expect(concepts.teachingPromise).toEqual([]);
    expect(concepts.otherCompetency).toEqual([{ uri: FUNKTION, label: "Funktion" }]);
    expect(concepts.prereq).toEqual([
      { uri: STETIGKEIT, label: "Stetigkeit" },
      { uri: GRENZWERT, label: "Grenzwert" },
    ]);
    const all = JSON.stringify(concepts);
    expect(all).not.toContain("d2");
  });

  it("falls back to the URI's symbol segment when no text names the symbol", () => {
    const concepts = buildTeachingConcepts({
      blocks: [],
      triples: [{ predicate: "teachingPromise", object: "http://mathhub.info?s=Ableitung" }],
      statements: [para("nothing")],
    });
    expect(concepts.teachingPromise).toEqual([
      { uri: "http://mathhub.info?s=Ableitung", label: "Ableitung" },
    ]);
  });
});

describe("buildReviewPanel: used symbols without a status (S-MOD-37)", () => {
  const statements = [para("Analysis I"), inhalt, para("Ziele")];
  const referencedUris = (entries: { kind: string; uri?: string }[]) =>
    entries.flatMap((entry) => (entry.kind === "referenced" ? [entry.uri!] : []));

  it("lists them in unclassified as referenced entries after the blocks, sorted by label", () => {
    const panel = buildReviewPanel({ blocks: [d1], triples: [], statements });
    // Stetigkeit is declared by d1 (its card represents it); Funktion/Grenzwert are only used.
    expect(ownIds(panel.unclassified)).toEqual(["d1"]);
    const uris = referencedUris(panel.unclassified);
    expect(uris).not.toContain(STETIGKEIT);
    expect(uris).toEqual(expect.arrayContaining([GRENZWERT, FUNKTION]));
    const labels = panel.unclassified.flatMap((e) => (e.kind === "referenced" ? [e.label] : []));
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
    expect(panel.unclassified[0].kind).toBe("own");
  });

  it("moves a symbol to its status group once it has a status", () => {
    const panel = buildReviewPanel({
      blocks: [d1],
      triples: [{ predicate: "hasPreReq", object: GRENZWERT }],
      statements,
    });
    expect(referencedUris(panel.unclassified)).not.toContain(GRENZWERT);
    expect(referencedUris(panel.unclassified)).toContain(FUNKTION);
    expect(referencedUris(panel.prereq)).toEqual([GRENZWERT]);
  });
});

describe("symbolNameFromUri", () => {
  it("is the s parameter of the URI, not the text used in a statement", () => {
    expect(symbolNameFromUri(STETIGKEIT, "stetige Funktionen")).toBe("Stetigkeit");
    expect(symbolNameFromUri("http://mathhub.info?a=a&m=m&s=Newton%20notation", "x")).toBe(
      "Newton notation",
    );
  });

  it("falls back when there is no s parameter", () => {
    expect(symbolNameFromUri("http://x?a=b", "label")).toBe("label");
    expect(symbolNameFromUri("not a uri", "label")).toBe("label");
  });
});
