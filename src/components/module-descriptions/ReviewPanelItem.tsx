import type { FloDownSymbolContext } from "@/components/FtmlPreview";
import { FtmlPreview } from "@/components/FtmlPreview";
import {
  MathHubDefinitionPager,
  MathHubDefinitionViewer,
  useMathHubDefinitions,
} from "@/components/module-descriptions/MathHubDefinitionViewer";
import { ConceptModuleWidgets } from "@/components/module-descriptions/ConceptModuleWidgets";
import { ReviewConceptRow } from "@/components/module-descriptions/ReviewConceptRow";
import type { ModuleDefinitionBlock } from "@/lib/moduleDefinitionExtracts";
import type { ConceptModule } from "@/serverFns/moduleDescription.server";
import {
  conceptSource,
  entryKey,
  reviewGroupStatus,
  type ReferencedSource,
  type ReviewGroupKey,
  type ReviewPanelItem,
} from "@/lib/moduleReviewPanel";
import {
  STATUS_EMOJI,
  TEACHING_SECTION_HEADINGS,
  type ReviewEntry,
  type TeachingStatus,
  type TripleLike,
} from "@/lib/moduleTeachingPromise";
import { ActionIcon, Badge, Box, Group, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconChevronRight, IconPlus } from "@tabler/icons-react";

/** Everything a row needs from the panel; one object so rows stay stateless. */
export type ReviewRowContext = {
  moduleId: string;
  moduleDescriptionId: string;
  triples: readonly TripleLike[];
  ownedUris: ReadonlySet<string>;
  symbolContext?: FloDownSymbolContext;
  language: string;
  sources: Record<string, ReferencedSource> | undefined;
  /** The provenance lookup failed; pending concepts read as unknown instead of loading forever. */
  sourcesFailed?: boolean;
  /** Rows whose definition body is open; several concepts may be open at once. */
  expandedKeys: ReadonlySet<string>;
  onToggleExpanded: (key: string) => void;
  onToggleGroup: (group: ReviewGroupKey) => void;
  /** Opens the add-concept dialog for a status group; absent for Unclassified. */
  onAddConcept?: (group: TeachingStatus) => void;
  /** Modules that classify each expanded concept, keyed by symbol URI. */
  conceptModules?: Record<string, ConceptModule[]>;
  conceptModulesLoading?: boolean;
  /** Module titles by id, for the provenance chip's hover text. */
  moduleTitles?: Record<string, string>;
};

export function itemKey(item: ReviewPanelItem<ModuleDefinitionBlock>): string {
  if (item.type === "group") return `group:${item.group}`;
  if (item.type === "empty") return `empty:${item.group}`;
  return `${item.group}:${entryKey(item.entry)}`;
}

export function ReviewItemView({
  item,
  context,
}: {
  item: ReviewPanelItem<ModuleDefinitionBlock>;
  context: ReviewRowContext;
}) {
  if (item.type === "group") {
    return (
      <GroupHeader
        group={item.group}
        open={item.open}
        total={item.total}
        onToggle={() => context.onToggleGroup(item.group)}
        onAdd={
          context.onAddConcept && item.group !== "unclassified"
            ? () => context.onAddConcept?.(item.group as TeachingStatus)
            : undefined
        }
      />
    );
  }
  if (item.type === "empty") {
    return (
      <Text size="xs" c="dimmed" pl={18}>
        {item.group === "unclassified" ? "Nothing unclassified." : "None."}
      </Text>
    );
  }
  const key = entryKey(item.entry);
  const entry = item.entry;
  const expanded = context.expandedKeys.has(key);
  const source = entry.kind === "own" ? undefined : context.sources?.[entry.uri];
  // The definition list is fetched only while the row is open; the header shows its navigator.
  const mathhub = useMathHubDefinitions({
    symbolUri: entry.kind === "own" ? null : entry.uri,
    language: context.language,
    enabled: expanded && source?.kind === "mathhub",
  });
  return (
    <ReviewConceptRow
      entry={item.entry}
      reviewGroup={reviewGroupStatus(item.group)}
      source={conceptSource({
        entry: item.entry,
        sources: context.sources,
        moduleId: context.moduleId,
        titles: context.moduleTitles,
        failed: context.sourcesFailed,
      })}
      expanded={expanded}
      onToggle={() => context.onToggleExpanded(key)}
      moduleId={context.moduleId}
      moduleDescriptionId={context.moduleDescriptionId}
      triples={context.triples}
      ownedUris={context.ownedUris}
      headerExtra={<MathHubDefinitionPager state={mathhub} />}
      body={
        expanded ? (
          <ExpandedBody entry={item.entry} context={context} mathhub={mathhub} />
        ) : null
      }
    />
  );
}

/** The definition body, mounted only while the row is expanded and rendered inside the card. */
function ExpandedBody({
  entry,
  context,
  mathhub,
}: {
  entry: ReviewEntry<ModuleDefinitionBlock>;
  context: ReviewRowContext;
  mathhub: ReturnType<typeof useMathHubDefinitions>;
}) {
  const source = entry.kind === "own" ? undefined : context.sources?.[entry.uri];
  return (
    <Box
      p={6}
      data-testid="review-card-body"
      style={{ maxHeight: 320, overflowY: "auto", overflowX: "hidden" }}
    >
      {entry.kind === "own" && (
        <FtmlPreview
          docId={entry.block.id}
          ftmlAst={entry.block.statement}
          declaredSymbols={entry.block.declaredSymbols}
          declaredSymbolsInfo={entry.block.declaredSymbolsInfo}
          symbolContext={context.symbolContext}
        />
      )}
      {entry.kind !== "own" && source?.kind === "mathhub" && (
        <MathHubDefinitionViewer
          state={mathhub}
          moduleId={context.moduleId}
          moduleDescriptionId={context.moduleDescriptionId}
          symbolUri={entry.uri}
          triples={context.triples}
          ownedUris={context.ownedUris}
        />
      )}
      {entry.kind !== "own" && source?.kind === "modules" && (
        <FtmlPreview
          docId={source.block.id}
          ftmlAst={source.block.statement}
          declaredSymbols={source.block.declaredSymbols}
          declaredSymbolsInfo={source.block.declaredSymbolsInfo}
          symbolContext={context.symbolContext}
        />
      )}
      {entry.kind !== "own" && (!source || source.kind === "unknown") && (
        <Text size="xs" c="dimmed">
          {!source && !context.sourcesFailed
            ? "Looking up this concept…"
            : "Not found on MathHub or in any module."}
        </Text>
      )}
      {entry.kind !== "own" && (
        <Box mt={6}>
          <ConceptModuleWidgets
            modules={context.conceptModules?.[entry.uri] ?? []}
            loading={context.conceptModulesLoading}
          />
        </Box>
      )}
    </Box>
  );
}

function GroupHeader({
  group,
  open,
  total,
  onToggle,
  onAdd,
}: {
  group: ReviewGroupKey;
  open: boolean;
  total: number;
  onToggle: () => void;
  /** Omitted for Unclassified, which is a queue rather than a chosen category. */
  onAdd?: () => void;
}) {
  const emoji = STATUS_EMOJI[group === "unclassified" ? "none" : group];
  const heading = TEACHING_SECTION_HEADINGS[group];
  return (
    <Group
      gap={6}
      wrap="nowrap"
      py={4}
      w="100%"
      // The whole row toggles, as before. The add control stops propagation, and the buttons are
      // siblings rather than nested, so the markup stays valid.
      onClick={onToggle}
    >
      <UnstyledButton
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
        aria-expanded={open}
        aria-label={`${heading}, ${total} concepts`}
        style={{ display: "flex", alignItems: "center", gap: 6 }}
      >
        <IconChevronRight
          size={18}
          style={{
            transition: "transform 120ms ease",
            transform: open ? "rotate(90deg)" : undefined,
            flexShrink: 0,
          }}
        />
        <Text fw={700} size="md" aria-hidden>
          {emoji} {heading}
        </Text>
        <Badge size="sm" variant="light" color="gray">
          {total}
        </Badge>
      </UnstyledButton>
      {/* Directly beside the count, not at the row's end. */}
      {onAdd && (
        <Tooltip label={`Add a concept to ${heading}`} withArrow openDelay={300}>
          <ActionIcon
            type="button"
            variant="subtle"
            color="gray"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              onAdd();
            }}
            aria-label={`Add a concept to ${heading}`}
            data-testid="add-concept"
          >
            <IconPlus size={14} />
          </ActionIcon>
        </Tooltip>
      )}
      <Box style={{ flex: 1 }} />
    </Group>
  );
}
