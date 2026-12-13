import { isTeachingPredicate } from "@/lib/moduleTeachingPromise";

/** Namespace for the HEO predicates (`heo:hasMainConcept`, …). Adjust here if the ontology IRI differs. */
export const HEO_NAMESPACE = "http://mathhub.info/ontology/heo#";
export const HEO_TTL_FILE_NAME = "module-descriptions-heo.ttl";

export type HeoTriple = { subject: string; predicate: string; object: string };

function iri(value: string): string {
  return `<${value.replace(/[\u0000-\u0020<>"{}|^`\\]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`,
  )}>`;
}

/** Turtle for the module teaching promises, grouped by module and predicate. */
export function buildHeoTurtle(triples: readonly HeoTriple[]): string {
  const bySubject = new Map<string, Map<string, Set<string>>>();
  for (const t of triples) {
    if (!isTeachingPredicate(t.predicate)) continue;
    const preds = bySubject.get(t.subject) ?? new Map<string, Set<string>>();
    const objs = preds.get(t.predicate) ?? new Set<string>();
    objs.add(t.object);
    preds.set(t.predicate, objs);
    bySubject.set(t.subject, preds);
  }

  const lines = [`@prefix heo: <${HEO_NAMESPACE}> .`, ""];
  for (const subject of [...bySubject.keys()].sort()) {
    const preds = bySubject.get(subject)!;
    const clauses = [...preds.keys()].sort().map((predicate) => {
      const objects = [...preds.get(predicate)!].sort().map(iri).join(", ");
      return `    heo:${predicate} ${objects}`;
    });
    lines.push(`${iri(subject)}\n${clauses.join(" ;\n")} .`, "");
  }
  return lines.join("\n");
}

export function downloadTurtle(ttl: string, fileName = HEO_TTL_FILE_NAME): void {
  const url = URL.createObjectURL(new Blob([ttl], { type: "text/turtle;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
