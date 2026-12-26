import {
  readTeachingPairs,
  TEACHING_PREDICATES,
  ULO_NAMESPACE,
  type TeachingGraphTriple,
} from "@/lib/moduleTeachingPromise";

/** Namespace for the HEO predicates (`heo:teachingPromise`, …). Adjust here if the ontology IRI differs. */
export const HEO_NAMESPACE = "http://mathhub.info/ontology/heo#";
export const HEO_TTL_FILE_NAME = "module-descriptions-heo.ttl";

/**
 * Derived export-only union of the two teaching relations: this module covers this competency.
 * Same direction as the stored edges (module → pair node), never emitted for prerequisites.
 */
export const HEO_TAUGHT_IN_PREDICATE = "taughtIn";

function iri(value: string): string {
  return `<${value.replace(/[\u0000-\u0020<>"{}|^`\\]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`,
  )}>`;
}

/** Turtle uses file-scoped blank-node labels, never the database identifiers as IRIs. */
export function buildHeoTurtle(triples: readonly TeachingGraphTriple[]): string {
  const pairs = readTeachingPairs(triples).sort((a, b) =>
    a.subject.localeCompare(b.subject) || a.predicate.localeCompare(b.predicate) ||
    a.symbolUri.localeCompare(b.symbolUri) || a.dimensionIri.localeCompare(b.dimensionIri),
  );
  const labels = new Map<string, string>();
  const lines = new Set<string>();
  for (const pair of pairs) {
    const node = labels.get(pair.node) ?? `_:pair${labels.size + 1}`;
    labels.set(pair.node, node);
    const subject = iri(pair.subject);
    lines.add(`${subject} heo:${pair.predicate} ${node} .`);
    lines.add(`${node} ulo:po-symbol ${iri(pair.symbolUri)} ; ulo:cognitive-dimension ${iri(pair.dimensionIri)} .`);
    if (pair.predicate !== TEACHING_PREDICATES.prereq) {
      lines.add(`${subject} heo:${HEO_TAUGHT_IN_PREDICATE} ${node} .`);
    }
  }
  return [`@prefix heo: <${HEO_NAMESPACE}> .`, `@prefix ulo: <${ULO_NAMESPACE}> .`, "", ...lines, ""].join("\n");
}

export function downloadTurtle(ttl: string, fileName = HEO_TTL_FILE_NAME): void {
  const url = URL.createObjectURL(new Blob([ttl], { type: "text/turtle;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
