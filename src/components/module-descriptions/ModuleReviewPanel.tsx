import { FtmlPreview, type FloDownSymbolContext } from "@/components/FtmlPreview";
import { MathHubDefinitionViewer } from "@/components/module-descriptions/MathHubDefinitionViewer";
import { SymbolStatusWidgets } from "@/components/module-descriptions/SymbolStatusWidgets";
import type { ModuleDefinitionBlock } from "@/lib/moduleDefinitionExtracts";
import {
  blockSymbols,
  buildReviewPanel,
  moduleSymbolUris,
  STATUS_EMOJI,
  TEACHING_SECTION_HEADINGS,
  type ReviewEntry,
  type TripleLike,
} from "@/lib/moduleTeachingPromise";
import type { FloDownStatement } from "@/types/floDown.types";
import { resolveReferencedConcepts } from "@/serverFns/moduleDescription.server";
import { Anchor, Badge, Box, Group, Paper, ScrollArea, Stack, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";

type ModuleReviewPanelProps = {
  moduleId: string;
  moduleDescriptionId: string;
  definitionBlocks: ModuleDefinitionBlock[];
  statements: FloDownStatement[];
  triples: readonly TripleLike[];
  symbolContext?: FloDownSymbolContext;
  /** Module language; the MathHub definition in this language is shown first. */
  language?: string;
};

type GroupKey = "main" | "anticipated" | "prereq";
const GROUPS: GroupKey[] = ["main", "anticipated", "prereq"];
const ALL_GROUPS = ["unclassified", ...GROUPS] as const;

/** Review-mode right panel (S-MOD-37): Unclassified, Main, Anticipated, Prerequisites. */
export function ModuleReviewPanel({
  moduleId,
  moduleDescriptionId,
  definitionBlocks,
  statements,
  triples,
  symbolContext,
  language = "de",
}: ModuleReviewPanelProps) {
  const isTablet = useMediaQuery("(max-width: 768px)");
  const panel = useMemo(
    () => buildReviewPanel({ blocks: definitionBlocks, triples, statements }),
    [definitionBlocks, triples, statements],
  );

  // Symbols this module uses: "none" leaves them unclassified, it never removes them.
  const ownedUris = useMemo(
    () => moduleSymbolUris({ statements, blocks: definitionBlocks }),
    [statements, definitionBlocks],
  );

  const referencedUris = useMemo(
    () =>
      ALL_GROUPS.flatMap((group) =>
        panel[group].flatMap((entry) => (entry.kind === "referenced" ? [entry.uri] : [])),
      ),
    [panel],
  );
  const { data: sources } = useQuery({
    queryKey: ["referenced-concepts", [...referencedUris].sort()],
    queryFn: () => resolveReferencedConcepts({ data: { uris: referencedUris } }),
    enabled: referencedUris.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  function renderCard(block: ModuleDefinitionBlock, group?: GroupKey) {
    return (
      <Paper key={block.id} withBorder p={6} radius="sm" data-testid="review-card">
        <FtmlPreview
          docId={block.id}
          ftmlAst={block.statement}
          declaredSymbols={block.declaredSymbols}
          declaredSymbolsInfo={block.declaredSymbolsInfo}
          symbolContext={symbolContext}
        />
        <SymbolStatusWidgets
          moduleId={moduleId}
          moduleDescriptionId={moduleDescriptionId}
          symbols={blockSymbols(block)}
          triples={triples}
          ownedUris={ownedUris}
          reviewGroup={group}
        />
      </Paper>
    );
  }

  function renderEntry(entry: ReviewEntry<ModuleDefinitionBlock>, group?: GroupKey) {
    if (entry.kind === "own") return renderCard(entry.block, group);
    if (entry.kind === "compact") return (
      <SymbolStatusWidgets
        key={entry.uri}
        moduleId={moduleId}
        moduleDescriptionId={moduleDescriptionId}
        symbols={[{ uri: entry.uri, label: entry.label }]}
        triples={triples}
        ownedUris={ownedUris}
        reviewGroup={entry.status}
        inline
      />
    );
    const source = sources?.[entry.uri];
    return (
      <Paper key={entry.uri} withBorder p={6} radius="sm" data-testid="referenced-card">
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xs">
          <Box style={{ minWidth: 0 }}>
          <SymbolStatusWidgets
            moduleId={moduleId}
            moduleDescriptionId={moduleDescriptionId}
            symbols={[{ uri: entry.uri, label: entry.label }]}
            triples={triples}
            ownedUris={ownedUris}
            reviewGroup={group}
            inline
          />
          </Box>
          {source?.kind === "mathhub" ? (
            <Anchor size="xs" style={{ whiteSpace: "nowrap" }} href={source.href} target="_blank" rel="noopener noreferrer">
              from mathhub
            </Anchor>
          ) : !source || source.kind === "unknown" ? (
            <Text size="xs" c="dimmed" ta="right">
              {source ? "not found on MathHub or in any module" : "looking up…"}
            </Text>
          ) : null}
        </Group>
        {source?.kind === "mathhub" && (
          <MathHubDefinitionViewer
            moduleId={moduleId}
            moduleDescriptionId={moduleDescriptionId}
            symbolUri={entry.uri}
            language={language}
            triples={triples}
            ownedUris={ownedUris}
          />
        )}
        {source?.kind === "modules" && (
          <Box mt="xs">
            <FtmlPreview
              docId={source.block.id}
              ftmlAst={source.block.statement}
              declaredSymbols={source.block.declaredSymbols}
              declaredSymbolsInfo={source.block.declaredSymbolsInfo}
              symbolContext={symbolContext}
            />
            <Group gap={6} mt="xs">
              <Text size="xs" c="dimmed">
                Defined in:
              </Text>
              {source.moduleIds.map((id) => (
                <Link
                  key={id}
                  to="/module-description/$moduleId"
                  params={{ moduleId: id }}
                  style={{ fontSize: "var(--mantine-font-size-xs)" }}
                >
                  {id}
                </Link>
              ))}
            </Group>
          </Box>
        )}
      </Paper>
    );
  }

  return (
    <Paper
      w={isTablet ? undefined : 440}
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
      <ScrollArea style={{ flex: 1 }}>
        <Stack gap="sm" p={6}>
          {ALL_GROUPS.map((group) => (
            <Box key={group}>
              <Group gap="xs" mb="xs">
                <Text fw={600} fz={24}>
                  {STATUS_EMOJI[group === "unclassified" ? "none" : group]}{" "}
                  {TEACHING_SECTION_HEADINGS[group]}
                </Text>
                <Badge variant="light">{panel[group].length}</Badge>
              </Group>
              <Stack gap={4}>
                {panel[group].length === 0 ? (
                  <Text size="sm" c="dimmed">
                    {group === "unclassified" ? "Nothing unclassified." : "None."}
                  </Text>
                ) : (
                  panel[group].map((entry) => renderEntry(entry, group === "unclassified" ? undefined : group))
                )}
              </Stack>
            </Box>
          ))}
        </Stack>
      </ScrollArea>
    </Paper>
  );
}
