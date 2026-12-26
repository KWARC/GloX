import type { FloDownSymbolContext } from "@/components/FtmlPreview";
import { AddConceptDialog } from "@/components/module-descriptions/AddConceptDialog";
import {
  itemKey,
  ReviewItemView,
  type ReviewRowContext,
} from "@/components/module-descriptions/ReviewPanelItem";
import type { ModuleDefinitionBlock } from "@/lib/moduleDefinitionExtracts";
import {
  applyCollapseAll,
  buildReviewPanelView,
  entryKey,
  nextCollapseAllAction,
  parseCollapsedGroups,
  REVIEW_COLLAPSED_GROUPS_KEY,
  REVIEW_GROUPS,
  toggleCollapsedGroup,
  type ReferencedSource,
  type ReviewGroupKey,
  type ReviewPanelItem,
  type ReviewSearchText,
} from "@/lib/moduleReviewPanel";
import {
  blockSymbols,
  buildReviewPanel,
  moduleSymbolUris,
  type TeachingStatus,
  type TripleLike,
} from "@/lib/moduleTeachingPromise";
import type { FloDownStatement } from "@/types/floDown.types";
import {
  resolveConceptModules,
  resolveModuleTitles,
  resolveReferencedConcepts,
  type ConceptModule,
} from "@/serverFns/moduleDescription.server";
import { Box, Button, Group, Paper, ScrollArea, TextInput } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { IconChevronsDown, IconChevronsUp, IconSearch } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";

type ModuleReviewPanelProps = {
  moduleId: string;
  moduleDescriptionId: string;
  definitionBlocks: ModuleDefinitionBlock[];
  statements: FloDownStatement[];
  triples: readonly TripleLike[];
  symbolContext?: FloDownSymbolContext;
  /** Module language; the MathHub definition in this language is shown first. */
  language?: string;
  /** Panel width in pixels on desktop; the route's splitter owns it. Defaults to the old width. */
  width?: number;
};

const PANEL_WIDTH = 440;
const GROUP_ROW_HEIGHT = 32;
const EMPTY_ROW_HEIGHT = 24;
/** Collapsed rows are one line; expanded rows are measured once mounted. */
const ESTIMATED_ROW_HEIGHT = 34;
const ROW_GAP = 4;
/**
 * Above this many rows the list virtualizes. Below it, plain rendering keeps DOM order, focus, and
 * `aria-expanded` predictable; a curated module usually stays under it.
 */
const VIRTUALIZE_THRESHOLD = 150;

/** Text a row matches against: definition text plus concept names, or the referenced concept. */
const searchText: ReviewSearchText<ModuleDefinitionBlock> = (entry) =>
  entry.kind === "own"
    ? [entry.block.originalText, ...blockSymbols(entry.block).map((symbol) => symbol.label)]
    : [entry.label, entry.uri];

/** Referenced URIs per request: well under the server's `MAX_REFERENCED_URIS`. */
const SOURCE_CHUNK_SIZE = 200;

/** Splits a list into fixed-size chunks. */
function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}

/** Review-mode right panel (S-MOD-37): collapsible Unclassified, Teaching promise, Other competency, Prereq groups. */
export function ModuleReviewPanel({
  moduleId,
  moduleDescriptionId,
  definitionBlocks,
  statements,
  triples,
  symbolContext,
  language = "de",
  width = PANEL_WIDTH,
}: ModuleReviewPanelProps) {
  const isTablet = useMediaQuery("(max-width: 768px)");
  const viewportRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<ReviewGroupKey>>(() =>
    parseCollapsedGroups(null),
  );
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  /** Group whose add-concept dialog is open; `null` when closed. */
  const [addTarget, setAddTarget] = useState<TeachingStatus | null>(null);

  // One browser-wide preference, read after mount so the server markup stays stable.
  useEffect(() => {
    setCollapsed(parseCollapsedGroups(window.localStorage.getItem(REVIEW_COLLAPSED_GROUPS_KEY)));
  }, []);

  const panel = useMemo(
    () => buildReviewPanel({ blocks: definitionBlocks, triples, statements }),
    [definitionBlocks, triples, statements],
  );

  // Symbols this module uses: "none" leaves them unclassified, it never removes them.
  const ownedUris = useMemo(
    () => moduleSymbolUris({ statements, blocks: definitionBlocks }),
    [statements, definitionBlocks],
  );

  // Only concepts whose card can show a body are looked up: referenced ones.
  const referencedUris = useMemo(
    () => [
      ...new Set(
        REVIEW_GROUPS.flatMap((group) =>
          panel[group].flatMap((entry) => (entry.kind === "referenced" ? [entry.uri] : [])),
        ),
      ),
    ],
    [panel],
  );

  const { data: sources, isError: sourcesFailed } = useQuery({
    queryKey: ["referenced-concepts", [...referencedUris].sort()],
    // Chunked so every concept resolves; the server caps each request on its own.
    queryFn: async () => {
      const chunks = chunk(referencedUris, SOURCE_CHUNK_SIZE);
      const results = await Promise.all(
        chunks.map((uris) => resolveReferencedConcepts({ data: { uris } })),
      );
      return Object.assign({}, ...results) as Record<string, ReferencedSource>;
    },
    enabled: referencedUris.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  // Only expanded rows show module relationships, so only their concepts are looked up.
  const expandedUris = useMemo(() => {
    const uris = new Set<string>();
    for (const group of REVIEW_GROUPS) {
      for (const entry of panel[group]) {
        if (entry.kind === "own") continue;
        if (expandedKeys.has(entryKey(entry))) uris.add(entry.uri);
      }
    }
    return [...uris];
  }, [panel, expandedKeys]);

  const { data: conceptModules, isFetching: modulesLoading } = useQuery({
    queryKey: ["concept-modules", [...expandedUris].sort()],
    queryFn: async () => {
      const chunks = chunk(expandedUris, SOURCE_CHUNK_SIZE);
      const results = await Promise.all(
        chunks.map((uris) => resolveConceptModules({ data: { symbolUris: uris } })),
      );
      return Object.assign({}, ...results) as Record<string, ConceptModule[]>;
    },
    enabled: expandedUris.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  // Module ids that a chip could show, so hovering one can name the module.
  const chipModuleIds = useMemo(() => {
    const ids = new Set<string>();
    for (const group of REVIEW_GROUPS) {
      for (const entry of panel[group]) {
        if (entry.kind === "own") continue;
        const source = sources?.[entry.uri];
        if (source?.kind === "modules") for (const id of source.moduleIds) ids.add(id);
      }
    }
    return [...ids];
  }, [panel, sources]);

  const { data: moduleTitles } = useQuery({
    queryKey: ["module-titles", [...chipModuleIds].sort()],
    queryFn: () => resolveModuleTitles({ data: { moduleIds: chipModuleIds } }),
    enabled: chipModuleIds.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  const items = useMemo(
    () =>
      buildReviewPanelView({
        panel,
        query,
        collapsed,
        searchText,
      }),
    [panel, query, collapsed],
  );


  function toggleGroup(group: ReviewGroupKey) {
    setCollapsed((current) => {
      const next = toggleCollapsedGroup(current, group);
      window.localStorage.setItem(REVIEW_COLLAPSED_GROUPS_KEY, JSON.stringify([...next]));
      return next;
    });
  }

  // One control for all four groups; it flips only once everything is collapsed.
  const collapseAction = nextCollapseAllAction(collapsed);

  function toggleAllGroups() {
    setCollapsed((current) => {
      const next = applyCollapseAll(current);
      window.localStorage.setItem(REVIEW_COLLAPSED_GROUPS_KEY, JSON.stringify([...next]));
      return next;
    });
    setExpandedKeys(new Set());
  }

  const context: ReviewRowContext = {
    moduleId,
    moduleDescriptionId,
    triples,
    ownedUris,
    symbolContext,
    language,
    sources: sources as Record<string, ReferencedSource> | undefined,
    sourcesFailed,
    expandedKeys,
    onToggleExpanded: (key) =>
      setExpandedKeys((current) => {
        const next = new Set(current);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      }),
    onToggleGroup: toggleGroup,
    onAddConcept: (group) => setAddTarget(group),
    conceptModules,
    conceptModulesLoading: modulesLoading,
    moduleTitles,
  };
  return (
    <Paper
      w={isTablet ? undefined : width}
      shadow="xs"
      withBorder
      radius="md"
      style={{
        minHeight: isTablet ? "50%" : undefined,
        height: isTablet ? undefined : "100%",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Group gap="xs" wrap="nowrap" p={6} pb={2}>
        <TextInput
          size="xs"
          flex={1}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Filter concepts"
          aria-label="Filter concepts"
          leftSection={<IconSearch size={12} />}
          leftSectionWidth={24}
          leftSectionPointerEvents="none"
        />
        <Button
          size="compact-xs"
          variant="default"
          onClick={toggleAllGroups}
          aria-label={
            collapseAction === "expand" ? "Expand all groups" : "Collapse all groups"
          }
          title={collapseAction === "expand" ? "Expand all groups" : "Collapse all groups"}
          leftSection={
            collapseAction === "expand" ? (
              <IconChevronsDown size={12} aria-hidden />
            ) : (
              <IconChevronsUp size={12} aria-hidden />
            )
          }
          px={6}
        >
          {collapseAction === "expand" ? "Expand all" : "Collapse all"}
        </Button>
      </Group>

      <ScrollArea style={{ flex: 1 }} viewportRef={viewportRef} data-testid="review-scroll">
        {items.length > VIRTUALIZE_THRESHOLD ? (
          <VirtualReviewList items={items} context={context} scrollRef={viewportRef} width={width} />
        ) : (
          <Box px={6} pb={6}>
            {items.map((item) => (
              <Box key={itemKey(item)} py={ROW_GAP / 2}>
                <ReviewItemView item={item} context={context} />
              </Box>
            ))}
          </Box>
        )}
      </ScrollArea>

      {addTarget && (
        <AddConceptDialog
          opened
          onClose={() => setAddTarget(null)}
          group={addTarget}
          moduleId={moduleId}
          moduleDescriptionId={moduleDescriptionId}
        />
      )}
    </Paper>
  );
}


function VirtualReviewList({
  items,
  context,
  scrollRef,
  width,
}: {
  items: ReviewPanelItem<ModuleDefinitionBlock>[];
  context: ReviewRowContext;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  width: number;
}) {
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    initialRect: { width, height: 800 },
    estimateSize: (index) => {
      const item = items[index];
      if (item.type === "group") return GROUP_ROW_HEIGHT;
      if (item.type === "empty") return EMPTY_ROW_HEIGHT;
      return ESTIMATED_ROW_HEIGHT;
    },
    getItemKey: (index) => itemKey(items[index]),
    overscan: 8,
  });

  return (
    <Box style={{ height: virtualizer.getTotalSize(), position: "relative", width: "100%" }}>
      {virtualizer.getVirtualItems().map((virtualRow) => {
        const item = items[virtualRow.index];
        return (
          <Box
            key={virtualRow.key}
            data-index={virtualRow.index}
            ref={virtualizer.measureElement}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              transform: `translateY(${virtualRow.start}px)`,
              padding: `${ROW_GAP / 2}px 6px`,
            }}
          >
            <ReviewItemView item={item} context={context} />
          </Box>
        );
      })}
    </Box>
  );
}
