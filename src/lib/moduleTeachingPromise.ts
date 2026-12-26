import { documentUriFromGlox } from "@/lib/flodownUris";
import { parseDeclaredSymbolsInfo } from "@/server/declaredSymbolsInfo";
import {
  collectDefiniendumUris,
  collectDefinienda,
  collectSymrefs,
} from "@/server/ftml/statementContent";
import type { FloDownStatement } from "@/types/floDown.types";

/**
 * Competency triples: a module links to a concept–dimension pair node. Every predicate runs
 * module (subject) → competency pair node (object); `taughtIn` is the export-only union of the
 * two teaching relations. Only symbols are classified; a definition block is never classified.
 */

/** Predicate allow-list. The `Triple.predicate` column is plain text; adding one needs no migration. */
export const TEACHING_PREDICATES = {
  teachingPromise: "teachingPromise",
  otherCompetency: "otherCompetency",
  prereq: "hasPreReq",
} as const;

export type TeachingStatus = keyof typeof TEACHING_PREDICATES;
export type TeachingPredicate = (typeof TEACHING_PREDICATES)[TeachingStatus];
/** `none` means no triple. */
export type SymbolStatus = TeachingStatus | "none";

export const TEACHING_STATUSES = Object.keys(TEACHING_PREDICATES) as TeachingStatus[];
export const TEACHING_PREDICATE_VALUES: TeachingPredicate[] =
  Object.values(TEACHING_PREDICATES);

export const SYMBOL_STATUS_LABELS: Record<SymbolStatus, string> = {
  none: "None",
  teachingPromise: "Teaching promise",
  otherCompetency: "Other competency",
  prereq: "Prerequisite",
};

/** Emoji per status, shared by the symbol widgets and the review panel headings (UI only, not TeX). */
export const STATUS_EMOJI: Record<SymbolStatus, string> = {
  teachingPromise: "⭐",
  otherCompetency: "🎯",
  prereq: "🪜",
  none: "◯",
};

/** Visible headings, shared by the review panel and the module TeX. */
export const TEACHING_SECTION_HEADINGS = {
  unclassified: "Unclassified",
  teachingPromise: "Teaching promises",
  otherCompetency: "Other competencies",
  prereq: "Prerequisites",
} as const;

export function isTeachingPredicate(value: string): value is TeachingPredicate {
  return (TEACHING_PREDICATE_VALUES as readonly string[]).includes(value);
}

export function statusOfPredicate(predicate: string): TeachingStatus | null {
  return (
    TEACHING_STATUSES.find((status) => TEACHING_PREDICATES[status] === predicate) ??
    null
  );
}

/** The module's FloDown document URI: the triple subject (S-MOD-34). */
export function moduleSubjectUri(params: {
  futureRepo: string;
  modulesFilePath: string;
  moduleId: string;
  language: string;
}): string {
  return documentUriFromGlox({
    futureRepo: params.futureRepo,
    filePath: params.modulesFilePath,
    fileName: params.moduleId,
    language: params.language,
  });
}

/** Short symbol name from an opaque symbol URI (`s=` / `m=` param or last segment). */
export function symbolLabelFromUri(uri: string): string {
  try {
    const url = new URL(uri);
    const named = url.searchParams.get("s") ?? url.searchParams.get("m");
    if (named) return named;
    const last = url.pathname.split("/").filter(Boolean).pop();
    if (last) return last;
  } catch {
    // not a URL: fall through
  }
  return uri;
}

/** The symbol's name: the `s` query parameter of its URI, else `fallback`. */
export function symbolNameFromUri(uri: string, fallback: string): string {
  try {
    return new URL(uri).searchParams.get("s") || fallback;
  } catch {
    return fallback;
  }
}

export type ConceptRef = { uri: string; label: string };
export type StatementSymbol = ConceptRef;
export type BlockSymbol = ConceptRef & { declaredHere: boolean };

export type ModuleTeachingConcepts = {
  teachingPromise: ConceptRef[];
  otherCompetency: ConceptRef[];
  prereq: ConceptRef[];
};

/** Concept-level projection used by Review and TeX, not the persisted pair graph. */
export type TripleLike = { predicate: string; object: string; dimensions?: readonly BloomDimension[] };

export const ULO_NAMESPACE = "http://mathhub.info/ulo#";
export const PO_SYMBOL = `${ULO_NAMESPACE}po-symbol`;
export const COGNITIVE_DIMENSION = `${ULO_NAMESPACE}cognitive-dimension`;
export const BLOOM_DIMENSIONS = {
  remember: { label: "Remember", term: "cd-remember" },
  understand: { label: "Understand", term: "cd-understand" },
  apply: { label: "Apply", term: "cd-apply" },
  analyse: { label: "Analyse", term: "cd-analyze" },
  evaluate: { label: "Evaluate", term: "cd-evaluate" },
  create: { label: "Create", term: "cd-create" },
} as const;
export type BloomDimension = keyof typeof BLOOM_DIMENSIONS;
export const BLOOM_ORDER = Object.keys(BLOOM_DIMENSIONS) as BloomDimension[];
export const DEFAULT_BLOOM_DIMENSION: BloomDimension = "remember";

export type TeachingGraphTriple = { subject: string; predicate: string; object: string };
export type TeachingClassification = { status: SymbolStatus; dimensions: readonly BloomDimension[] };
export type TeachingEdit =
  | { status: SymbolStatus }
  | { dimension: BloomDimension; selected: boolean }
  | { dimension: BloomDimension; dimensionStatus: SymbolStatus };

export type BloomAssignments = Partial<Record<BloomDimension, TeachingStatus>>;
export type TeachingEditInput = { status: SymbolStatus } | { dimension: unknown; selected: unknown } |
  { dimension: unknown; dimensionStatus: unknown };

export function editTeachingClassification(
  current: TeachingClassification | undefined,
  edit: { status: SymbolStatus } | { dimension: unknown; selected: unknown },
): TeachingClassification {
  if ("status" in edit) {
    if (edit.status === "none") return { status: "none", dimensions: [] };
    return {
      status: edit.status,
      dimensions: current?.dimensions.length ? current.dimensions : [DEFAULT_BLOOM_DIMENSION],
    };
  }
  const dimension = BLOOM_ORDER.find((value) => value === edit.dimension);
  if (!dimension || typeof edit.selected !== "boolean") {
    throw new Error("Invalid Bloom dimension selection");
  }
  if (!current || current.status === "none") throw new Error("Concept is not classified");
  const dimensions = BLOOM_ORDER.filter((value) =>
    value === dimension ? edit.selected : current.dimensions.includes(value),
  );
  if (dimensions.length === 0) throw new Error("Select at least one Bloom dimension");
  return { status: current.status, dimensions };
}

export function editTeachingAssignments(
  current: BloomAssignments,
  edit: TeachingEditInput,
): BloomAssignments {
  const dimensions = BLOOM_ORDER.filter((dimension) => current[dimension]);
  const statuses = new Set(dimensions.map((dimension) => current[dimension]!));
  if ("dimensionStatus" in edit) {
    const dimension = BLOOM_ORDER.find((value) => value === edit.dimension);
    const status = TEACHING_STATUSES.find((value) => value === edit.dimensionStatus);
    if (!dimension || (!status && edit.dimensionStatus !== "none")) {
      throw new Error("Invalid Bloom dimension or classification");
    }
    const next = { ...current };
    if (status) next[dimension] = status;
    else delete next[dimension];
    return next;
  }
  if (statuses.size > 1) throw new Error("Use Assign by dimension to edit a mixed classification");
  const [status] = statuses;
  const next = editTeachingClassification(status ? { status, dimensions } : undefined, edit);
  const assignments: BloomAssignments = {};
  if (next.status !== "none") {
    for (const dimension of next.dimensions) assignments[dimension] = next.status;
  }
  return assignments;
}

export function buildTeachingGraph(input: TeachingClassification & {
  subject: string;
  symbolUri: string;
  makeNode: () => string;
}): TeachingGraphTriple[] {
  const { status, subject, symbolUri, dimensions, makeNode } = input;
  if (status === "none") return [];
  return BLOOM_ORDER.filter((dimension) => dimensions.includes(dimension)).flatMap((dimension) => {
    const node = makeNode();
    return [
      { subject, predicate: TEACHING_PREDICATES[status], object: node },
      { subject: node, predicate: PO_SYMBOL, object: symbolUri },
      { subject: node, predicate: COGNITIVE_DIMENSION, object: `${ULO_NAMESPACE}${BLOOM_DIMENSIONS[dimension].term}` },
    ];
  });
}

export function readTeachingPairs(graph: readonly TeachingGraphTriple[]) {
  const symbols = new Map<string, Set<string>>();
  const dimensions = new Map<string, Set<string>>();
  for (const { subject, predicate, object } of graph) {
    const index = predicate === PO_SYMBOL ? symbols : predicate === COGNITIVE_DIMENSION ? dimensions : null;
    if (!index || !subject.startsWith("_:")) continue;
    const values = index.get(subject) ?? new Set<string>();
    values.add(object);
    index.set(subject, values);
  }
  return graph.flatMap(({ subject, predicate, object: node }) => {
    if (!isTeachingPredicate(predicate) || subject.startsWith("_:")) return [];
    const nodeSymbols = symbols.get(node);
    const nodeDimensions = dimensions.get(node);
    if (nodeSymbols?.size !== 1 || nodeDimensions?.size !== 1) return [];
    const [symbolUri] = nodeSymbols;
    const [dimensionIri] = nodeDimensions;
    const dimension = BLOOM_ORDER.find((key) => `${ULO_NAMESPACE}${BLOOM_DIMENSIONS[key].term}` === dimensionIri);
    if (!dimension) return [];
    return [{ subject, predicate, node, symbolUri, dimensionIri, dimension }];
  });
}

export function projectTeachingGraph(graph: readonly TeachingGraphTriple[]) {
  const concepts = new Map<string, {
    subject: string; predicate: TeachingPredicate; object: string; dimensions: BloomDimension[];
  }>();
  for (const pair of readTeachingPairs(graph)) {
    const key = JSON.stringify([pair.subject, pair.predicate, pair.symbolUri]);
    const concept = concepts.get(key) ?? {
      subject: pair.subject, predicate: pair.predicate, object: pair.symbolUri, dimensions: [],
    };
    if (!concept.dimensions.includes(pair.dimension)) concept.dimensions.push(pair.dimension);
    concepts.set(key, concept);
  }
  return [...concepts.values()].map((concept) => ({
    ...concept, dimensions: BLOOM_ORDER.filter((dimension) => concept.dimensions.includes(dimension)),
  }));
}

/**
 * One module's classification of one concept: the categories it assigns and, per category, the
 * Bloom dimensions. A concept may sit in several categories at once (e.g. Prerequisite for
 * `understand` and Other competency for `create`) — that is a normal assignment, not a conflict.
 */
export type ConceptModuleRelation = {
  /** The module's document URI, which is the triple subject. */
  subject: string;
  categories: { status: TeachingStatus; dimensions: BloomDimension[] }[];
  /** Every dimension assigned, in canonical order, for the compact icon row. */
  dimensions: BloomDimension[];
  /** `true` when this module assigns more than one category. */
  mixed: boolean;
};

/**
 * Groups a reverse teaching graph by `(symbol, module)`, newest category order canonical.
 * Callers map each `subject` back to a module id.
 */
export function projectConceptModules(
  graph: readonly TeachingGraphTriple[],
): Map<string, ConceptModuleRelation[]> {
  const bySymbol = new Map<string, Map<string, Map<TeachingStatus, Set<BloomDimension>>>>();
  for (const pair of readTeachingPairs(graph)) {
    const status = statusOfPredicate(pair.predicate);
    if (!status) continue;
    const modules = bySymbol.get(pair.symbolUri) ?? new Map();
    const categories = modules.get(pair.subject) ?? new Map<TeachingStatus, Set<BloomDimension>>();
    const dimensions = categories.get(status) ?? new Set<BloomDimension>();
    dimensions.add(pair.dimension);
    categories.set(status, dimensions);
    modules.set(pair.subject, categories);
    bySymbol.set(pair.symbolUri, modules);
  }

  const result = new Map<string, ConceptModuleRelation[]>();
  for (const [symbol, modules] of bySymbol) {
    const relations = [...modules.entries()].map(([subject, categories]) => {
      const ordered = TEACHING_STATUSES
        .filter((status) => categories.has(status))
        .map((status) => ({
          status,
          dimensions: BLOOM_ORDER.filter((dimension) => categories.get(status)!.has(dimension)),
        }));
      const union = new Set<BloomDimension>();
      for (const category of ordered) for (const dimension of category.dimensions) union.add(dimension);
      return {
        subject,
        categories: ordered,
        dimensions: BLOOM_ORDER.filter((dimension) => union.has(dimension)),
        mixed: ordered.length > 1,
      };
    });
    relations.sort((a, b) => a.subject.localeCompare(b.subject));
    result.set(symbol, relations);
  }
  return result;
}

export type TeachingBlock = {  id: string;
  statement: FloDownStatement;
  declaredSymbols?: readonly string[];
  declaredSymbolsInfo?: unknown;
};

/** Unique symref and definiendum URIs of a statement; the first text seen is the label. */
export function statementSymbols(statement: FloDownStatement): StatementSymbol[] {
  const byUri = new Map<string, string>();
  for (const ref of collectSymrefs(statement)) {
    if (!byUri.has(ref.uri)) byUri.set(ref.uri, ref.text.trim());
  }
  for (const item of collectDefinienda(statement)) {
    if (item.uri && !byUri.has(item.uri)) byUri.set(item.uri, item.text.trim());
  }
  return [...byUri.entries()].map(([uri, text]) => ({
    uri,
    label: text || symbolLabelFromUri(uri),
  }));
}

/** Symbols a block declares: declaredSymbolsInfo, else declaredSymbols, else definiendum URIs. */
export function blockDeclaredSymbols(block: TeachingBlock): ConceptRef[] {
  const info = parseDeclaredSymbolsInfo(block.declaredSymbolsInfo);
  if (info.length > 0) {
    return info.map((item) => ({ uri: item.symbolUri, label: item.symbolName }));
  }
  const declared =
    block.declaredSymbols && block.declaredSymbols.length > 0
      ? [...block.declaredSymbols]
      : collectDefiniendumUris(block.statement);
  return declared.map((uri) => ({ uri, label: symbolLabelFromUri(uri) }));
}

/** Declared symbols first (flagged), then the statement's other symbols. */
export function blockSymbols(block: TeachingBlock): BlockSymbol[] {
  const declared = blockDeclaredSymbols(block);
  const declaredUris = new Set(declared.map((symbol) => symbol.uri));
  return [
    ...declared.map((symbol) => ({ ...symbol, declaredHere: true })),
    ...statementSymbols(block.statement)
      .filter((symbol) => !declaredUris.has(symbol.uri))
      .map((symbol) => ({ ...symbol, declaredHere: false })),
  ];
}

/** Every symbol the module declares or uses: the set a status may be set for. */
export function moduleSymbolUris(input: {
  statements: readonly FloDownStatement[];
  blocks: readonly TeachingBlock[];
}): Set<string> {
  const uris = new Set<string>();
  for (const statement of input.statements) {
    for (const symbol of statementSymbols(statement)) uris.add(symbol.uri);
  }
  for (const block of input.blocks) {
    for (const symbol of blockSymbols(block)) uris.add(symbol.uri);
  }
  return uris;
}

export function statusBySymbol(
  triples: readonly TripleLike[],
): Map<string, TeachingStatus | "mixed"> {
  return new Map([...categoriesBySymbol(triples)].map(([uri, categories]) => [
    uri, categories.size > 1 ? "mixed" : categories.keys().next().value!,
  ]));
}

export function categoriesBySymbol(triples: readonly TripleLike[]) {
  const map = new Map<string, Map<TeachingStatus, Set<BloomDimension>>>();
  for (const triple of triples) {
    const status = statusOfPredicate(triple.predicate);
    if (!status) continue;
    const categories = map.get(triple.object) ?? new Map<TeachingStatus, Set<BloomDimension>>();
    const dimensions = categories.get(status) ?? new Set<BloomDimension>();
    for (const dimension of triple.dimensions ?? []) dimensions.add(dimension);
    categories.set(status, dimensions);
    map.set(triple.object, categories);
  }
  return map;
}

export type ReviewEntry<B extends TeachingBlock> =
  | { kind: "own"; block: B }
  | { kind: "referenced"; uri: string; label: string }
  | { kind: "compact"; uri: string; label: string; status: TeachingStatus };

export type ReviewPanel<B extends TeachingBlock> = {
  unclassified: ReviewEntry<B>[];
  teachingPromise: ReviewEntry<B>[];
  otherCompetency: ReviewEntry<B>[];
  prereq: ReviewEntry<B>[];
};

/** Labels known from the module's statements and blocks, for symbols without a declaration. */
function labelLookup(
  statements: readonly FloDownStatement[],
  blocks: readonly TeachingBlock[],
): Map<string, string> {
  const labels = new Map<string, string>();
  const remember = (symbol: ConceptRef) => {
    if (!labels.has(symbol.uri)) labels.set(symbol.uri, symbol.label);
  };
  for (const block of blocks) blockDeclaredSymbols(block).forEach(remember);
  for (const statement of statements) statementSymbols(statement).forEach(remember);
  for (const block of blocks) statementSymbols(block.statement).forEach(remember);
  return labels;
}

function compareConcepts(a: ConceptRef, b: ConceptRef): number {
  return a.label.localeCompare(b.label) || a.uri.localeCompare(b.uri);
}

/**
 * Right-panel groups (S-MOD-37). No derivation: a block sits in the group of the first of its
 * *declared* symbols that has a status, else in `unclassified`. A symbol that no block declares is
 * a referenced entry: in its status group when it has a status, else in `unclassified` (when the
 * module uses it). Entries are blocks first, then referenced symbols sorted by label.
 */
export function buildReviewPanel<B extends TeachingBlock>(input: {
  blocks: readonly B[];
  triples: readonly TripleLike[];
  statements: readonly FloDownStatement[];
}): ReviewPanel<B> {
  const categories = categoriesBySymbol(input.triples);
  const labels = labelLookup(input.statements, input.blocks);
  const panel: ReviewPanel<B> = {
    unclassified: [],
    teachingPromise: [],
    otherCompetency: [],
    prereq: [],
  };

  const declaredByAnyBlock = new Set<string>();
  const fullGroups = new Map<string, Set<TeachingStatus>>();
  for (const block of input.blocks) {
    const declared = blockDeclaredSymbols(block);
    declared.forEach((symbol) => declaredByAnyBlock.add(symbol.uri));
    const classified = declared
      .map((symbol) => TEACHING_STATUSES.find((status) => categories.get(symbol.uri)?.has(status)))
      .find((status): status is TeachingStatus => status !== undefined);
    if (classified) {
      panel[classified].push({ kind: "own", block });
      for (const symbol of declared) {
        const groups = fullGroups.get(symbol.uri) ?? new Set<TeachingStatus>();
        groups.add(classified);
        fullGroups.set(symbol.uri, groups);
      }
    }
    else panel.unclassified.push({ kind: "own", block });
  }

  const candidates = [...new Set([...categories.keys(), ...moduleSymbolUris(input)])]
    .map((uri) => ({ uri, label: labels.get(uri) ?? symbolLabelFromUri(uri) }))
    .sort(compareConcepts);
  for (const symbol of candidates) {
    const statuses = TEACHING_STATUSES.filter((status) => categories.get(symbol.uri)?.has(status));
    if (declaredByAnyBlock.has(symbol.uri)) {
      if (statuses.length > 1) {
        for (const status of statuses) {
          if (!fullGroups.get(symbol.uri)?.has(status)) panel[status].push({ kind: "compact", ...symbol, status });
        }
      }
      continue;
    }
    const [primary, ...other] = statuses;
    panel[primary ?? "unclassified"].push({ kind: "referenced", ...symbol });
    for (const status of other) panel[status].push({ kind: "compact", ...symbol, status });
  }
  return panel;
}

/** Concepts per status for the module TeX (S-MOD-37, S-MOD-40): own by block order, then referenced. */
export function buildTeachingConcepts(input: {
  blocks: readonly TeachingBlock[];
  triples: readonly TripleLike[];
  statements: readonly FloDownStatement[];
}): ModuleTeachingConcepts {
  const categories = categoriesBySymbol(input.triples);
  const labels = labelLookup(input.statements, input.blocks);
  const concepts: ModuleTeachingConcepts = { teachingPromise: [], otherCompetency: [], prereq: [] };
  const placed = new Set<string>();

  for (const block of input.blocks) {
    for (const symbol of blockDeclaredSymbols(block)) {
      if (placed.has(symbol.uri) || !categories.has(symbol.uri)) continue;
      placed.add(symbol.uri);
      for (const status of categories.get(symbol.uri)!.keys()) {
        concepts[status].push({ uri: symbol.uri, label: symbol.label });
      }
    }
  }

  const referenced: (ConceptRef & { status: TeachingStatus })[] = [];
  for (const [uri, groups] of categories) {
    if (placed.has(uri)) continue;
    for (const status of groups.keys()) {
      referenced.push({ uri, status, label: labels.get(uri) ?? symbolLabelFromUri(uri) });
    }
  }
  referenced.sort(compareConcepts);
  for (const item of referenced) {
    concepts[item.status].push({ uri: item.uri, label: item.label });
  }
  return concepts;
}
