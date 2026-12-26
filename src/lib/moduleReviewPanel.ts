import type {
  ReviewEntry,
  ReviewPanel,
  TeachingBlock,
  TeachingStatus,
} from "@/lib/moduleTeachingPromise";

/**
 * View model for the Review-mode right panel (S-MOD-37). Pure: no React, no data fetching.
 *
 * The panel can hold thousands of other-competency / prerequisite concepts, so every concept is a
 * collapsed one-line row by default and only an expanded row renders a definition body.
 */

export const REVIEW_GROUPS = [
  "unclassified",
  "teachingPromise",
  "otherCompetency",
  "prereq",
] as const;
export type ReviewGroupKey = (typeof REVIEW_GROUPS)[number];

/** Browser-wide Review-panel preferences, stored separately from the page mode key. */
export const REVIEW_COLLAPSED_GROUPS_KEY = "glox:module-review-collapsed-groups";

/** Groups that start open: the classification queue and the concepts already promised. */
export const DEFAULT_OPEN_GROUPS: readonly ReviewGroupKey[] = ["unclassified", "teachingPromise"];

export type ConceptSourceKind = "this-module" | "mathhub" | "other-module" | "unknown" | "pending";

export type ConceptSource = {
  kind: ConceptSourceKind;
  /** Chip text, e.g. `MathHub`, `this module`, `62083`. */
  label: string;
  /** Page the chip opens in a new tab: the MathHub page, or another module's description. */
  href?: string;
  /** Accessible description of what `href` opens, for the link's name and tooltip. */
  hrefLabel?: string;
  /** Human-readable module title, shown on hover in place of the bare id. */
  title?: string;
  /** How many further modules also own the concept; rendered as `+N`. */
  extraOwners?: number;
};

/** Route of a module description page; the chip opens it in a new tab. */
export function moduleDescriptionPath(moduleId: string): string {
  return `/module-description/${encodeURIComponent(moduleId)}`;
}

/** How much of a module title the compact chip and widget show. */
export const MODULE_LABEL_MAX_CHARS = 16;

/**
 * The tail of a module title, for the compact chip and widget: `…machine learning`.
 * Plain truncation to the last `maxChars` characters, with no word-boundary adjustment.
 */
export function moduleShortLabel(params: {
  title?: string;
  moduleId: string;
  maxChars?: number;
}): string {
  const maxChars = params.maxChars ?? MODULE_LABEL_MAX_CHARS;
  const title = params.title?.trim();
  if (!title) return params.moduleId;
  if (title.length <= maxChars) return title;
  const tail = title.slice(title.length - maxChars).trim();
  return tail ? `…${tail}` : params.moduleId;
}

/** The full hover text for a module chip or widget: `Introduction to machine learning (121767)`. */
export function moduleHoverLabel(params: { title?: string; moduleId: string }): string {
  const title = params.title?.trim();
  return title ? `${title} (${params.moduleId})` : params.moduleId;
}

/** The subset of `ReferencedConceptSource` the panel needs to describe a referenced concept. */
export type ReferencedSource =
  | { kind: "mathhub"; href: string }
  | {
      kind: "modules";
      moduleIds: string[];
      /** The first declaring block, shown when the row expands. */
      block: {
        id: string;
        statement: TeachingBlock["statement"];
        declaredSymbols: string[];
        declaredSymbolsInfo?: unknown;
      };
    }
  | { kind: "unknown" };

const PENDING_SOURCE: ConceptSource = { kind: "pending", label: "looking up…" };
const UNKNOWN_SOURCE: ConceptSource = { kind: "unknown", label: "not found" };

function moduleChip(
  moduleIds: readonly string[],
  ownModuleId: string,
  titles: Record<string, string> | undefined,
): ConceptSource {
  const [first, ...rest] = moduleIds;
  if (!first) return UNKNOWN_SOURCE;
  if (first === ownModuleId) return { kind: "this-module", label: "this module" };
  const title = titles?.[first];
  return {
    kind: "other-module",
    // The tail of the title reads better than a 5-digit id; fall back to the id without one.
    label: moduleShortLabel({ title, moduleId: first }),
    // Opens the first owning module; the "+N" remainder is listed when the row expands.
    href: moduleDescriptionPath(first),
    hrefLabel: moduleHoverLabel({ title, moduleId: first }),
    title,
    extraOwners: rest.length,
  };
}

/** Where a concept card comes from: this module, MathHub, another module, or nowhere yet. */
export function conceptSource(params: {
  entry: ReviewEntry<TeachingBlock>;
  sources: Record<string, ReferencedSource> | undefined;
  moduleId: string;
  /** Module titles by id, for the chip's hover text. */
  titles?: Record<string, string>;
  /** The lookup failed: stop showing "looking up…" for concepts it never answered. */
  failed?: boolean;
}): ConceptSource {
  const { entry, sources, moduleId, titles, failed } = params;
  if (entry.kind === "own") return { kind: "this-module", label: "this module" };
  const source = sources?.[entry.uri];
  if (!source) return failed ? UNKNOWN_SOURCE : PENDING_SOURCE;
  if (source.kind === "mathhub") {
    return {
      kind: "mathhub",
      label: "MathHub",
      href: source.href,
      hrefLabel: "MathHub page for this concept",
    };
  }
  if (source.kind === "modules") return moduleChip(source.moduleIds, moduleId, titles);
  return UNKNOWN_SOURCE;
}

/** Text a row is matched against: the concept name, its URI, and any definition text. */
export type ReviewSearchText<B extends TeachingBlock> = (entry: ReviewEntry<B>) => readonly string[];

/**
 * Narrows every group by the search box. Applied before virtualization.
 */
export function filterReviewPanel<B extends TeachingBlock>(params: {
  panel: ReviewPanel<B>;
  query: string;
  searchText: ReviewSearchText<B>;
}): ReviewPanel<B> {
  const query = params.query.trim().toLowerCase();
  const filter = (entries: ReviewEntry<B>[]) =>
    query
      ? entries.filter((entry) =>
          params
            .searchText(entry)
            .some((value) => value.toLowerCase().includes(query)),
        )
      : entries;
  return {
    unclassified: filter(params.panel.unclassified),
    teachingPromise: filter(params.panel.teachingPromise),
    otherCompetency: filter(params.panel.otherCompetency),
    prereq: filter(params.panel.prereq),
  };
}

/** Groups the filter emptied: a search that matches nothing must not show four empty groups. */
export function hiddenGroups<B extends TeachingBlock>(params: {
  panel: ReviewPanel<B>;
  query: string;
}): Set<ReviewGroupKey> {
  const hidden = new Set<ReviewGroupKey>();
  if (params.query.trim()) {
    for (const group of REVIEW_GROUPS) {
      if (params.panel[group].length === 0) hidden.add(group);
    }
  }
  return hidden;
}

/** One flat list of group headers and rows, so the panel virtualizes as a single column. */
export type ReviewPanelItem<B extends TeachingBlock> =
  | {
      type: "group";
      group: ReviewGroupKey;
      /** Review section the group's rows belong to; `undefined` for Unclassified. */
      status: TeachingStatus | undefined;
      open: boolean;
      /** Concept count shown beside the heading. */
      total: number;
    }
  | {
      type: "entry";
      group: ReviewGroupKey;
      status: TeachingStatus | undefined;
      entry: ReviewEntry<B>;
    }
  | { type: "empty"; group: ReviewGroupKey };

export function buildReviewItems<B extends TeachingBlock>(params: {
  panel: ReviewPanel<B>;
  collapsed: ReadonlySet<ReviewGroupKey>;
  /** Groups with no visible entries are hidden entirely (an emptied search). */
  hidden: ReadonlySet<ReviewGroupKey>;
}): ReviewPanelItem<B>[] {
  const items: ReviewPanelItem<B>[] = [];
  for (const group of REVIEW_GROUPS) {
    if (params.hidden.has(group)) continue;
    const entries = params.panel[group];
    const open = !params.collapsed.has(group);
    items.push({
      type: "group",
      group,
      status: reviewGroupStatus(group),
      open,
      total: entries.length,
    });
    if (!open) continue;
    if (entries.length === 0) {
      items.push({ type: "empty", group });
      continue;
    }
    for (const entry of entries) {
      items.push({ type: "entry", group, status: reviewGroupStatus(group), entry });
    }
  }
  return items;
}

/** Filter + collapse + hide in one pass: everything the virtualized list needs. */
export function buildReviewPanelView<B extends TeachingBlock>(params: {
  panel: ReviewPanel<B>;
  query: string;
  searchText: ReviewSearchText<B>;
  collapsed: ReadonlySet<ReviewGroupKey>;
}): ReviewPanelItem<B>[] {
  const filtered = filterReviewPanel({
    panel: params.panel,
    query: params.query,
    searchText: params.searchText,
  });
  return buildReviewItems({
    panel: filtered,
    collapsed: params.collapsed,
    hidden: hiddenGroups({ panel: filtered, query: params.query }),
  });
}

/**
 * What the one collapse/expand-all control should do next. It only offers "expand all" once
 * everything is collapsed; any partially open state offers "collapse all", so one click always
 * reaches the tidier state instead of toggling everything to the opposite extreme.
 */
export function nextCollapseAllAction(
  collapsed: ReadonlySet<ReviewGroupKey>,
): "collapse" | "expand" {
  const everyGroupCollapsed = REVIEW_GROUPS.every((group) => collapsed.has(group));
  return everyGroupCollapsed ? "expand" : "collapse";
}

/** Applies the control's next action and returns the resulting collapsed set. */
export function applyCollapseAll(
  collapsed: ReadonlySet<ReviewGroupKey>,
): Set<ReviewGroupKey> {
  return nextCollapseAllAction(collapsed) === "expand"
    ? new Set()
    : new Set(REVIEW_GROUPS);
}


export function parseCollapsedGroups(raw: string | null): Set<ReviewGroupKey> {
  const fallback = new Set(REVIEW_GROUPS.filter((group) => !DEFAULT_OPEN_GROUPS.includes(group)));
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    return new Set(REVIEW_GROUPS.filter((group) => parsed.includes(group)));
  } catch {
    return fallback;
  }
}

export function toggleCollapsedGroup(
  collapsed: ReadonlySet<ReviewGroupKey>,
  group: ReviewGroupKey,
): Set<ReviewGroupKey> {
  const next = new Set(collapsed);
  if (next.has(group)) next.delete(group);
  else next.add(group);
  return next;
}

/** The Review section of a status group a row belongs to, for scoped dimension display. */
export function reviewGroupStatus(group: ReviewGroupKey): TeachingStatus | undefined {
  return group === "unclassified" ? undefined : group;
}

/** Stable identity of a row across group rebuilds (a mixed concept appears in several groups). */
export function entryKey(entry: ReviewEntry<TeachingBlock>): string {
  return entry.kind === "own" ? `own:${entry.block.id}` : `${entry.kind}:${entry.uri}`;
}
