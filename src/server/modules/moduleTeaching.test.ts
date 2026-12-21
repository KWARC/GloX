import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.join(import.meta.dirname, "../../..");
const schemaPath = path.join(root, "prisma/schema.prisma");
const migrationsDir = path.join(root, "prisma/migrations");
const serverFnPath = path.join(root, "src/serverFns/moduleDescription.server.ts");

function read(filePath: string): string {
  return fs.readFileSync(filePath, "utf8");
}

function modelBody(schema: string, name: string): string | null {
  const match = schema.match(new RegExp(`model\\s+${name}\\s*\\{([\\s\\S]*?)\\n\\}`));
  return match?.[1] ?? null;
}

function serverFnSlice(name: string): string {
  const src = read(serverFnPath);
  const start = src.indexOf(`export const ${name}`);
  expect(start, `${name} must be exported`).toBeGreaterThanOrEqual(0);
  const next = src.indexOf("\nexport const ", start + 1);
  return src.slice(start, next === -1 ? undefined : next);
}

describe("Triple schema (S-MOD-33)", () => {
  it("is a generic subject/predicate/object table with a unique triple", () => {
    const body = modelBody(read(schemaPath), "Triple");
    expect(body).not.toBeNull();
    expect(body).toMatch(/subject\s+String/);
    expect(body).toMatch(/predicate\s+String/);
    expect(body).toMatch(/object\s+String/);
    expect(body).toMatch(/updatedById\s+String/);
    expect(body).toMatch(/@@unique\(\[subject,\s*predicate,\s*object\]\)/);
    expect(body).toMatch(/@@index\(\[subject,\s*predicate\]\)/);
    expect(body).toMatch(/@@index\(\[object\]\)/);
  });

  it("MUST NOT have a foreign key to ModuleDescription or FloDownBlock", () => {
    const body = modelBody(read(schemaPath), "Triple") ?? "";
    expect(body).not.toMatch(/ModuleDescription|FloDownBlock|moduleDescriptionId|floDownBlockId/);
  });

  it("MUST NOT change existing module tables and the superseded placement model is gone", () => {
    const schema = read(schemaPath);
    expect(schema).not.toMatch(/ModuleDefinitionPlacement/);
    expect(modelBody(schema, "ModuleDescription")).not.toMatch(/triple|placement/i);
    expect(modelBody(schema, "FloDownBlock")).not.toMatch(/triple|placement/i);
  });

  it("has a migration creating the table, and no superseded placement migration", () => {
    const dirs = fs.readdirSync(migrationsDir);
    expect(dirs.some((name) => name.includes("module_definition_placement"))).toBe(false);
    const tripleDirs = dirs.filter((name) => name.endsWith("_triple"));
    expect(tripleDirs.length).toBe(1);
    const sql = read(path.join(migrationsDir, tripleDirs[0], "migration.sql"));
    expect(sql).toMatch(/CREATE TABLE "Triple"/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX[^;]*"Triple"\("subject",\s*"predicate",\s*"object"\)/);
    expect(sql).not.toMatch(/REFERENCES "ModuleDescription"|REFERENCES "FloDownBlock"/);
  });
});

describe("setModuleSymbolStatus (S-MOD-35, R-MOD-34, R-MOD-36)", () => {
  it("calls requireCuratorOrAdmin before touching data", () => {
    const slice = serverFnSlice("setModuleSymbolStatus");
    expect(slice).toMatch(/requireCuratorOrAdmin\(\)/);
    expect(slice.indexOf("requireCuratorOrAdmin")).toBeLessThan(slice.indexOf("prisma."));
  });

  it("MUST NOT use requireExtractorPlus or a client-supplied user id", () => {
    const slice = serverFnSlice("setModuleSymbolStatus");
    expect(slice).not.toMatch(/requireExtractorPlus/);
    expect(slice).not.toMatch(/data\.(userId|updatedById)/);
  });

  it("validates with the pure guards", () => {
    const slice = serverFnSlice("setModuleSymbolStatus");
    expect(slice).toMatch(/parseSetSymbolStatusInput/);
    expect(slice).toMatch(/assertStatusTarget/);
    expect(slice).toMatch(/assertSymbolUri/);
  });

  it("locks the module and replaces the symbol's graph in the same transaction", () => {
    const slice = serverFnSlice("setModuleSymbolStatus");
    expect(slice).toMatch(/\$transaction[\s\S]*lockTeachingModule\(tx,[\s\S]*assertStatusTarget\(row\)[\s\S]*updateModuleTeachingGraph\(tx,/);
    expect(slice).toMatch(/moduleSubjectUri/);
  });

  it("MUST NOT write blocks, versions, or the module description", () => {
    const slice = serverFnSlice("setModuleSymbolStatus");
    expect(slice).not.toMatch(/floDownBlock\.(update|create|delete)/);
    expect(slice).not.toMatch(/floDownBlockVersion/);
    expect(slice).not.toMatch(/moduleDescription\.(update|create|delete)/);
  });

  it("MUST NOT reuse shared FloDown mutation serverFns (BUG-002)", () => {
    expect(serverFnSlice("setModuleSymbolStatus")).not.toMatch(
      /updateFloDownBlock|extractFloDownBlock|createFloDownBlock/,
    );
  });
});

describe("triples are removed with the module's semantics (S-MOD-36, R-MOD-39)", () => {
  for (const name of [
    "deleteModuleDescription",
    "resetModuleSemantics",
    "markModuleDescriptionDuplicate",
  ]) {
    it(`${name} deletes the module's triples in its transaction`, () => {
      const slice = serverFnSlice(name);
      expect(slice).toMatch(/\$transaction/);
      expect(slice).toMatch(/\$transaction[\s\S]*lockTeachingModule\(tx,[\s\S]*deleteModuleTeachingGraph\(tx,/);
      expect(slice).toMatch(/moduleSubjectUri/);
    });
  }
});

describe("page and export payloads (S-MOD-38, S-MOD-41)", () => {
  it("getModuleDescriptionPage returns triples and the canonical's blocks and triples", () => {
    const slice = serverFnSlice("getModuleDescriptionPage");
    expect(slice).toMatch(/triples/);
    expect(slice).toMatch(/canonical\s*=\s*\{[\s\S]*definitionBlocks[\s\S]*triples/);
    expect(slice).toMatch(/isTeachingPredicate|TEACHING_PREDICATE_VALUES/);
  });

  it("superseded placement API is gone", () => {
    const src = read(serverFnPath);
    expect(src).not.toMatch(/setModuleDefinitionPlacement|moduleDefinitionPlacement|knownFromModuleTitles/);
  });

  it("listModuleDescriptionsForTexExport builds concepts for rows and canonicals", () => {
    const slice = serverFnSlice("listModuleDescriptionsForTexExport");
    expect(slice).toMatch(/requireCuratorOrAdmin/);
    expect(slice).toMatch(/triple\.findMany|loadModuleTriples/);
    expect(slice).toMatch(/buildTeachingConcepts/);
  });

  it("restricts RDF download and reads both graph levels in one snapshot", () => {
    const slice = serverFnSlice("listTeachingTriplesForExport");
    expect(slice).toMatch(/requireCuratorOrAdmin\(\)[\s\S]*\$transaction[\s\S]*readModuleTeachingGraph\(tx\)/);
    expect(slice).toContain('"RepeatableRead"');
  });
});
