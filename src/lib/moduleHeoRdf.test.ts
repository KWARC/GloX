import { describe, expect, it } from "vitest";
import { Parser, Store } from "n3";
import { buildHeoTurtle, HEO_NAMESPACE } from "@/lib/moduleHeoRdf";

const MODULE = "http://mathhub.info?a=x&p=modules&d=72096&l=en";
const OTHER_MODULE = "http://mathhub.info?a=x&p=modules&d=72097&l=en";
const STETIGKEIT = "http://mathhub.info?a=x&p=y&m=m&s=Stetigkeit";
const GRENZWERT = "http://mathhub.info?a=x&p=y&m=m&s=Grenzwert";
const FUNKTION = "http://mathhub.info?a=x&p=y&m=m&s=Funktion";

const ULO = "http://mathhub.info/ulo#";

function pair(subject: string, predicate: string, id: string, symbol: string, dimension: string) {
  const node = `_:${id}`;
  return [
    { subject, predicate, object: node },
    { subject: node, predicate: `${ULO}po-symbol`, object: symbol },
    { subject: node, predicate: `${ULO}cognitive-dimension`, object: `${ULO}cd-${dimension}` },
  ];
}

describe("buildHeoTurtle", () => {
  it("exports distinct pair nodes and reuses only main and anticipated nodes for the promise", () => {
    const ttl = buildHeoTurtle([
      ...pair(MODULE, "hasMainConcept", "a", STETIGKEIT, "remember"),
      ...pair(MODULE, "hasMainConcept", "b", STETIGKEIT, "understand"),
      ...pair(MODULE, "hasAnticipatedConcept", "c", FUNKTION, "analyze"),
      ...pair(MODULE, "hasPreReq", "d", STETIGKEIT, "apply"),
      ...pair(OTHER_MODULE, "hasPreReq", "e", GRENZWERT, "create"),
    ]);
    const graph = new Store(new Parser().parse(ttl));
    const main = graph.getObjects(MODULE, `${HEO_NAMESPACE}hasMainConcept`, null);
    const anticipated = graph.getObjects(MODULE, `${HEO_NAMESPACE}hasAnticipatedConcept`, null);
    const prereq = graph.getObjects(MODULE, `${HEO_NAMESPACE}hasPreReq`, null);
    const promise = graph.getObjects(MODULE, `${HEO_NAMESPACE}teachingPromise`, null);

    expect(main).toHaveLength(2);
    expect(anticipated).toHaveLength(1);
    expect(prereq).toHaveLength(1);
    expect(graph.getObjects(prereq[0], `${ULO}po-symbol`, null).map((t) => t.value)).toEqual([STETIGKEIT]);
    expect(graph.getObjects(prereq[0], `${ULO}cognitive-dimension`, null).map((t) => t.value)).toEqual([`${ULO}cd-apply`]);
    expect(new Set(promise.map((node) => node.value))).toEqual(
      new Set([...main, ...anticipated].map((node) => node.value)),
    );
    expect(promise.every((node) => node.termType === "BlankNode")).toBe(true);
    expect(graph.getObjects(OTHER_MODULE, `${HEO_NAMESPACE}teachingPromise`, null)).toEqual([]);
    expect(main.map((node) => {
      expect(graph.getObjects(node, `${ULO}po-symbol`, null).map((t) => t.value)).toEqual([STETIGKEIT]);
      return graph.getObjects(node, `${ULO}cognitive-dimension`, null).map((t) => t.value);
    }).flat().sort()).toEqual([`${ULO}cd-remember`, `${ULO}cd-understand`]);
  });

  it("drops unrelated, incomplete, and legacy rows and escapes symbol IRIs", () => {
    const ttl = buildHeoTurtle([
      ...pair(MODULE, "hasMainConcept", "a", `${STETIGKEIT} space`, "remember"),
      { subject: MODULE, predicate: "relatedTo", object: GRENZWERT },
      { subject: MODULE, predicate: "hasPreReq", object: GRENZWERT },
      { subject: MODULE, predicate: "hasPreReq", object: "_:incomplete" },
      { subject: "_:unrelated", predicate: `${ULO}po-symbol`, object: FUNKTION },
    ]);
    const graph = new Store(new Parser().parse(ttl));
    expect(graph.size).toBe(4);
    expect(graph.getObjects(null, `${ULO}po-symbol`, null).map((term) => term.value)).toEqual([
      `${STETIGKEIT}%20space`,
    ]);
  });
});
