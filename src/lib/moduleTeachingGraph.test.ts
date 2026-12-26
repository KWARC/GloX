import { describe, expect, it } from "vitest";
import * as teaching from "@/lib/moduleTeachingPromise";
import { assertSymbolUri } from "@/server/modules/moduleTeachingGuards";

const subject = "http://mathhub.info?a=x&p=modules&d=3&l=en";
const symbol = "http://mathhub.info?a=x&m=m&s=c";
const ulo = "http://mathhub.info/ulo#";

describe("module teaching pairs", () => {
  it("persists one ULO pair per selection and decodes a single concept", () => {
    let id = 0;
    const graph = teaching.buildTeachingGraph({
      subject, symbolUri: symbol, status: "teachingPromise", dimensions: ["remember", "analyse"],
      makeNode: () => `_:pair${++id}`,
    });
    expect(graph).toHaveLength(6);
    expect(graph).toContainEqual({ subject: "_:pair2", predicate: `${ulo}po-symbol`, object: symbol });
    expect(graph).toContainEqual({
      subject: "_:pair2", predicate: `${ulo}cognitive-dimension`, object: `${ulo}cd-analyze`,
    });
    expect(teaching.projectTeachingGraph(graph)).toEqual([
      { subject, object: symbol, predicate: "teachingPromise", dimensions: ["remember", "analyse"] },
    ]);
  });

  it("defaults, preserves, validates and clears the dimension selection", () => {
    const edit = teaching.editTeachingClassification;
    const promised = edit(undefined, { status: "teachingPromise" });
    expect(promised).toEqual({ status: "teachingPromise", dimensions: ["remember"] });
    const two = edit(promised, { dimension: "create", selected: true });
    expect(edit(two, { status: "prereq" })).toEqual({
      status: "prereq", dimensions: ["remember", "create"],
    });
    expect(edit(two, { dimension: "remember", selected: false }).dimensions).toEqual(["create"]);
    expect(() => edit(promised, { dimension: "remember", selected: false })).toThrow(/at least one/i);
    expect(() => edit(promised, { dimension: "bogus", selected: true })).toThrow(/dimension/i);
    expect(() => edit(promised, { dimension: "apply", selected: "true" })).toThrow(/dimension/i);
    expect(edit(two, { status: "none" })).toEqual({ status: "none", dimensions: [] });
    expect(() => edit(undefined, { dimension: "apply", selected: true })).toThrow(/classified/i);
  });

  it("keeps MathHub symbol eligibility and rejects invalid symbols", () => {
    expect(() => assertSymbolUri({ status: "teachingPromise", symbolUri: symbol })).not.toThrow();
    expect(() => assertSymbolUri({ status: "teachingPromise", symbolUri: "not-an-iri" })).toThrow();
  });
});

describe("projectConceptModules", () => {
  const otherSubject = "http://mathhub.info?a=x&p=modules&d=9&l=en";

  /** One module's classification of `symbol`, built exactly as the store writes it. */
  function graphFor(
    moduleSubject: string,
    status: "teachingPromise" | "otherCompetency" | "prereq",
    dimensions: readonly teaching.BloomDimension[],
    id: string,
  ) {
    // Each dimension gets its own concept–dimension node, as `buildTeachingGraph` writes them.
    let index = 0;
    return teaching.buildTeachingGraph({
      subject: moduleSubject,
      symbolUri: symbol,
      status,
      dimensions,
      makeNode: () => `_:${id}${++index}`,
    });
  }

  it("groups one module's single category with its dimensions", () => {
    const graph = graphFor(subject, "teachingPromise", ["remember", "analyse"], "a");
    const bySymbol = teaching.projectConceptModules(graph);
    const relations = bySymbol.get(symbol)!;
    expect(relations).toHaveLength(1);
    expect(relations[0]).toEqual({
      subject,
      categories: [{ status: "teachingPromise", dimensions: ["remember", "analyse"] }],
      dimensions: ["remember", "analyse"],
      mixed: false,
    });
  });

  it("treats several categories in one module as mixed, which is legitimate", () => {
    // Prerequisite for `understand` and Other competency for `create`: a normal assignment.
    const graph = [
      ...graphFor(subject, "prereq", ["understand"], "p"),
      ...graphFor(subject, "otherCompetency", ["create"], "q"),
    ];
    const [relation] = teaching.projectConceptModules(graph).get(symbol)!;
    expect(relation.mixed).toBe(true);
    expect(relation.categories).toEqual([
      { status: "otherCompetency", dimensions: ["create"] },
      { status: "prereq", dimensions: ["understand"] },
    ]);
    // The union is in canonical Bloom order, not category order.
    expect(relation.dimensions).toEqual(["understand", "create"]);
  });

  it("keeps one relation per module when several modules classify the concept", () => {
    const graph = [
      ...graphFor(subject, "teachingPromise", ["remember"], "a"),
      ...graphFor(otherSubject, "prereq", ["apply"], "b"),
    ];
    const relations = teaching.projectConceptModules(graph).get(symbol)!;
    expect(relations).toHaveLength(2);
    expect(relations.map((relation) => relation.subject).sort())
      .toEqual([subject, otherSubject].sort());
  });

  it("keys relations by symbol so two concepts do not mix", () => {
    const secondSymbol = "http://mathhub.info?a=x&m=m&s=d";
    const graph = [
      ...graphFor(subject, "teachingPromise", ["remember"], "a"),
      ...teaching.buildTeachingGraph({
        subject, symbolUri: secondSymbol, status: "prereq",
        dimensions: ["apply"], makeNode: () => "_:c1",
      }),
    ];
    const bySymbol = teaching.projectConceptModules(graph);
    expect(bySymbol.get(symbol)![0].categories[0].status).toBe("teachingPromise");
    expect(bySymbol.get(secondSymbol)![0].categories[0].status).toBe("prereq");
  });

  it("returns no relation for a concept nobody classifies", () => {
    expect(teaching.projectConceptModules([]).size).toBe(0);
  });
});
