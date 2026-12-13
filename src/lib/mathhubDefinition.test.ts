import { describe, expect, it } from "vitest";
import fragment from "@/lib/__fixtures__/mathhub-derivative-fragment.json";
import {
  assertHttpUri,
  definitionsQuery,
  encodeSparqlIri,
  isConceptUri,
  isSymbolUri,
  orderDefinitionUris,
  parseDefinitionSymbols,
} from "@/lib/mathhubDefinition";

const DERIVATIVE = "http://mathhub.info?a=smglom/calculus&p=mod&m=derivative&s=derivative";

describe("symbol URI checks", () => {
  it("accepts symbol URIs and rejects other URIs", () => {
    expect(isSymbolUri(DERIVATIVE)).toBe(true);
    expect(isSymbolUri("http://mathhub.info?a=a&p=defs&d=x&l=de&s=Stetigkeit")).toBe(true);
    expect(isSymbolUri("http://mathhub.info?a=smglom/calculus&p=mod&d=derivative&l=en&e=A")).toBe(false);
    expect(isSymbolUri("distance function")).toBe(false);
    expect(isSymbolUri("javascript:alert(1)?s=x")).toBe(false);
  });

  it("does not treat FTML meta-theory symbols as concepts", () => {
    expect(isConceptUri("http://mathhub.info?a=FTML/meta&m=Metatheory&s=apply")).toBe(false);
    expect(isConceptUri(DERIVATIVE)).toBe(true);
  });
});

describe("SPARQL", () => {
  it("encodes spaces but keeps the MathHub query form", () => {
    expect(encodeSparqlIri("http://mathhub.info?a=a&m=m&s=Newton notation")).toBe(
      "http://mathhub.info?a=a&m=m&s=Newton%20notation",
    );
    expect(definitionsQuery(DERIVATIVE)).toBe(
      `SELECT DISTINCT ?q WHERE { ?q ulo:defines <${DERIVATIVE}> . }`,
    );
  });

  it("MUST NOT let a URI break out of the IRI", () => {
    expect(encodeSparqlIri('http://x?s=a> } DROP {<b')).not.toMatch(/[<>{} ]/);
    expect(() => encodeSparqlIri("not a uri")).toThrow();
    expect(() => assertHttpUri("file:///etc/passwd")).toThrow();
  });
});

describe("orderDefinitionUris", () => {
  const en = "http://mathhub.info?a=a&p=p&d=d&l=en&e=definition_1";
  const de = "http://mathhub.info?a=a&p=p&d=d&l=de&e=definition_1";
  it("puts the module language first and drops duplicates", () => {
    expect(orderDefinitionUris([en, de, en], "de")).toEqual([de, en]);
    expect(orderDefinitionUris([en, de], "en")).toEqual([en, de]);
  });
});

describe("parseDefinitionSymbols (real MathHub fragment)", () => {
  const [, , html] = fragment as [string, unknown[], string];
  const { definienda, symrefs } = parseDefinitionSymbols(html);

  it("finds the definienda, including those only in data-ftml-fors", () => {
    const uris = definienda.map((item) => item.uri);
    expect(uris).toContain(DERIVATIVE);
    expect(uris).toContain(`${DERIVATIVE.replace("s=derivative", "s=derivativewrt")}`);
    expect(definienda.find((item) => item.uri === DERIVATIVE)?.label).toBe("derivative");
  });

  it("finds the other concept symbols as symrefs, never a definiendum, meta symbol or variable", () => {
    const uris = symrefs.map((item) => item.uri);
    expect(uris.length).toBeGreaterThan(0);
    expect(new Set(uris).size).toBe(uris.length);
    const defined = new Set(definienda.map((item) => item.uri));
    for (const uri of uris) {
      expect(defined.has(uri)).toBe(false);
      expect(isConceptUri(uri)).toBe(true);
      expect(uri).not.toMatch(/&amp;/);
    }
    expect(uris.some((uri) => uri.includes("FTML/meta"))).toBe(false);
  });
});
