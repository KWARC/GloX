import { randomUUID } from "node:crypto";
import {
  buildTeachingGraph,
  COGNITIVE_DIMENSION,
  BLOOM_ORDER,
  editTeachingAssignments,
  PO_SYMBOL,
  projectTeachingGraph,
  statusOfPredicate,
  TEACHING_PREDICATE_VALUES,
  TEACHING_STATUSES,
  type BloomAssignments,
  type TeachingEditInput,
  type TeachingGraphTriple,
} from "@/lib/moduleTeachingPromise";
import type { Prisma } from "generated/prisma/client";

const CHILD_PREDICATES = [PO_SYMBOL, COGNITIVE_DIMENSION];
const tripleSelect = { subject: true, predicate: true, object: true } as const;

/** Sharing this lock with lifecycle operations prevents reintroducing a cleared graph. */
export async function lockTeachingModule(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "ModuleDescription" WHERE "id" = ${id} FOR UPDATE`;
  return tx.moduleDescription.findUnique({
    where: { id },
    select: { moduleId: true, futureRepo: true, modulesFilePath: true, language: true, duplicateOfModuleId: true },
  });
}

/** Call inside a consistent snapshot or while holding the affected module's lock. */
export async function readModuleTeachingGraph(
  tx: Prisma.TransactionClient,
  subjects?: readonly string[],
): Promise<TeachingGraphTriple[]> {  if (subjects?.length === 0) return [];
  const links = (await tx.triple.findMany({
    where: {
      ...(subjects ? { subject: { in: [...subjects] } } : {}),
      predicate: { in: TEACHING_PREDICATE_VALUES },
      object: { startsWith: "_:" },
    },
    select: tripleSelect,
  })).filter((link) => link.object.startsWith("_:"));
  if (links.length === 0) return [];
  const children = await tx.triple.findMany({
    where: {
      subject: { in: [...new Set(links.map((link) => link.object))] },
      predicate: { in: CHILD_PREDICATES },
    },
    select: tripleSelect,
  });
  return [...links, ...children];
}

/**
 * The reverse of `readModuleTeachingGraph`: every module that classifies one of these symbols.
 * `Triple.object` is indexed, so the symbol lookup is a lookup rather than a scan; only the
 * matched concept–dimension nodes are then expanded. The graph is stored per module (the subject
 * is that module's document URI), so the caller maps subjects back to modules.
 */
export async function readTeachingGraphBySymbols(
  tx: Prisma.TransactionClient,
  symbolUris: readonly string[],
): Promise<TeachingGraphTriple[]> {
  if (symbolUris.length === 0) return [];

  // Step 1: the concept–dimension nodes that point at these symbols.
  const nodeRows = await tx.triple.findMany({
    where: { predicate: PO_SYMBOL, object: { in: [...new Set(symbolUris)] } },
    select: tripleSelect,
  });
  const nodeIds = [...new Set(nodeRows.map((row) => row.subject))];
  if (nodeIds.length === 0) return [];

  // Step 2: the module edges that own those nodes, plus each node's dimension.
  const [edges, dimensions] = await Promise.all([
    tx.triple.findMany({
      where: { predicate: { in: TEACHING_PREDICATE_VALUES }, object: { in: nodeIds } },
      select: tripleSelect,
    }),
    tx.triple.findMany({
      where: { subject: { in: nodeIds }, predicate: COGNITIVE_DIMENSION },
      select: tripleSelect,
    }),
  ]);
  return [...edges, ...nodeRows, ...dimensions];
}

export async function deleteModuleTeachingGraph(  tx: Prisma.TransactionClient,
  subject: string,
  nodes?: readonly string[],
) {
  const edgeFilter = { subject, predicate: { in: TEACHING_PREDICATE_VALUES } };
  const candidates = nodes ?? (await tx.triple.findMany({
    where: { ...edgeFilter, object: { startsWith: "_:" } },
    select: { object: true },
  })).map((edge) => edge.object);
  // Prisma's PostgreSQL prefix filter uses LIKE; '_' may also match a non-blank-node term.
  const nodeIds = [...new Set(candidates.filter((node) => node.startsWith("_:")))];
  if (nodeIds.length === 0) return;
  await tx.triple.deleteMany({
    where: {
      OR: [
        { ...edgeFilter, object: { in: nodeIds } },
        { subject: { in: nodeIds }, predicate: { in: CHILD_PREDICATES } },
      ],
    },
  });
}

export async function updateModuleTeachingGraph(tx: Prisma.TransactionClient, input: {
  subject: string;
  symbolUri: string;
  userId: string;
  edit: TeachingEditInput;
}) {
  const { subject, symbolUri, userId, edit } = input;
  const graph = await readModuleTeachingGraph(tx, [subject]);
  const current: BloomAssignments = {};
  for (const concept of projectTeachingGraph(graph)) {
    if (concept.object !== symbolUri) continue;
    const status = statusOfPredicate(concept.predicate);
    if (status) for (const dimension of concept.dimensions) current[dimension] = status;
  }
  const next = editTeachingAssignments(current, edit);
  const nodes = graph.filter((row) => row.predicate === PO_SYMBOL && row.object === symbolUri)
    .map((row) => row.subject);
  await deleteModuleTeachingGraph(tx, subject, nodes);
  const rows = TEACHING_STATUSES.flatMap((status) => buildTeachingGraph({
    status, dimensions: BLOOM_ORDER.filter((dimension) => next[dimension] === status),
    subject, symbolUri, makeNode: () => `_:${randomUUID()}`,
  }));
  if (rows.length > 0) {
    await tx.triple.createMany({ data: rows.map((row) => ({ ...row, updatedById: userId })) });
  }
  return { assignments: next };
}
