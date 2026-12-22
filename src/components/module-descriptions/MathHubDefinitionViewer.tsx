import { FtmlDefinitionFragment } from "@/components/module-descriptions/FtmlDefinitionFragment";
import { SymbolStatusWidgets } from "@/components/module-descriptions/SymbolStatusWidgets";
import { definitionLanguage, mathHubPageUrl } from "@/lib/mathhubDefinition";
import type { TripleLike } from "@/lib/moduleTeachingPromise";
import {
  getMathHubDefinition,
  listMathHubDefinitions,
} from "@/serverFns/moduleDescription.server";
import { Anchor, Box, Button, Group, Loader, Text, Tooltip } from "@mantine/core";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

/** Everything the definition list and its navigator need, shared by the row header and body. */
export type MathHubDefinitionsState = ReturnType<typeof useMathHubDefinitions>;

/**
 * The definitions of a MathHub concept. `enabled` is false while the card is collapsed, so a
 * concept that is never expanded costs no MathHub request.
 *
 * The navigator and the rendered definition live in different parts of the card, so the state is a
 * hook the row can hand to both.
 */
export function useMathHubDefinitions(params: {
  /** `null` when the row is not a MathHub concept. */
  symbolUri: string | null;
  language: string;
  enabled: boolean;
}) {
  const { symbolUri, language, enabled } = params;
  const [index, setIndex] = useState(0);
  const active = enabled && Boolean(symbolUri);

  const { data: definitionUris, isLoading: listLoading, error: listError } = useQuery({
    queryKey: ["mathhub-definition-uris", symbolUri, language],
    queryFn: () => listMathHubDefinitions({ data: { symbolUri: symbolUri!, language } }),
    staleTime: 30 * 60 * 1000,
    enabled: active,
  });

  const total = definitionUris?.length ?? 0;
  const position = Math.min(index, Math.max(total - 1, 0));
  const current = definitionUris?.[position];
  const { data: definition, isLoading: definitionLoading, error: definitionError } = useQuery({
    queryKey: ["mathhub-definition", current],
    queryFn: () => getMathHubDefinition({ data: { definitionUri: current! } }),
    enabled: active && Boolean(current),
    staleTime: 30 * 60 * 1000,
  });

  return {
    enabled: active,
    total,
    position,
    currentUri: current,
    definition,
    listLoading: active && listLoading,
    definitionLoading,
    listError,
    definitionError,
    lang: current ? definitionLanguage(current) : null,
    next: () => setIndex(Math.min(position + 1, total - 1)),
    previous: () => setIndex(Math.max(position - 1, 0)),
    /** The navigator is only worth a row when there is something to navigate. */
    showPager: active && total > 1,
  };
}

/**
 * The `← 1 of 3 (de) →` navigator. It sits beside the concept widget in the row header so an
 * expanded card does not spend a whole line on it.
 */
export function MathHubDefinitionPager({ state }: { state: MathHubDefinitionsState }) {
  if (!state.showPager) return null;
  return (
    <Group gap={2} wrap="nowrap" align="center" data-testid="mathhub-definition-pager">
      <Tooltip label="Previous definition" withArrow openDelay={300}>
        <Button
          size="compact-xs"
          variant="subtle"
          color="gray"
          px={4}
          disabled={state.position === 0}
          onClick={(event) => {
            event.stopPropagation();
            state.previous();
          }}
          aria-label="Previous definition"
        >
          <IconChevronLeft size={12} />
        </Button>
      </Tooltip>
      <Tooltip
        label={`Open this definition on MathHub${state.lang ? ` (${state.lang})` : ""}`}
        withArrow
        openDelay={300}
      >
        <Anchor
          size="10px"
          c="dimmed"
          underline="always"
          href={state.currentUri ? mathHubPageUrl(state.currentUri) : undefined}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
          aria-label="Open this definition on MathHub"
          style={{ whiteSpace: "nowrap" }}
        >
          {state.position + 1} of {state.total}
          {state.lang ? ` (${state.lang})` : ""}
        </Anchor>
      </Tooltip>
      <Tooltip label="Next definition" withArrow openDelay={300}>
        <Button
          size="compact-xs"
          variant="subtle"
          color="gray"
          px={4}
          disabled={state.position >= state.total - 1}
          onClick={(event) => {
            event.stopPropagation();
            state.next();
          }}
          aria-label="Next definition"
        >
          <IconChevronRight size={12} />
        </Button>
      </Tooltip>
    </Group>
  );
}

type MathHubDefinitionViewerProps = {
  state: MathHubDefinitionsState;
  moduleId: string;
  moduleDescriptionId: string;
  symbolUri: string;
  triples: readonly TripleLike[];
  ownedUris: ReadonlySet<string>;
};

/**
 * A MathHub concept's rendered definition, with a status widget for each definiendum and symref.
 * Nothing is added to the module until the reviewer picks a status. The navigator is rendered by
 * the row header, not here.
 */
export function MathHubDefinitionViewer({
  state,
  moduleId,
  moduleDescriptionId,
  symbolUri,
  triples,
  ownedUris,
}: MathHubDefinitionViewerProps) {
  if (!state.enabled) return null;
  if (state.listLoading) return <Loader size="xs" />;
  if (state.listError) {
    return (
      <Text size="xs" c="red">
        Could not load MathHub definitions ({(state.listError as Error).message}). Reload the page.
      </Text>
    );
  }
  if (state.total === 0) return null;

  // The concept itself is the card title; its other definienda and symrefs are what can be added.
  const definienda = (state.definition?.definienda ?? []).map((item) => ({
    ...item,
    declaredHere: true,
  }));
  const symrefs = (state.definition?.symrefs ?? []).map((item) => ({ ...item }));
  const widgets = [...definienda, ...symrefs].filter((item) => item.uri !== symbolUri);

  return (
    <Box data-testid="mathhub-definition" style={{ minWidth: 0, maxWidth: "100%" }}>
      {state.definitionLoading ? (
        <Loader size="xs" />
      ) : state.definition ? (
        <>
          <FtmlDefinitionFragment
            key={state.definition.uri}
            uri={state.definition.uri}
            html={state.definition.html}
            css={state.definition.css}
          />
          <SymbolStatusWidgets
            moduleId={moduleId}
            moduleDescriptionId={moduleDescriptionId}
            symbols={widgets}
            triples={triples}
            ownedUris={ownedUris}
          />
        </>
      ) : (
        <Text size="xs" c="dimmed">
          Definition could not be loaded
          {state.definitionError ? ` (${(state.definitionError as Error).message})` : ""}.
        </Text>
      )}
    </Box>
  );
}
