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
      subject, symbolUri: symbol, status: "main", dimensions: ["remember", "analyse"],
      makeNode: () => `_:pair${++id}`,
    });
    expect(graph).toHaveLength(6);
    expect(graph).toContainEqual({ subject: "_:pair2", predicate: `${ulo}po-symbol`, object: symbol });
    expect(graph).toContainEqual({
      subject: "_:pair2", predicate: `${ulo}cognitive-dimension`, object: `${ulo}cd-analyze`,
    });
    expect(teaching.projectTeachingGraph(graph)).toEqual([
      { subject, object: symbol, predicate: "hasMainConcept", dimensions: ["remember", "analyse"] },
    ]);
  });

  it("defaults, preserves, validates and clears the dimension selection", () => {
    const edit = teaching.editTeachingClassification;
    const main = edit(undefined, { status: "main" });
    expect(main).toEqual({ status: "main", dimensions: ["remember"] });
    const two = edit(main, { dimension: "create", selected: true });
    expect(edit(two, { status: "prereq" })).toEqual({
      status: "prereq", dimensions: ["remember", "create"],
    });
    expect(edit(two, { dimension: "remember", selected: false }).dimensions).toEqual(["create"]);
    expect(() => edit(main, { dimension: "remember", selected: false })).toThrow(/at least one/i);
    expect(() => edit(main, { dimension: "bogus", selected: true })).toThrow(/dimension/i);
    expect(() => edit(main, { dimension: "apply", selected: "true" })).toThrow(/dimension/i);
    expect(edit(two, { status: "none" })).toEqual({ status: "none", dimensions: [] });
    expect(() => edit(undefined, { dimension: "apply", selected: true })).toThrow(/classified/i);
  });

  it("keeps MathHub symbol eligibility and rejects invalid symbols", () => {
    expect(() => assertSymbolUri({ status: "main", symbolUri: symbol })).not.toThrow();
    expect(() => assertSymbolUri({ status: "main", symbolUri: "not-an-iri" })).toThrow();
  });
});
