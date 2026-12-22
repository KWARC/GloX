import {
  deleteModuleTeachingGraph,
  lockTeachingModule,
  readModuleTeachingGraph,
  readTeachingGraphBySymbols,
  updateModuleTeachingGraph,
} from "@/server/modules/moduleTeachingStore";
import prisma from "@/lib/prisma";
import { documentFloDownBlockWhere } from "@/server/floDownBlockProvenance";
import { currentUser } from "@/server/auth/currentUser";
import {
  buildParagraphStatement,
  getModuleJson,
  getModuleSearchEntry,
  getModuleTitles,
  listSubjectAreaFacets,
  moduleIdsForSubjectAreas,
  searchModules,
  seedStatementsFromCatalog,
} from "@/server/modules/moduleCatalog";
import { attachDuplicateHints, duplicateHintForModule } from "@/server/modules/moduleDuplicateHints";
import { loadCatalogDuplicatesIndex } from "@/server/modules/moduleDuplicateIndex";
import {
  assertExtractorPlusAuth,
  assertNotDuplicateDescription,
  planMarkDuplicate,
  planUnmarkDuplicate,
} from "@/server/modules/moduleDuplicateGuards";
import { defaultDefsFilePath } from "@/lib/moduleDefsFilePath";
import { mapWithConcurrency } from "@/lib/concurrency";
import { composeModuleTexInputForExport } from "@/lib/moduleDescriptionTex";
import {
  assertStatusTarget,
  assertSymbolUri,
  parseModuleSymbolUri,
  parseSetSymbolStatusInput,
} from "@/server/modules/moduleTeachingGuards";
import {
  fetchMathHubDefinition,
  fetchMathHubDefinitionUris,
  type MathHubDefinition,
} from "@/server/modules/mathhubDefinitions";
import {
  buildTeachingConcepts,
  isTeachingPredicate,
  moduleSubjectUri,
  projectConceptModules,
  projectTeachingGraph,
  type BloomDimension,
  type TeachingEdit,
  type TeachingStatus,
  type ModuleTeachingConcepts,
} from "@/lib/moduleTeachingPromise";
import { selectModuleDescriptionsForBulkTexExport } from "@/lib/moduleDescriptionTexExport";
import {
  MODULE_SEARCH_RESULT_LIMIT,
  normalizeSubjectAreaSelection,
} from "@/lib/moduleCatalogFilter";
import {
  findAllTextOccurrences,
  pathTraversesSemanticNode,
  replaceTextWithNode,
} from "@/server/ftml/astOperations";
import { extractPlainText } from "@/server/ftml/statementContent";
import { declaredUrisFromJson } from "@/server/declaredSymbolsInfo";
import { sanitizeStatementForPersist } from "@/server/ftml/declaredSymbols";
import { addDeclaredSymbol } from "@/server/floDownBlockDeclaredSymbols";
import { UnifiedSymbolicReference } from "@/server/document/SymbolicRef.types";
import { parseUri, SemanticOperation, transform } from "@/server/parseUri";
import {
  assertFloDownStatement,
  DefinitionNode,
  FloDownStatement,
  normalizeToRoot,
  SymrefNode,
  unwrapRoot,
} from "@/types/floDown.types";
import { ExtractBlockType } from "@/types/blockType";
import type { IndexStatus } from "@/types/indexStatus";
import { createServerFn } from "@tanstack/react-start";
import type { Prisma } from "generated/prisma/client";
import type { UpdateFloDownBlockAstResult } from "@/serverFns/updateFloDownBlock.server";

type ModuleStatementField =
  | "titleStatement"
  | "inhaltStatement"
  | "lernzieleStatement";

const DEFAULT_FUTURE_REPO = "courses/FAU/module-descriptions";
const DEFAULT_MODULES_PATH = "modules";
const DEFAULT_LANGUAGE = "de";

async function resolveModuleDefsFilePath(
  moduleId: string,
  clientDefsFilePath?: string,
): Promise<string> {
  const trimmed = clientDefsFilePath?.trim();
  if (trimmed) return trimmed;
  const searchEntry = await getModuleSearchEntry(moduleId);
  return defaultDefsFilePath(searchEntry?.subjectArea);
}

async function requireExtractorPlus() {
  return assertExtractorPlusAuth(await currentUser());
}

async function requireCuratorOrAdmin() {
  const userRes = await currentUser();
  if (!userRes.loggedIn) throw new Error("Unauthorized");
  const role = userRes.user.role;
  if (role !== "ADMIN" && role !== "CURATOR") {
    throw new Error("Forbidden");
  }
  return userRes.user.id;
}

function titleFromStatement(statement: unknown): string {
  try {
    return extractPlainText(assertFloDownStatement(statement)).trim();
  } catch {
    return "";
  }
}

function buildPlainDefinitionStatement(originalText: string): DefinitionNode {
  return {
    type: "definition",
    for_symbols: [],
    content: [
      {
        type: "paragraph",
        content: [originalText],
      },
    ],
  };
}

async function cleanupOrphanedModuleSymbols(
  _moduleDescriptionId: string,
): Promise<void> {
  return;
}

async function loadModuleTriples(subjects: readonly string[]) {
  return projectTeachingGraph(await prisma.$transaction(
    (tx) => readModuleTeachingGraph(tx, subjects),
    { isolationLevel: "RepeatableRead" },
  ));
}

type ModuleDescriptionWithBlocks = Prisma.ModuleDescriptionGetPayload<{
  include: {
    floDownBlocks: true;
  };
}>;

export type ModuleDescriptionTexExportInput = {
  moduleId: string;
  language: string;
  titleStatement: FloDownStatement;
  inhaltStatement: FloDownStatement;
  lernzieleStatement: FloDownStatement;
  futureRepo: string;
  modulesFilePath: string;
  definitionBlocks: Array<{
    id: string;
    statement: FloDownStatement;
    declaredSymbols: readonly string[];
    declaredSymbolsInfo?: object;
    futureRepo: string;
    filePath: string;
    fileName: string;
    language: string;
  }>;
  duplicateOfModuleId?: string | null;
};

function toTexExportInput(
  row: ModuleDescriptionWithBlocks,
): ModuleDescriptionTexExportInput {
  return {
    moduleId: row.moduleId,
    language: row.language,
    titleStatement: assertFloDownStatement(row.titleStatement),
    inhaltStatement: assertFloDownStatement(row.inhaltStatement),
    lernzieleStatement: assertFloDownStatement(row.lernzieleStatement),
    futureRepo: row.futureRepo,
    modulesFilePath: row.modulesFilePath,
    definitionBlocks: row.floDownBlocks.map((block) => ({
      id: block.id,
      statement: assertFloDownStatement(block.statement),
      declaredSymbols: declaredUrisFromJson(block.declaredSymbolsInfo),
      declaredSymbolsInfo:
        block.declaredSymbolsInfo == null
          ? undefined
          : (block.declaredSymbolsInfo as object),
      futureRepo: block.futureRepo,
      filePath: block.filePath,
      fileName: block.fileName,
      language: block.language,
    })),
    duplicateOfModuleId: row.duplicateOfModuleId,
  };
}

export const searchModuleDescriptions = createServerFn({ method: "GET" })
  .inputValidator(
    (data: { query: string; subjectAreas?: string[] }) => data,
  )
  .handler(async ({ data }) => {
    await requireExtractorPlus();
    const hits = await searchModules(
      data.query ?? "",
      MODULE_SEARCH_RESULT_LIMIT,
      data.subjectAreas ?? [],
    );
    const index = await loadCatalogDuplicatesIndex();
    const hitIds = hits.map((hit) => hit.moduleId);
    const peerIds = hits.flatMap((hit) => {
      const entry = index?.modules[hit.moduleId];
      return [
        ...(entry?.exact ?? []).map((peer) => peer.moduleId),
        ...(entry?.near ?? []).map((peer) => peer.moduleId),
      ];
    });
    const lookupIds = [...new Set([...hitIds, ...peerIds])];
    const descriptionRows =
      lookupIds.length === 0
        ? []
        : await prisma.moduleDescription.findMany({
            where: { moduleId: { in: lookupIds } },
            select: { moduleId: true, duplicateOfModuleId: true },
          });
    const extractedIds = new Set(descriptionRows.map((row) => row.moduleId));
    const duplicateOfByModuleId = new Map(
      descriptionRows.map((row) => [row.moduleId, row.duplicateOfModuleId]),
    );
    return attachDuplicateHints(
      hits,
      index,
      extractedIds,
      duplicateOfByModuleId,
    ).map((hit) => ({
      ...hit,
      extracted: extractedIds.has(hit.moduleId),
      duplicateOfModuleId: duplicateOfByModuleId.get(hit.moduleId) ?? null,
    }));
  });

/**
 * Study programs for the catalog-search filter, grouped by faculty. Hierarchy-derived only, so no
 * per-module JSON is read and no faculty or subject area label is invented.
 */
export const listModuleSubjectAreas = createServerFn({ method: "GET" }).handler(
  async () => {
    await requireExtractorPlus();
    return listSubjectAreaFacets();
  },
);

export const getModuleDescriptionPage = createServerFn({ method: "POST" })
  .inputValidator((data: { moduleId: string }) => data)
  .handler(async ({ data }) => {
    const { userId } = await requireExtractorPlus();

    const moduleId = data.moduleId.trim();
    let catalog;
    let catalogError: string | null = null;

    try {
      catalog = await getModuleJson(moduleId);
    } catch (error) {
      catalogError = (error as Error).message;
      catalog = null;
    }

    const searchEntry = await getModuleSearchEntry(moduleId);

    const dbRow = await prisma.moduleDescription.findUnique({
      where: { moduleId },
      include: {
        floDownBlocks: {
          where: { documentId: null },
          orderBy: { createdAt: "asc" },
        },
        favorites: {
          where: { userId },
          select: { id: true },
        },
      },
    });

    const duplicateIndex = await loadCatalogDuplicatesIndex();
    const hintEntry = duplicateIndex?.modules[moduleId];
    const peerIds = [
      ...(hintEntry?.exact ?? []).map((peer) => peer.moduleId),
      ...(hintEntry?.near ?? []).map((peer) => peer.moduleId),
    ];
    const peerRows =
      peerIds.length === 0
        ? []
        : await prisma.moduleDescription.findMany({
            where: { moduleId: { in: peerIds } },
            select: { moduleId: true, duplicateOfModuleId: true },
          });
    const extractedIds = new Set(peerRows.map((row) => row.moduleId));
    const duplicateOfByModuleId = new Map(
      peerRows.map((row) => [row.moduleId, row.duplicateOfModuleId]),
    );
    const duplicateHint = duplicateHintForModule(
      moduleId,
      duplicateIndex,
      extractedIds,
      duplicateOfByModuleId,
    );

    let canonical = null;
    if (dbRow?.duplicateOfModuleId) {
      const canonicalRow = await prisma.moduleDescription.findUnique({
        where: { moduleId: dbRow.duplicateOfModuleId },
        include: {
          floDownBlocks: {
            where: { documentId: null },
            orderBy: { createdAt: "asc" },
          },
        },
      });
      if (canonicalRow) {
        const canonicalTriples = await loadModuleTriples([
          moduleSubjectUri(canonicalRow),
        ]);
        canonical = {
          moduleId: canonicalRow.moduleId,
          titleStatement: assertFloDownStatement(canonicalRow.titleStatement),
          inhaltStatement: assertFloDownStatement(canonicalRow.inhaltStatement),
          lernzieleStatement: assertFloDownStatement(
            canonicalRow.lernzieleStatement,
          ),
          definitionBlocks: toTexExportInput(canonicalRow).definitionBlocks,
          triples: canonicalTriples.map(({ predicate, object, dimensions }) => ({
            predicate,
            object,
            dimensions,
          })),
        };
      }
    }

    const ownTriples = (
      dbRow ? await loadModuleTriples([moduleSubjectUri(dbRow)]) : []
    ).filter((triple) => isTeachingPredicate(triple.predicate));

    return {
      moduleId,
      searchEntry,
      catalog,
      catalogError,
      duplicateHint,
      canonical,
      moduleDescription: dbRow
        ? {
            id: dbRow.id,
            moduleId: dbRow.moduleId,
            duplicateOfModuleId: dbRow.duplicateOfModuleId,
            titleStatement: assertFloDownStatement(dbRow.titleStatement),
            inhaltStatement: assertFloDownStatement(dbRow.inhaltStatement),
            lernzieleStatement: assertFloDownStatement(
              dbRow.lernzieleStatement,
            ),
            futureRepo: dbRow.futureRepo,
            modulesFilePath: dbRow.modulesFilePath,
            defsFilePath: dbRow.defsFilePath,
            language: dbRow.language,
            indexStatus: dbRow.indexStatus,
            isFavorite: dbRow.favorites.length > 0,
            triples: ownTriples.map(({ predicate, object, dimensions }) => ({
              predicate,
              object,
              dimensions,
            })),
            definitionBlocks: dbRow.floDownBlocks.map((block) => ({
              id: block.id,
              originalText: block.originalText,
              statement: assertFloDownStatement(block.statement),
              declaredSymbols: declaredUrisFromJson(block.declaredSymbolsInfo),
              declaredSymbolsInfo: block.declaredSymbolsInfo,
              futureRepo: block.futureRepo,
              filePath: block.filePath,
              fileName: block.fileName,
              language: block.language,
              status: block.status,
            })),
          }
        : null,
    };
  });

export const createModuleDescription = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      moduleId: string;
      futureRepo?: string;
      modulesFilePath?: string;
      defsFilePath?: string;
      language?: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    const { userId } = await requireExtractorPlus();

    const moduleId = data.moduleId.trim();
    const existing = await prisma.moduleDescription.findUnique({
      where: { moduleId },
    });
    if (existing) {
      throw new Error("Module description already exists");
    }

    const catalog = await getModuleJson(moduleId);
    const statements = seedStatementsFromCatalog(catalog);

    const row = await prisma.moduleDescription.create({
      data: {
        moduleId,
        titleStatement: JSON.parse(JSON.stringify(statements.titleStatement)),
        inhaltStatement: JSON.parse(JSON.stringify(statements.inhaltStatement)),
        lernzieleStatement: JSON.parse(
          JSON.stringify(statements.lernzieleStatement),
        ),
        futureRepo: data.futureRepo?.trim() || DEFAULT_FUTURE_REPO,
        modulesFilePath: data.modulesFilePath?.trim() || DEFAULT_MODULES_PATH,
        defsFilePath: await resolveModuleDefsFilePath(
          moduleId,
          data.defsFilePath,
        ),
        language: data.language?.trim() || DEFAULT_LANGUAGE,
        createdById: userId,
      },
    });

    return { id: row.id, moduleId: row.moduleId };
  });

export const updateModuleDescriptionStatement = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      moduleDescriptionId: string;
      field: ModuleStatementField;
      statement: FloDownStatement;
    }) => data,
  )
  .handler(async ({ data }) => {
    await requireExtractorPlus();

    const row = await prisma.moduleDescription.findUniqueOrThrow({
      where: { id: data.moduleDescriptionId },
    });
    assertNotDuplicateDescription(row);

    const statement = sanitizeStatementForPersist(data.statement);
    const serialized = JSON.parse(JSON.stringify(statement));

    await prisma.moduleDescription.update({
      where: { id: data.moduleDescriptionId },
      data: { [data.field]: serialized },
    });

    return { ok: true };
  });

export const updateModuleDescriptionAst = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      moduleDescriptionId: string;
      field: ModuleStatementField;
      operation: SemanticOperation;
    }) => data,
  )
  .handler(async ({ data }): Promise<UpdateFloDownBlockAstResult> => {
    await requireExtractorPlus();

    const row = await prisma.moduleDescription.findUniqueOrThrow({
      where: { id: data.moduleDescriptionId },
    });
    assertNotDuplicateDescription(row);

    const current = assertFloDownStatement(row[data.field]);
    const newAst = sanitizeStatementForPersist(
      assertFloDownStatement(
        transform(structuredClone(current), data.operation),
      ),
    );
    const serialized = JSON.parse(JSON.stringify(newAst));

    await prisma.moduleDescription.update({
      where: { id: data.moduleDescriptionId },
      data: { [data.field]: serialized },
    });

    return { kind: "ok" };
  });

export const moduleDescriptionSymbolicRef = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      moduleDescriptionId: string;
      field: ModuleStatementField;
      selection: { text: string; startOffset: number; endOffset: number };
      symRef: UnifiedSymbolicReference;
    }) => data,
  )
  .handler(async ({ data }) => {
    await requireExtractorPlus();

    const row = await prisma.moduleDescription.findUniqueOrThrow({
      where: { id: data.moduleDescriptionId },
    });
    assertNotDuplicateDescription(row);

    const currentStatement = assertFloDownStatement(row[data.field]);
    const root = normalizeToRoot(currentStatement);

    const occurrences = findAllTextOccurrences(root, data.selection.text);
    const location = occurrences.find(
      (loc) => loc.offset === data.selection.startOffset,
    );
    if (!location) {
      throw new Error("Exact selection match not found in AST");
    }

    const targetPath = [location.paragraphIndex, location.contentIndex];
    if (pathTraversesSemanticNode(root, targetPath)) {
      throw new Error("Cannot insert symref inside existing semantic node");
    }

    let uri: string;
    if (data.symRef.source === "MATHHUB") {
      uri = parseUri(data.symRef.uri).conceptUri ?? data.symRef.uri;
    } else {
      uri = (data.symRef.symbolUri ?? "").trim() || data.symRef.symbolName;
    }

    const symrefNode: SymrefNode = {
      type: "symref",
      uri,
      content: [data.selection.text],
    };

    const updatedRoot = replaceTextWithNode(
      root,
      location,
      data.selection.startOffset,
      data.selection.endOffset,
      symrefNode,
    );

    const statement = sanitizeStatementForPersist(unwrapRoot(updatedRoot));
    await prisma.moduleDescription.update({
      where: { id: data.moduleDescriptionId },
      data: {
        [data.field]: JSON.parse(JSON.stringify(statement)),
      },
    });

    return { ok: true, statement };
  });

export const createModuleDefinitionBlock = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      moduleDescriptionId: string;
      paragraphFileName: string;
      originalText: string;
      statement?: FloDownStatement;
      symbolName: string;
      symbolUri?: string;
      existingSymbolId?: string;
      blockType?: ExtractBlockType;
    }) => data,
  )
  .handler(async ({ data }) => {
    const { userId } = await requireExtractorPlus();

    const moduleDesc = await prisma.moduleDescription.findUniqueOrThrow({
      where: { id: data.moduleDescriptionId },
    });
    assertNotDuplicateDescription(moduleDesc);

    const paragraphFileName = data.paragraphFileName.trim();
    const originalText = data.originalText.trim();
    const symbolName = data.symbolName.trim();
    const existingSymbolId = data.existingSymbolId?.trim();
    const symbolUri = data.symbolUri?.trim() || existingSymbolId;

    if (!paragraphFileName || !originalText || !symbolName) {
      throw new Error("Missing definition fields");
    }

    const rawStatement =
      data.statement ?? buildPlainDefinitionStatement(originalText);
    const statement = sanitizeStatementForPersist(rawStatement);
    const serializedStatement = JSON.parse(JSON.stringify(statement));
    const isNewSymbol = !existingSymbolId;
    if (isNewSymbol && !symbolUri) {
      throw new Error("Symbol URI required");
    }

    const result = await prisma.$transaction(async (tx) => {
      const createdFloDownBlock = await tx.floDownBlock.create({
        data: {
          moduleDescriptionId: moduleDesc.id,
          originalText,
          statement: serializedStatement,
          futureRepo: moduleDesc.futureRepo,
          filePath: moduleDesc.defsFilePath,
          fileName: paragraphFileName,
          language: moduleDesc.language,
          createdById: userId,
          updatedById: userId,
          currentVersion: 1,
          status: "EXTRACTED",
        },
      });

      await tx.floDownBlockVersion.create({
        data: {
          floDownBlockId: createdFloDownBlock.id,
          versionNumber: 1,
          originalText,
          statement: serializedStatement,
          editedById: userId,
        },
      });

      if (isNewSymbol && symbolUri) {
        await addDeclaredSymbol(tx, createdFloDownBlock.id, {
          symbolName,
          symbolUri,
        });
      }

      return {
        id: createdFloDownBlock.id,
        statement: assertFloDownStatement(createdFloDownBlock.statement),
        declaredSymbols: declaredUrisFromJson(createdFloDownBlock.declaredSymbolsInfo),
        futureRepo: createdFloDownBlock.futureRepo,
        filePath: createdFloDownBlock.filePath,
        fileName: createdFloDownBlock.fileName,
        language: createdFloDownBlock.language,
        symbol: {
          id: symbolUri ?? existingSymbolId ?? symbolName,
          symbolName,
        },
      };
    });

    return result;
  });

export const deleteModuleDescription = createServerFn({ method: "POST" })
  .inputValidator((data: { moduleDescriptionId: string }) => data)
  .handler(async ({ data }) => {
    await requireExtractorPlus();

    const row = await prisma.moduleDescription.findUnique({
      where: { id: data.moduleDescriptionId },
      select: {
        id: true,
        moduleId: true,
        futureRepo: true,
        modulesFilePath: true,
        language: true,
      },
    });
    if (!row) throw new Error("Module description not found");

    await cleanupOrphanedModuleSymbols(row.id);
    await prisma.$transaction(async (tx) => {
      const current = await lockTeachingModule(tx, row.id);
      if (!current) throw new Error("Module description not found");
      await deleteModuleTeachingGraph(tx, moduleSubjectUri(current));
      await tx.moduleDescription.delete({ where: { id: row.id } });
    });

    return { moduleId: row.moduleId };
  });

export const resetModuleSemantics = createServerFn({ method: "POST" })
  .inputValidator((data: { moduleDescriptionId: string }) => data)
  .handler(async ({ data }) => {
    await requireExtractorPlus();

    const row = await prisma.moduleDescription.findUniqueOrThrow({
      where: { id: data.moduleDescriptionId },
    });
    assertNotDuplicateDescription(row);

    const catalog = await getModuleJson(row.moduleId);
    const statements = seedStatementsFromCatalog(catalog);

    await cleanupOrphanedModuleSymbols(row.id);

    await prisma.$transaction(async (tx) => {
      const current = await lockTeachingModule(tx, row.id);
      if (!current) throw new Error("Module description not found");
      assertNotDuplicateDescription(current);
      await deleteModuleTeachingGraph(tx, moduleSubjectUri(current));
      await tx.floDownBlock.deleteMany({
        where: { moduleDescriptionId: row.id },
      });

      await tx.moduleDescription.update({
        where: { id: row.id },
        data: {
          titleStatement: JSON.parse(JSON.stringify(statements.titleStatement)),
          inhaltStatement: JSON.parse(
            JSON.stringify(statements.inhaltStatement),
          ),
          lernzieleStatement: JSON.parse(
            JSON.stringify(statements.lernzieleStatement),
          ),
        },
      });
    });

    return { ok: true };
  });

export const markModuleDescriptionDuplicate = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      moduleId: string;
      canonicalModuleId: string;
      futureRepo?: string;
      modulesFilePath?: string;
      defsFilePath?: string;
      language?: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    const { userId } = await requireExtractorPlus();

    const moduleId = data.moduleId.trim();
    const canonicalModuleId = data.canonicalModuleId.trim();

    let row = await prisma.moduleDescription.findUnique({
      where: { moduleId },
    });
    if (!row) {
      const catalog = await getModuleJson(moduleId);
      const statements = seedStatementsFromCatalog(catalog);
      row = await prisma.moduleDescription.create({
        data: {
          moduleId,
          titleStatement: JSON.parse(JSON.stringify(statements.titleStatement)),
          inhaltStatement: JSON.parse(
            JSON.stringify(statements.inhaltStatement),
          ),
          lernzieleStatement: JSON.parse(
            JSON.stringify(statements.lernzieleStatement),
          ),
          futureRepo: data.futureRepo?.trim() || DEFAULT_FUTURE_REPO,
          modulesFilePath: data.modulesFilePath?.trim() || DEFAULT_MODULES_PATH,
          defsFilePath: await resolveModuleDefsFilePath(
            moduleId,
            data.defsFilePath,
          ),
          language: data.language?.trim() || DEFAULT_LANGUAGE,
          createdById: userId,
        },
      });
    }

    const target = await prisma.moduleDescription.findUnique({
      where: { moduleId: canonicalModuleId },
      select: { moduleId: true, duplicateOfModuleId: true },
    });
    const plan = planMarkDuplicate({ sourceModuleId: row.moduleId, target });

    const catalog = await getModuleJson(row.moduleId);
    const statements = seedStatementsFromCatalog(catalog);
    const empty = buildParagraphStatement("");

    await cleanupOrphanedModuleSymbols(row.id);

    await prisma.$transaction(async (tx) => {
      const current = await lockTeachingModule(tx, row.id);
      if (!current) throw new Error("Module description not found");
      await deleteModuleTeachingGraph(tx, moduleSubjectUri(current));
      if (plan.deleteDefinitionBlocks) {
        await tx.floDownBlock.deleteMany({
          where: { moduleDescriptionId: row.id },
        });
      }
      await tx.moduleDescription.update({
        where: { id: row.id },
        data: {
          duplicateOfModuleId: plan.duplicateOfModuleId,
          titleStatement: JSON.parse(JSON.stringify(statements.titleStatement)),
          inhaltStatement: JSON.parse(JSON.stringify(empty)),
          lernzieleStatement: JSON.parse(JSON.stringify(empty)),
        },
      });
    });

    return { ok: true, moduleDescriptionId: row.id, moduleId: row.moduleId };
  });

export const unmarkModuleDescriptionDuplicate = createServerFn({
  method: "POST",
})
  .inputValidator((data: { moduleDescriptionId: string }) => data)
  .handler(async ({ data }) => {
    await requireExtractorPlus();
    planUnmarkDuplicate();

    const row = await prisma.moduleDescription.findUniqueOrThrow({
      where: { id: data.moduleDescriptionId },
    });

    const catalog = await getModuleJson(row.moduleId);
    const statements = seedStatementsFromCatalog(catalog);

    await prisma.$transaction(async (tx) => {
      await tx.moduleDescription.update({
        where: { id: row.id },
        data: {
          duplicateOfModuleId: null,
          titleStatement: JSON.parse(JSON.stringify(statements.titleStatement)),
          inhaltStatement: JSON.parse(
            JSON.stringify(statements.inhaltStatement),
          ),
          lernzieleStatement: JSON.parse(
            JSON.stringify(statements.lernzieleStatement),
          ),
        },
      });
    });

    return { ok: true };
  });

export const listModuleDescriptions = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      page?: number;
      pageSize?: number;
      status?: IndexStatus | null;
      query?: string;
      favoritesOnly?: boolean;
      subjectAreas?: string[];
    }) => data,
  )
  .handler(async ({ data }) => {
    const { userId } = await requireExtractorPlus();

    const page = Math.max(1, data.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, data.pageSize ?? 20));
    const query = data.query?.trim() ?? "";
    const favoritesOnly = Boolean(data.favoritesOnly);
    const selectedAreas = normalizeSubjectAreaSelection(data.subjectAreas ?? []);

    // A study program lives only in hierarchy.json, so it becomes a moduleId predicate here; the
    // count and the page then agree on the same filtered set. An empty selection adds no predicate.
    const subjectAreaModuleIds =
      selectedAreas.length === 0
        ? null
        : await moduleIdsForSubjectAreas(selectedAreas);

    const where = {
      ...(data.status ? { indexStatus: data.status } : {}),
      ...(subjectAreaModuleIds ? { moduleId: { in: subjectAreaModuleIds } } : {}),
      ...(query
        ? {
            OR: [
              { moduleId: { contains: query, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(favoritesOnly ? { favorites: { some: { userId } } } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.moduleDescription.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          moduleId: true,
          titleStatement: true,
          indexStatus: true,
          language: true,
          updatedAt: true,
          duplicateOfModuleId: true,
          favorites: {
            where: { userId },
            select: { id: true },
          },
          createdBy: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          _count: {
            select: {
              floDownBlocks: true,
            },
          },
        },
      }),
      prisma.moduleDescription.count({ where }),
    ]);

    const items = await Promise.all(
      rows.map(async (row) => {
        const searchEntry = await getModuleSearchEntry(row.moduleId);
        const title =
          searchEntry?.title ||
          titleFromStatement(row.titleStatement) ||
          row.moduleId;

        return {
          id: row.id,
          moduleId: row.moduleId,
          title,
          faculty: searchEntry?.faculty ?? null,
          subjectArea: searchEntry?.subjectArea ?? null,
          indexStatus: row.indexStatus,
          language: row.language,
          updatedAt: row.updatedAt.toISOString(),
          duplicateOfModuleId: row.duplicateOfModuleId,
          isFavorite: row.favorites.length > 0,
          definitionCount: row._count.floDownBlocks,
          createdBy: row.createdBy,
        };
      }),
    );

    return { items, total, page, pageSize };
  });

export const toggleModuleDescriptionFavorite = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { moduleDescriptionId: string; favorite: boolean }) => data,
  )
  .handler(async ({ data }) => {
    const { userId } = await requireExtractorPlus();
    const moduleDescriptionId = data.moduleDescriptionId.trim();

    const row = await prisma.moduleDescription.findUnique({
      where: { id: moduleDescriptionId },
      select: { id: true },
    });
    if (!row) throw new Error("Module description not found");

    if (data.favorite) {
      await prisma.moduleDescriptionFavorite.upsert({
        where: {
          userId_moduleDescriptionId: { userId, moduleDescriptionId },
        },
        create: { userId, moduleDescriptionId },
        update: {},
      });
    } else {
      await prisma.moduleDescriptionFavorite.deleteMany({
        where: { userId, moduleDescriptionId },
      });
    }

    return { moduleDescriptionId, isFavorite: data.favorite };
  });

export const listMathHubDefinitions = createServerFn({ method: "POST" })
  .inputValidator((data: { symbolUri: string; language?: string }) => data)
  .handler(async ({ data }): Promise<string[]> => {
    await requireCuratorOrAdmin();
    try {
      return await fetchMathHubDefinitionUris(
        data.symbolUri,
        data.language?.trim() || DEFAULT_LANGUAGE,
      );
    } catch {
      return [];
    }
  });

export const getMathHubDefinition = createServerFn({ method: "POST" })
  .inputValidator((data: { definitionUri: string }) => data)
  .handler(async ({ data }): Promise<MathHubDefinition | null> => {
    await requireCuratorOrAdmin();
    try {
      return await fetchMathHubDefinition(data.definitionUri);
    } catch {
      return null;
    }
  });

export const setModuleSymbolStatus = createServerFn({ method: "POST" })
  .inputValidator((data: { moduleDescriptionId: string; symbolUri: string } & TeachingEdit) => data)
  .handler(async ({ data }) => {
    const userId = await requireCuratorOrAdmin();
    const input = "status" in data
      ? parseSetSymbolStatusInput(data)
      : {
          symbolUri: parseModuleSymbolUri(data.symbolUri),
          dimension: data.dimension,
          ...("dimensionStatus" in data
            ? { dimensionStatus: data.dimensionStatus }
            : { selected: data.selected }),
        };
    assertSymbolUri(input);

    const next = await prisma.$transaction(async (tx) => {
      const row = await lockTeachingModule(tx, data.moduleDescriptionId);
      assertStatusTarget(row);
      if (!row) throw new Error("Module description not found");
      return updateModuleTeachingGraph(tx, {
        subject: moduleSubjectUri(row),
        symbolUri: input.symbolUri,
        userId,
        edit: input,
      });
    });

    return { ok: true, ...next, symbolUri: input.symbolUri };
  });

export const listModuleDescriptionsForTexExport = createServerFn({ method: "POST" })
  .inputValidator((data: { indexStatus?: IndexStatus | null } | undefined) => ({
    indexStatus: data?.indexStatus ?? null,
  }))
  .handler(async ({ data }): Promise<ModuleDescriptionTexExportInput[]> => {
    await requireCuratorOrAdmin();

    const rows = await prisma.moduleDescription.findMany({
      orderBy: [{ moduleId: "asc" }],
      include: {
        floDownBlocks: {
          where: { documentId: null },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    const selected = selectModuleDescriptionsForBulkTexExport(
      rows,
      data.indexStatus,
    );

    const triples = await loadModuleTriples(
      rows.map((row) => moduleSubjectUri(row)),
    );

    const conceptsFor = (row: ModuleDescriptionWithBlocks): ModuleTeachingConcepts => {
      const subject = moduleSubjectUri(row);
      return buildTeachingConcepts({
        blocks: toTexExportInput(row).definitionBlocks,
        triples: triples.filter((triple) => triple.subject === subject),
        statements: [
          assertFloDownStatement(row.inhaltStatement),
          assertFloDownStatement(row.lernzieleStatement),
        ],
      });
    };

    return selected.map((row) => {
      const input = { ...toTexExportInput(row), concepts: conceptsFor(row) };
      if (!row.duplicateOfModuleId) return input;
      const canonical = rows.find(
        (candidate) => candidate.moduleId === row.duplicateOfModuleId,
      );
      return composeModuleTexInputForExport(
        input,
        canonical
          ? {
              inhaltStatement: assertFloDownStatement(canonical.inhaltStatement),
              lernzieleStatement: assertFloDownStatement(
                canonical.lernzieleStatement,
              ),
              concepts: conceptsFor(canonical),
            }
          : null,
      ) as ModuleDescriptionTexExportInput;
    });
  });

export const updateModuleDescriptionIndexStatus = createServerFn({
  method: "POST",
})
  .inputValidator(
    (data: { moduleDescriptionId: string; indexStatus: IndexStatus }) => data,
  )
  .handler(async ({ data }) => {
    await requireCuratorOrAdmin();

    const row = await prisma.moduleDescription.update({
      where: { id: data.moduleDescriptionId },
      data: { indexStatus: data.indexStatus },
      select: { id: true, moduleId: true, indexStatus: true },
    });

    return row;
  });

// Re-export for queries that should only see document blocks
export { documentFloDownBlockWhere };

/** Upper bound on referenced URIs per lookup; the panel asks in chunks well below this. */
export const MAX_REFERENCED_URIS = 2000;
const MATHHUB_PROBE_CONCURRENCY = 8;
const REFERENCED_CHUNK_SIZE = 50;

type ReferencedBlocks = Prisma.FloDownBlockGetPayload<{
  include: { moduleDescription: { select: { moduleId: true } } };
}>[];

export type ReferencedConceptSource =
  | { kind: "mathhub"; href: string }
  | {
      kind: "modules";
      block: {
        id: string;
        statement: FloDownStatement;
        declaredSymbols: string[];
        declaredSymbolsInfo: object;
      };
      moduleIds: string[];
    }
  | { kind: "unknown" };

/** MathHub app link for a symbol URI (`http://mathhub.info?a=…&m=…&s=…`). */
function mathHubHref(uri: string): string {
  const base = (
    import.meta.env.VITE_MATHHUB_APP_URL || "https://mathhub.info"
  ).replace(/\/$/, "");
  const query = uri.includes("?") ? uri.slice(uri.indexOf("?")) : "";
  return query ? `${base}/${query}` : `${base}/?uri=${encodeURIComponent(uri)}`;
}

async function existsOnMathHub(uri: string): Promise<boolean> {
  const server = import.meta.env.VITE_FTML_SERVER_URL;
  if (!server) return false;
  try {
    const resp = await fetch(
      `${server.replace(/\/$/, "")}/content/fragment?${new URLSearchParams({ uri })}`,
      { signal: AbortSignal.timeout(8000) },
    );
    return resp.ok;
  } catch {
    return false;
  }
}

/**
 * Where a referenced (not owned) concept comes from: MathHub if it exists there, else the module
 * definition blocks that declare it (first block plus all owning modules), else unknown.
 *
 * A module can reference thousands of concepts, so lookups are bounded-concurrent and batched:
 * one MathHub existence probe per URI (with a concurrency cap) and one Prisma query per chunk.
 */
export const resolveReferencedConcepts = createServerFn({ method: "POST" })
  .inputValidator((data: { uris: string[] }) => data)
  .handler(async ({ data }) => {
    await requireExtractorPlus();
    const uris = [...new Set(data.uris)].slice(0, MAX_REFERENCED_URIS);
    if (uris.length === 0) return {};

    const onMathHub = new Set(
      (await mapWithConcurrency(uris, MATHHUB_PROBE_CONCURRENCY, async (uri) =>
        (await existsOnMathHub(uri)) ? uri : null,
      )).filter((uri): uri is string => uri !== null),
    );
    const elsewhere = uris.filter((uri) => !onMathHub.has(uri));

    // Chunked so one query never carries thousands of JSON array_contains filters.
    const blocksByUri = new Map<string, ReferencedBlocks>();
    for (let start = 0; start < elsewhere.length; start += REFERENCED_CHUNK_SIZE) {
      const chunk = elsewhere.slice(start, start + REFERENCED_CHUNK_SIZE);
      const blocks = await prisma.floDownBlock.findMany({
        where: {
          moduleDescriptionId: { not: null },
          documentId: null,
          status: { not: "DISCARDED" },
          OR: chunk.map((uri) => ({
            declaredSymbolsInfo: { array_contains: [{ symbolUri: uri }] },
          })),
        },
        orderBy: { createdAt: "asc" },
        include: { moduleDescription: { select: { moduleId: true } } },
      });
      for (const uri of chunk) {
        const owned = blocks.filter((block) =>
          declaredUrisFromJson(block.declaredSymbolsInfo).includes(uri),
        );
        if (owned.length > 0) blocksByUri.set(uri, owned);
      }
    }

    const result: Record<string, ReferencedConceptSource> = {};
    for (const uri of uris) {
      if (onMathHub.has(uri)) {
        result[uri] = { kind: "mathhub", href: mathHubHref(uri) };
        continue;
      }
      const blocks = blocksByUri.get(uri);
      const first = blocks?.[0];
      if (!first) {
        result[uri] = { kind: "unknown" };
        continue;
      }
      const moduleIds = [
        ...new Set(
          blocks.flatMap((b) =>
            b.moduleDescription ? [b.moduleDescription.moduleId] : [],
          ),
        ),
      ];
      result[uri] = {
        kind: "modules",
        block: {
          id: first.id,
          statement: assertFloDownStatement(first.statement),
          declaredSymbols: declaredUrisFromJson(first.declaredSymbolsInfo),
          declaredSymbolsInfo: (first.declaredSymbolsInfo ?? []) as object,
        },
        moduleIds,
      };
    }
    return result;
  });

/**
 * Titles for module ids, so a chip showing `42438` can name that module on hover. Ids the catalog
 * does not know are omitted; the caller falls back to showing the id alone.
 */
export const resolveModuleTitles = createServerFn({ method: "POST" })
  .inputValidator((data: { moduleIds: string[] }) => data)
  .handler(async ({ data }): Promise<Record<string, string>> => {
    await requireExtractorPlus();
    const ids = [...new Set(data.moduleIds)].filter(Boolean).slice(0, MAX_REFERENCED_URIS);
    if (ids.length === 0) return {};
    return getModuleTitles(ids);
  });

/** All teaching-promise triples (allow-listed predicates), for the HEO RDF export. */
export const listTeachingTriplesForExport = createServerFn({ method: "POST" }).handler(  async () => {
    await requireCuratorOrAdmin();
    return prisma.$transaction(
      (tx) => readModuleTeachingGraph(tx),
      { isolationLevel: "RepeatableRead" },
    );
  },
);

/** A module that classifies a concept, for the Review panel's module-relationship widgets. */
export type ConceptModule = {
  moduleId: string;
  /** Module title for the hover tooltip; the id when the catalog has no title. */
  title: string;
  categories: { status: TeachingStatus; dimensions: BloomDimension[] }[];
  dimensions: BloomDimension[];
  mixed: boolean;
};

/**
 * Maps each module document URI back to its module id. The triple subject is that URI, so this is
 * how a reverse teaching graph is attributed to modules. Rows are few (one per module).
 */
async function moduleIdsBySubject(
  subjects: readonly string[],
): Promise<Map<string, string>> {
  if (subjects.length === 0) return new Map();
  const rows = await prisma.moduleDescription.findMany({
    select: {
      moduleId: true,
      futureRepo: true,
      modulesFilePath: true,
      language: true,
    },
  });
  const wanted = new Set(subjects);
  const bySubject = new Map<string, string>();
  for (const row of rows) {
    const subject = moduleSubjectUri(row);
    if (wanted.has(subject)) bySubject.set(subject, row.moduleId);
  }
  return bySubject;
}

/**
 * Every module that classifies each of the given concepts, with that module's categories and
 * Bloom dimensions. Only classifying modules appear; a module that merely declares a concept
 * without classifying it is not a relationship.
 */
export const resolveConceptModules = createServerFn({ method: "POST" })
  .inputValidator((data: { symbolUris: string[] }) => data)
  .handler(async ({ data }): Promise<Record<string, ConceptModule[]>> => {
    await requireExtractorPlus();
    const uris = [...new Set(data.symbolUris)].slice(0, MAX_REFERENCED_URIS);
    if (uris.length === 0) return {};

    const graph = await prisma.$transaction(
      (tx) => readTeachingGraphBySymbols(tx, uris),
      { isolationLevel: "RepeatableRead" },
    );
    const bySymbol = projectConceptModules(graph);

    // Subjects are module document URIs; map them back to module ids, then to titles.
    const subjects = [...new Set([...bySymbol.values()].flat().map((relation) => relation.subject))];
    const bySubject = await moduleIdsBySubject(subjects);

    const result: Record<string, ConceptModule[]> = {};
    for (const [symbol, relations] of bySymbol) {
      result[symbol] = await Promise.all(
        relations.map(async (relation) => {
          const moduleId = bySubject.get(relation.subject) ?? "";
          const entry = moduleId ? await getModuleSearchEntry(moduleId) : null;
          return {
            moduleId,
            title: entry?.title ?? moduleId,
            categories: relation.categories,
            dimensions: relation.dimensions,
            mixed: relation.mixed,
          };
        }),
      );
    }
    return result;
  });

