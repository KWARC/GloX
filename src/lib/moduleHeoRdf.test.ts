import { describe, expect, it } from "vitest";
import { buildHeoTurtle, HEO_NAMESPACE } from "@/lib/moduleHeoRdf";

const MODULE = "http://mathhub.info?a=x&p=modules&d=72096&l=en";
const OTHER_MODULE = "http://mathhub.info?a=x&p=modules&d=72097&l=en";
const STETIGKEIT = "http://mathhub.info?a=x&p=y&m=m&s=Stetigkeit";
const GRENZWERT = "http://mathhub.info?a=x&p=y&m=m&s=Grenzwert";
const FUNKTION = "http://mathhub.info?a=x&p=y&m=m&s=Funktion";

function parse(ttl: string): Map<string, string> {
  const clauses = new Map<string, string>();
  for (const block of ttl.split("\n\n").slice(1)) {
    const [subjectLine, ...rest] = block.split("\n");
    const body = rest.join("\n").replace(/ \.$/, "");
    clauses.set(subjectLine.replace(/[<>]/g, ""), body);
  }
  return clauses;
}

describe("buildHeoTurtle", () => {
  it("writes the heo prefix and groups by subject and predicate", () => {
    const ttl = buildHeoTurtle([
      { subject: MODULE, predicate: "hasPreReq", object: GRENZWERT },
      { subject: MODULE, predicate: "hasMainConcept", object: STETIGKEIT },
      { subject: MODULE, predicate: "hasPreReq", object: FUNKTION },
    ]);

    expect(ttl).toContain(`@prefix heo: <${HEO_NAMESPACE}> .`);
    const body = parse(ttl).get(MODULE)!;
    expect(body).toContain(`heo:hasMainConcept <${STETIGKEIT}>`);
    expect(body).toContain(`heo:hasPreReq <${FUNKTION}>, <${GRENZWERT}>`);
  });

  it("drops predicates that are not teaching predicates", () => {
    const ttl = buildHeoTurtle([
      { subject: MODULE, predicate: "hasMainConcept", object: STETIGKEIT },
      { subject: MODULE, predicate: "relatedTo", object: GRENZWERT },
    ]);
    expect(ttl).not.toContain("relatedTo");
  });

  it("adds heo:teachingPromise true when hasMainConcept is present", () => {
    const ttl = buildHeoTurtle([
      { subject: MODULE, predicate: "hasMainConcept", object: STETIGKEIT },
    ]);
    expect(parse(ttl).get(MODULE)).toContain("heo:teachingPromise true");
  });

  it("adds heo:teachingPromise true when hasAnticipatedConcept is present", () => {
    const ttl = buildHeoTurtle([
      { subject: MODULE, predicate: "hasAnticipatedConcept", object: FUNKTION },
    ]);
    expect(parse(ttl).get(MODULE)).toContain("heo:teachingPromise true");
  });

  it("omits heo:teachingPromise for a module with only prerequisites", () => {
    const ttl = buildHeoTurtle([
      { subject: MODULE, predicate: "hasPreReq", object: GRENZWERT },
    ]);
    expect(ttl).not.toContain("teachingPromise");
  });

  it("decides heo:teachingPromise per module", () => {
    const ttl = buildHeoTurtle([
      { subject: MODULE, predicate: "hasMainConcept", object: STETIGKEIT },
      { subject: OTHER_MODULE, predicate: "hasPreReq", object: GRENZWERT },
    ]);
    const parsed = parse(ttl);
    expect(parsed.get(MODULE)).toContain("heo:teachingPromise true");
    expect(parsed.get(OTHER_MODULE)).not.toContain("teachingPromise");
  });

  it("emits one heo:teachingPromise even with several main concepts", () => {
    const ttl = buildHeoTurtle([
      { subject: MODULE, predicate: "hasMainConcept", object: STETIGKEIT },
      { subject: MODULE, predicate: "hasMainConcept", object: FUNKTION },
    ]);
    expect(ttl.match(/heo:teachingPromise/g)).toHaveLength(1);
  });
});
