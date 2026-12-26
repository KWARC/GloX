import { describe, expect, it } from "vitest";
import {
  applyCollapseAll,
  buildReviewPanelView,
  conceptSource,
  entryKey,
  moduleDescriptionPath,
  moduleHoverLabel,
  moduleShortLabel,
  nextCollapseAllAction,
  parseCollapsedGroups,
  REVIEW_GROUPS,
  toggleCollapsedGroup,
  type ReviewGroupKey,
} from "@/lib/moduleReviewPanel";
import type { ReviewEntry, ReviewPanel, TeachingBlock } from "@/lib/moduleTeachingPromise";

type Block = TeachingBlock & { fileName: string; originalText: string };

function block(id: string, fileName = id, originalText = ""): Block {
  return {
    id,
    fileName,
    originalText,
    statement: { type: "root", content: [] } as unknown as Block["statement"],
  };
}

function emptyPanel(): ReviewPanel<Block> {
  return { unclassified: [], teachingPromise: [], otherCompetency: [], prereq: [] };
}

function referencedBlock(): {
  id: string;
  statement: TeachingBlock["statement"];
  declaredSymbols: string[];
} {
  return { id: "block-1", statement: block("block-1").statement, declaredSymbols: [] };
}

function panelWith(counts: Partial<Record<ReviewGroupKey, number>>): ReviewPanel<Block> {
  const panel = emptyPanel();
  for (const group of REVIEW_GROUPS) {
    const total = counts[group] ?? 0;
    const entries: ReviewEntry<Block>[] = [];
    for (let index = 0; index < total; index += 1) {
      entries.push(
        group === "unclassified"
          ? { kind: "own", block: block(`${group}-block-${index}`) }
          : { kind: "referenced", uri: `https://example.org/?m=m&s=${group}${index}`, label: `${group}${index}` },
      );
    }
    panel[group] = entries;
  }
  return panel;
}

const searchText = (entry: ReviewEntry<Block>) =>
  entry.kind === "own" ? [entry.block.fileName, entry.block.originalText] : [entry.label, entry.uri];

const NO_COLLAPSE: ReadonlySet<ReviewGroupKey> = new Set();

describe("conceptSource", () => {
  it("labels a definition card as this module without a lookup", () => {
    expect(
      conceptSource({ entry: { kind: "own", block: block("b1") }, sources: undefined, moduleId: "62083" }),
    ).toEqual({ kind: "this-module", label: "this module" });
  });

  it("reports a MathHub concept with its page link", () => {
    const uri = "https://mathhub.info/?a=FAU&m=test&s=Ring";
    expect(
      conceptSource({
        entry: { kind: "referenced", uri, label: "Ring" },
        sources: { [uri]: { kind: "mathhub", href: "https://mathhub.info/?a=FAU&m=test&s=Ring" } },
        moduleId: "62083",
      }),
    ).toEqual({
      kind: "mathhub",
      label: "MathHub",
      href: "https://mathhub.info/?a=FAU&m=test&s=Ring",
      hrefLabel: "MathHub page for this concept",
    });
  });

  it("distinguishes this module from another module and summarizes extra owners", () => {
    const own = "https://example.org/?m=m&s=A";
    const other = "https://example.org/?m=m&s=B";
    const sources = {
      [own]: { kind: "modules" as const, moduleIds: ["62083"], block: referencedBlock() },
      [other]: { kind: "modules" as const, moduleIds: ["42438", "11111"], block: referencedBlock() },
    };
    expect(
      conceptSource({ entry: { kind: "referenced", uri: own, label: "A" }, sources, moduleId: "62083" }),
    ).toEqual({ kind: "this-module", label: "this module" });
    // Another module links to that module's description page, keeping the extra-owner count.
    expect(
      conceptSource({ entry: { kind: "referenced", uri: other, label: "B" }, sources, moduleId: "62083" }),
    ).toEqual({
      kind: "other-module",
      // No catalog title, so the id stands in for the label.
      label: "42438",
      href: "/module-description/42438",
      hrefLabel: "42438",
      title: undefined,
      extraOwners: 1,
    });
  });

  it("links a MathHub concept to its page with a link label", () => {
    const uri = "https://mathhub.info/?a=FAU&m=test&s=Ring";
    expect(
      conceptSource({
        entry: { kind: "referenced", uri, label: "Ring" },
        sources: { [uri]: { kind: "mathhub", href: "https://mathhub.info/?a=FAU&m=test&s=Ring" } },
        moduleId: "62083",
      }).hrefLabel,
    ).toBe("MathHub page for this concept");
  });

  it("shows the tail of the module title and names it fully on hover", () => {
    const other = "https://example.org/?m=m&s=B";
    const sources = {
      [other]: { kind: "modules" as const, moduleIds: ["121767"], block: referencedBlock() },
    };
    const entry = { kind: "referenced" as const, uri: other, label: "B" };
    const source = conceptSource({
      entry,
      sources,
      moduleId: "62083",
      titles: { "121767": "Introduction to machine learning" },
    });
    // The chip carries the tail of the title; hover carries the whole thing plus the id.
    expect(source.label).toBe("…machine learning");
    expect(source.hrefLabel).toBe("Introduction to machine learning (121767)");
    expect(source.title).toBe("Introduction to machine learning");
    // An unknown id simply has no title; the chip falls back to the id.
    const untitled = conceptSource({ entry, sources, moduleId: "62083" });
    expect(untitled.title).toBeUndefined();
    expect(untitled.label).toBe("121767");
  });

  it("truncates to the last 16 characters without splitting words", () => {
    expect(moduleShortLabel({ title: "Introduction to machine learning", moduleId: "1" }))
      .toBe("…machine learning");
    // A short title is shown whole, with no ellipsis.
    expect(moduleShortLabel({ title: "Analysis", moduleId: "1" })).toBe("Analysis");
    // No title: the id stands in.
    expect(moduleShortLabel({ title: undefined, moduleId: "121767" })).toBe("121767");
    // Exactly 16 characters is not truncated.
    expect(moduleShortLabel({ title: "1234567890123456", moduleId: "1" })).toBe("1234567890123456");
    expect(moduleShortLabel({ title: "12345678901234567", moduleId: "1" }))
      .toBe("…2345678901234567");
  });

  it("builds the hover label as title plus id", () => {
    expect(moduleHoverLabel({ title: "Introduction to machine learning", moduleId: "121767" }))
      .toBe("Introduction to machine learning (121767)");
    // Without a title the id alone is the honest label.
    expect(moduleHoverLabel({ moduleId: "121767" })).toBe("121767");
  });

  it("encodes a module id in the description path", () => {
    expect(moduleDescriptionPath("42438")).toBe("/module-description/42438");
    expect(moduleDescriptionPath("a/b")).toBe("/module-description/a%2Fb");
  });

  it("shows pending while the lookup runs and not-found afterwards", () => {
    const uri = "https://example.org/?m=m&s=A";
    const entry = { kind: "referenced" as const, uri, label: "A" };
    expect(conceptSource({ entry, sources: undefined, moduleId: "62083" }).kind).toBe("pending");
    expect(
      conceptSource({ entry, sources: { [uri]: { kind: "unknown" } }, moduleId: "62083" }).kind,
    ).toBe("unknown");
  });

  it("stops showing pending once the lookup has failed", () => {
    const entry = {
      kind: "referenced" as const,
      uri: "https://example.org/?m=m&s=A",
      label: "A",
    };
    expect(conceptSource({ entry, sources: undefined, moduleId: "62083", failed: true }))
      .toEqual({ kind: "unknown", label: "not found" });
  });
});


describe("parseCollapsedGroups", () => {
  it("opens Unclassified and Main by default", () => {
    const collapsed = parseCollapsedGroups(null);
    expect(collapsed.has("unclassified")).toBe(false);
    expect(collapsed.has("teachingPromise")).toBe(false);
    expect(collapsed.has("otherCompetency")).toBe(true);
    expect(collapsed.has("prereq")).toBe(true);
  });

  it("reads a stored preference and ignores unknown groups", () => {
    expect([...parseCollapsedGroups('["teachingPromise","nope"]')]).toEqual(["teachingPromise"]);
  });

  it("falls back on malformed storage", () => {
    expect([...parseCollapsedGroups("{")]).toEqual(["otherCompetency", "prereq"]);
  });
});

describe("toggleCollapsedGroup", () => {
  it("does not mutate the previous set", () => {
    const before = new Set<ReviewGroupKey>(["teachingPromise"]);
    const after = toggleCollapsedGroup(before, "prereq");
    expect([...before]).toEqual(["teachingPromise"]);
    expect(after.has("prereq")).toBe(true);
    expect(toggleCollapsedGroup(after, "teachingPromise").has("teachingPromise")).toBe(false);
  });
});

describe("buildReviewPanelView", () => {
  it("emits a group header and its rows, collapsing bodies for closed groups", () => {
    const items = buildReviewPanelView({
      panel: panelWith({ unclassified: 2, teachingPromise: 1, otherCompetency: 3, prereq: 4 }),
      query: "",
      searchText,
      collapsed: new Set<ReviewGroupKey>(["otherCompetency", "prereq"]),
    });
    expect(items[0]).toMatchObject({ type: "group", group: "unclassified", open: true });
    expect(items.filter((item) => item.type === "entry" && item.group === "unclassified")).toHaveLength(2);
    // Collapsed groups contribute only their header.
    expect(items.filter((item) => item.type === "entry" && item.group === "prereq")).toHaveLength(0);
    expect(items.filter((item) => item.type === "group")).toHaveLength(4);
  });

  it("scopes each row's status to its group, leaving Unclassified unscoped", () => {
    const items = buildReviewPanelView({
      panel: panelWith({ unclassified: 1, teachingPromise: 1 }),
      query: "",
      searchText,
      collapsed: NO_COLLAPSE,
    });
    const entries = items.filter((item) => item.type === "entry");
    expect(entries[0]).toMatchObject({ group: "unclassified", status: undefined });
    expect(entries[1]).toMatchObject({ group: "teachingPromise", status: "teachingPromise" });
  });

  it("keeps one line per concept at thousands of entries", () => {
    const items = buildReviewPanelView({
      panel: panelWith({ otherCompetency: 3000 }),
      query: "",
      searchText,
      collapsed: NO_COLLAPSE,
    });
    expect(items.filter((item) => item.type === "entry")).toHaveLength(3000);
  });

  it("filters by concept name and URI and hides emptied groups", () => {
    const items = buildReviewPanelView({
      panel: panelWith({ otherCompetency: 3, prereq: 2 }),
      query: "otherCompetency1",
      searchText,
      collapsed: NO_COLLAPSE,
    });
    expect(items.filter((item) => item.type === "entry")).toHaveLength(1);
    expect(items.some((item) => item.type === "group" && item.group === "prereq")).toBe(false);
  });


  it("shows an empty-state row for an open but empty group", () => {
    const items = buildReviewPanelView({
      panel: emptyPanel(),
      query: "",
      searchText,
      collapsed: new Set<ReviewGroupKey>(["otherCompetency", "prereq"]),
    });
    expect(items[1]).toEqual({ type: "empty", group: "unclassified" });
  });
});


describe("collapse all / expand all", () => {
  it("offers collapse while any group is still open", () => {
    expect(nextCollapseAllAction(new Set())).toBe("collapse");
    expect(nextCollapseAllAction(new Set<ReviewGroupKey>(["teachingPromise"]))).toBe("collapse");
    expect(nextCollapseAllAction(new Set<ReviewGroupKey>(["teachingPromise", "otherCompetency"]))).toBe("collapse");
  });

  it("offers expand only once every group is collapsed", () => {
    expect(nextCollapseAllAction(new Set(REVIEW_GROUPS))).toBe("expand");
  });

  it("collapses every group from a partial state, not the opposite of one group", () => {
    expect([...applyCollapseAll(new Set<ReviewGroupKey>(["prereq"]))].sort())
      .toEqual([...REVIEW_GROUPS].sort());
  });

  it("expands every group when all are collapsed", () => {
    expect([...applyCollapseAll(new Set(REVIEW_GROUPS))]).toEqual([]);
  });

  it("round-trips through the stored preference", () => {
    const collapsed = applyCollapseAll(new Set());
    expect([...parseCollapsedGroups(JSON.stringify([...collapsed]))].sort())
      .toEqual([...REVIEW_GROUPS].sort());
  });
});

describe("entryKey", () => {
  it("distinguishes definition cards from referenced concepts with the same label", () => {
    const uri = "https://example.org/?m=m&s=A";
    expect(entryKey({ kind: "own", block: block("b1") })).toBe("own:b1");
    expect(entryKey({ kind: "referenced", uri, label: "A" })).toBe(`referenced:${uri}`);
    expect(entryKey({ kind: "compact", uri, label: "A", status: "teachingPromise" })).toBe(`compact:${uri}`);
  });
});
