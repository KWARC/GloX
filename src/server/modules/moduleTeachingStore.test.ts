import { describe, expect, it } from "vitest";
import type { Prisma } from "generated/prisma/client";
import { buildHeoTurtle } from "@/lib/moduleHeoRdf";
import { buildTeachingGraph, projectTeachingGraph, type TeachingGraphTriple } from "@/lib/moduleTeachingPromise";
import { deleteModuleTeachingGraph, readModuleTeachingGraph, updateModuleTeachingGraph } from "./moduleTeachingStore";

type FieldFilter = string | { in?: readonly string[]; startsWith?: string };
type Filter = Partial<Record<keyof TeachingGraphTriple, FieldFilter>> & { OR?: Filter[] };
type StoredTriple = TeachingGraphTriple & { updatedById?: string };

// In-memory adapter for the Prisma boundary; the service's graph and query logic run unmocked.
function fixture(initial: StoredTriple[]) {
  let rows = [...initial];
  const keys = ["subject", "predicate", "object"] as const;
  const matches = (row: StoredTriple, filter: Filter): boolean =>
    (!filter.OR || filter.OR.some((part) => matches(row, part))) &&
    keys.every((key) => {
      const field = filter[key];
      if (typeof field === "string") return row[key] === field;
      return (!field?.in || field.in.includes(row[key])) &&
        (!field?.startsWith || row[key].startsWith(field.startsWith));
    });
  const triple = {
    findMany: async ({ where }: { where: Filter }) => rows.filter((row) => matches(row, where)),
    deleteMany: async ({ where }: { where: Filter }) => { rows = rows.filter((row) => !matches(row, where)); },
    createMany: async ({ data }: { data: StoredTriple[] }) => { rows.push(...data); },
  };
  return { tx: { triple } as unknown as Prisma.TransactionClient, rows: () => rows };
}

describe("teaching graph persistence", () => {
  it("reassigns just one dimension, rejects stale bulk edits, and clears dimensions independently", async () => {
    const { tx } = fixture([]);
    const subject = "https://example.org/module";
    const symbolUri = "https://example.org/?m=m&s=concept";
    const input = { subject, symbolUri, userId: "curator" };
    const edit = (value: Parameters<typeof updateModuleTeachingGraph>[1]["edit"]) =>
      updateModuleTeachingGraph(tx, { ...input, edit: value });
    const graph = async () => projectTeachingGraph(await readModuleTeachingGraph(tx, [subject]));

    await edit({ status: "prereq" });
    await edit({ dimension: "create", selected: true });
    await edit({ dimension: "create", dimensionStatus: "teachingPromise" });
    const mixed = [
      { subject, object: symbolUri, predicate: "teachingPromise", dimensions: ["create"] },
      { subject, object: symbolUri, predicate: "hasPreReq", dimensions: ["remember"] },
    ];
    expect(await graph()).toEqual(mixed);
    await expect(edit({ status: "otherCompetency" })).rejects.toThrow("Assign by dimension");
    await expect(edit({ dimension: "apply", selected: true })).rejects.toThrow("Assign by dimension");
    await expect(edit({ dimension: "invalid", dimensionStatus: "teachingPromise" })).rejects.toThrow("Invalid Bloom");
    await expect(edit({ dimension: "create", dimensionStatus: "invalid" })).rejects.toThrow("Invalid Bloom");
    expect(await graph()).toEqual(mixed);
    await edit({ dimension: "remember", dimensionStatus: "none" });
    expect(await graph()).toEqual([mixed[0]]);
    await edit({ dimension: "create", dimensionStatus: "none" });
    expect(await graph()).toEqual([]);
  });

  it("round-trips edits and clears only the targeted pair graph", async () => {
    const subject = "https://example.org/module";
    const symbolUri = "https://example.org/?m=m&s=concept";
    const unrelated = [
      { subject, object: symbolUri, predicate: "unrelated" },
      ...buildTeachingGraph({
        subject: `${subject}/other`, symbolUri, status: "teachingPromise", dimensions: ["apply"],
        makeNode: () => "_:other",
      }),
    ];
    const { tx, rows } = fixture(unrelated);
    const input = { subject, symbolUri, userId: "curator" };
    await updateModuleTeachingGraph(tx, { ...input, edit: { status: "teachingPromise" } });
    await updateModuleTeachingGraph(tx, { ...input, edit: { dimension: "create", selected: true } });
    await updateModuleTeachingGraph(tx, { ...input, edit: { status: "prereq" } });

    const graph = await readModuleTeachingGraph(tx, [subject]);
    expect(graph).toHaveLength(6);
    expect(rows()).toHaveLength(unrelated.length + 6);
    expect(rows().filter((row) => row.updatedById === "curator")).toHaveLength(6);
    expect(projectTeachingGraph(graph)).toEqual([
      { subject, object: symbolUri, predicate: "hasPreReq", dimensions: ["remember", "create"] },
    ]);
    expect(buildHeoTurtle(graph)).not.toContain("teachingPromise");

    await updateModuleTeachingGraph(tx, { ...input, edit: { status: "none" } });
    expect(rows()).toEqual(unrelated);
    await updateModuleTeachingGraph(tx, { ...input, edit: { status: "otherCompetency" } });
    expect(projectTeachingGraph(await readModuleTeachingGraph(tx, [subject]))[0]?.dimensions).toEqual(["remember"]);
    await deleteModuleTeachingGraph(tx, subject);
    expect(rows()).toEqual(unrelated);
  });
});
