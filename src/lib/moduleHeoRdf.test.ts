import { describe, expect, it } from "vitest";
import { NamedNode, Parser, Store } from "n3";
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
  it("exports every relation from the module to distinct pair nodes", () => {
    const ttl = buildHeoTurtle([
      ...pair(MODULE, "teachingPromise", "a", STETIGKEIT, "remember"),
      ...pair(MODULE, "teachingPromise", "b", STETIGKEIT, "understand"),
      ...pair(MODULE, "otherCompetency", "c", FUNKTION, "analyze"),
      ...pair(MODULE, "hasPreReq", "d", STETIGKEIT, "apply"),
      ...pair(OTHER_MODULE, "hasPreReq", "e", GRENZWERT, "create"),
    ]);
    const graph = new Store(new Parser().parse(ttl));
    const promised = graph.getObjects(MODULE, `${HEO_NAMESPACE}teachingPromise`, null);
    const other = graph.getObjects(MODULE, `${HEO_NAMESPACE}otherCompetency`, null);
    const prereq = graph.getObjects(MODULE, `${HEO_NAMESPACE}hasPreReq`, null);

    expect(promised).toHaveLength(2);
    expect(other).toHaveLength(1);
    expect(prereq).toHaveLength(1);
    expect([...promised, ...other, ...prereq].every((node) => node.termType === "BlankNode"))
      .toBe(true);
    expect(graph.getObjects(prereq[0], `${ULO}po-symbol`, null).map((t) => t.value)).toEqual([STETIGKEIT]);
    expect(graph.getObjects(prereq[0], `${ULO}cognitive-dimension`, null).map((t) => t.value)).toEqual([`${ULO}cd-apply`]);
    expect(promised.map((node) => {
      expect(graph.getObjects(node, `${ULO}po-symbol`, null).map((t) => t.value)).toEqual([STETIGKEIT]);
      return graph.getObjects(node, `${ULO}cognitive-dimension`, null).map((t) => t.value);
    }).flat().sort()).toEqual([`${ULO}cd-remember`, `${ULO}cd-understand`]);
  });

  it("derives taughtIn from the module to the same promise and other-competency nodes", () => {
    const ttl = buildHeoTurtle([
      ...pair(MODULE, "teachingPromise", "a", STETIGKEIT, "remember"),
      ...pair(MODULE, "otherCompetency", "b", FUNKTION, "apply"),
      ...pair(MODULE, "hasPreReq", "c", GRENZWERT, "understand"),
    ]);
    const graph = new Store(new Parser().parse(ttl));
    const taughtIn = graph.getObjects(MODULE, `${HEO_NAMESPACE}taughtIn`, null);
    const promised = graph.getObjects(MODULE, `${HEO_NAMESPACE}teachingPromise`, null);
    const other = graph.getObjects(MODULE, `${HEO_NAMESPACE}otherCompetency`, null);
    const prereq = graph.getObjects(MODULE, `${HEO_NAMESPACE}hasPreReq`, null);

    expect(new Set(taughtIn.map((node) => node.value))).toEqual(
      new Set([...promised, ...other].map((node) => node.value)),
    );
    expect(taughtIn.map((node) => node.value)).not.toContain(prereq[0].value);
    // Same direction as the stored edges: the module is the subject, the pair node the object.
    expect(graph.getSubjects(`${HEO_NAMESPACE}taughtIn`, null)).toEqual([new NamedNode(MODULE)]);
  });

  it("emits no teaching relation for a prerequisite-only module", () => {
    const ttl = buildHeoTurtle([...pair(MODULE, "hasPreReq", "a", GRENZWERT, "remember")]);
    expect(ttl).not.toContain("teachingPromise");
    expect(ttl).not.toContain("otherCompetency");
    expect(ttl).not.toContain("taughtIn");
    expect(ttl).toContain("heo:hasPreReq");
  });

  it("drops unrelated, incomplete, and legacy rows and escapes symbol IRIs", () => {
    const ttl = buildHeoTurtle([
      ...pair(MODULE, "teachingPromise", "a", `${STETIGKEIT} space`, "remember"),
      { subject: MODULE, predicate: "relatedTo", object: GRENZWERT },
      { subject: MODULE, predicate: "teachingPromise", object: GRENZWERT },
      { subject: MODULE, predicate: "teachingPromise", object: "_:incomplete" },
      { subject: "_:unrelated", predicate: `${ULO}po-symbol`, object: FUNKTION },
    ]);
    const graph = new Store(new Parser().parse(ttl));
    expect(graph.size).toBe(4);
    expect(graph.getObjects(null, `${ULO}po-symbol`, null).map((term) => term.value)).toEqual([
      `${STETIGKEIT}%20space`,
    ]);
  });
});
