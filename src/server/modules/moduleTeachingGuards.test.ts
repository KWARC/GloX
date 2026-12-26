import { describe, expect, it } from "vitest";
import {
  assertStatusTarget,
  assertSymbolUri,
  parseSetSymbolStatusInput,
  predicateForStatus,
} from "@/server/modules/moduleTeachingGuards";

describe("parseSetSymbolStatusInput (S-MOD-35)", () => {
  it("accepts the four statuses and trims the symbol URI", () => {
    for (const status of ["teachingPromise", "otherCompetency", "prereq", "none"] as const) {
      expect(
        parseSetSymbolStatusInput({ status, symbolUri: "  http://x?s=A  " }),
      ).toEqual({ status, symbolUri: "http://x?s=A" });
    }
  });

  it("rejects an unknown status", () => {
    expect(() =>
      parseSetSymbolStatusInput({ status: "main", symbolUri: "http://x" }),
    ).toThrow(/status/i);
    expect(() =>
      parseSetSymbolStatusInput({ status: "TeachingPromise", symbolUri: "http://x" }),
    ).toThrow(/status/i);
  });

  it("rejects an empty or blank symbol URI", () => {
    expect(() => parseSetSymbolStatusInput({ status: "teachingPromise", symbolUri: "" })).toThrow(
      /symbol/i,
    );
    expect(() => parseSetSymbolStatusInput({ status: "none", symbolUri: "   " })).toThrow(
      /symbol/i,
    );
  });
});

describe("predicateForStatus", () => {
  it("maps statuses to predicates and none to null", () => {
    expect(predicateForStatus("teachingPromise")).toBe("teachingPromise");
    expect(predicateForStatus("otherCompetency")).toBe("otherCompetency");
    expect(predicateForStatus("prereq")).toBe("hasPreReq");
    expect(predicateForStatus("none")).toBeNull();
  });
});

describe("assertStatusTarget (S-MOD-35, R-MOD-34)", () => {
  it("rejects a missing module description", () => {
    expect(() => assertStatusTarget(null)).toThrow(/not found/i);
  });

  it("MUST NOT allow a module description that is marked as a duplicate", () => {
    expect(() => assertStatusTarget({ duplicateOfModuleId: "42438" })).toThrow();
  });

  it("accepts a normal module description", () => {
    expect(() => assertStatusTarget({ duplicateOfModuleId: null })).not.toThrow();
  });
});

describe("assertSymbolUri (S-MOD-35)", () => {
  const symbol = "http://mathhub.info?a=smglom/calculus&p=mod&m=derivative&s=derivative";

  it("allows any well-formed symbol URI, also one that does not occur in the module", () => {
    expect(() => assertSymbolUri({ status: "teachingPromise", symbolUri: symbol })).not.toThrow();
    expect(() => assertSymbolUri({ status: "prereq", symbolUri: "http://x?s=Z" })).not.toThrow();
  });

  it("MUST NOT accept something that is not an http(s) symbol URI", () => {
    for (const symbolUri of ["Grenzwert", "javascript:alert(1)", "http://x?a=b", "ftp://x?s=A"]) {
      expect(() => assertSymbolUri({ status: "teachingPromise", symbolUri })).toThrow(/symbol/i);
    }
  });

  it("always allows none, so a stale concept can be removed", () => {
    expect(() => assertSymbolUri({ status: "none", symbolUri: "http://x?s=Z" })).not.toThrow();
  });
});
