import { SymbolStatusWidgets } from "@/components/module-descriptions/SymbolStatusWidgets";
import { FtmlDefinitionFragment } from "@/components/module-descriptions/FtmlDefinitionFragment";
import { definitionLanguage, mathHubPageUrl } from "@/lib/mathhubDefinition";
import type { TripleLike } from "@/lib/moduleTeachingPromise";
import {
  getMathHubDefinition,
  listMathHubDefinitions,
} from "@/serverFns/moduleDescription.server";
import { Anchor, Box, Button, Group, Loader, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

type MathHubDefinitionViewerProps = {
  moduleId: string;
  moduleDescriptionId: string;
  symbolUri: string;
  language: string;
  triples: readonly TripleLike[];
  ownedUris: ReadonlySet<string>;
};

/**
 * A MathHub concept's definition(s): the rendered definition, with next / previous to move through
 * the definitions of the symbol, and a status widget for each definiendum and symref. Nothing is
 * added to the module until the reviewer picks a status.
 */
export function MathHubDefinitionViewer({
  moduleId,
  moduleDescriptionId,
  symbolUri,
  language,
  triples,
  ownedUris,
}: MathHubDefinitionViewerProps) {
  const [index, setIndex] = useState(0);

  const { data: definitionUris, isLoading: listLoading, error: listError } = useQuery({
    queryKey: ["mathhub-definition-uris", symbolUri, language],
    queryFn: () => listMathHubDefinitions({ data: { symbolUri, language } }),
    staleTime: 30 * 60 * 1000,
  });

  const current = definitionUris?.[Math.min(index, (definitionUris?.length ?? 1) - 1)];
  const { data: definition, isLoading: definitionLoading, error: definitionError } = useQuery({
    queryKey: ["mathhub-definition", current],
    queryFn: () => getMathHubDefinition({ data: { definitionUri: current! } }),
    enabled: Boolean(current),
    staleTime: 30 * 60 * 1000,
  });

  if (listLoading) return <Loader size="xs" mt="xs" />;
  if (listError) {
    return (
      <Text size="xs" c="red" mt="xs">
        Could not load MathHub definitions ({(listError as Error).message}). Reload the page.
      </Text>
    );
  }
  if (!definitionUris || definitionUris.length === 0) return null;

  const total = definitionUris.length;
  const position = Math.min(index, total - 1);
  const lang = current ? definitionLanguage(current) : null;

  // The concept itself is the card title; its other definienda and symrefs are what can be added.
  const definienda = (definition?.definienda ?? []).map((item) => ({
    ...item,
    declaredHere: true,
  }));
  const symrefs = (definition?.symrefs ?? []).map((item) => ({ ...item }));
  const widgets = [...definienda, ...symrefs].filter((item) => item.uri !== symbolUri);

  return (
    <Box mt="xs" data-testid="mathhub-definition" style={{ minWidth: 0, maxWidth: "100%" }}>
      {total > 1 && (
        <Group gap="xs" mb={4}>
          <Button
            size="compact-xs"
            variant="default"
            disabled={position === 0}
            onClick={() => setIndex(position - 1)}
          >
            ←
          </Button>
          <Anchor
            size="xs"
            c="dimmed"
            underline="always"
            href={current ? mathHubPageUrl(current) : undefined}
            target="_blank"
            rel="noopener noreferrer"
            title="Open this definition on MathHub"
            aria-label="Open this definition on MathHub"
          >
            {position + 1} of {total}
            {lang ? ` (${lang})` : ""}
          </Anchor>
          <Button
            size="compact-xs"
            variant="default"
            disabled={position >= total - 1}
            onClick={() => setIndex(position + 1)}
          >
            →
          </Button>
        </Group>
      )}
      {definitionLoading ? (
        <Loader size="xs" />
      ) : definition ? (
        <>
          <FtmlDefinitionFragment
            key={definition.uri}
            uri={definition.uri}
            html={definition.html}
            css={definition.css}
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
          Definition could not be loaded{definitionError ? ` (${(definitionError as Error).message})` : ""}.
        </Text>
      )}
    </Box>
  );
}
