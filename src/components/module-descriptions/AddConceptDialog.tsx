import { RenderDbSymbol, RenderSymbolicUri } from "@/components/RenderUri";
import { SymbolResult } from "@/components/SymbolResult";
import { SymbolicLinkPreview } from "@/components/SymbolicLinkPreview";
import { useSymbolStatus } from "@/hooks/module-descriptions/useSymbolStatus";
import {
  STATUS_EMOJI,
  SYMBOL_STATUS_LABELS,
  TEACHING_SECTION_HEADINGS,
  type TeachingStatus,
} from "@/lib/moduleTeachingPromise";
import {
  symbolSearchResultUri,
  type SymbolSearchResult,
} from "@/server/useSymbolSearch";
import { Alert, Box, Button, Group, Modal, Paper, Stack, Text } from "@mantine/core";
import { useEffect, useState } from "react";

type AddConceptDialogProps = {
  opened: boolean;
  onClose: () => void;
  /** The group whose category the chosen symbol is added to. */
  group: TeachingStatus;
  moduleId: string;
  moduleDescriptionId: string;
};

/**
 * The chosen symbol, shown the same way the Symbolic Reference flow shows its selection
 * (`RenderSymbolicUri` / `RenderDbSymbol`), so the two dialogs read alike.
 */
function SelectedSymbol({ symbol }: { symbol: SymbolSearchResult }) {
  return (
    <Paper withBorder p="sm" bg="green.0" radius="md" data-testid="add-concept-selection">
      <Text size="xs" fw={600} c="dimmed" mb={4}>
        Selected Symbol:
      </Text>
      {symbol.source === "MATHHUB" ? (
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <Box style={{ flex: 1, minWidth: 0 }}>
            <RenderSymbolicUri uri={symbol.uri} showRightLabel={false} />
          </Box>
          <Box style={{ flexShrink: 0, minWidth: 0 }}>
            <SymbolicLinkPreview uri={symbol.uri} />
          </Box>
        </Group>
      ) : (
        <RenderDbSymbol
          symbol={{
            symbolName: symbol.symbolName,
            source: "DB",
            futureRepo: symbol.futureRepo,
          }}
        />
      )}
    </Paper>
  );
}

/**
 * Adds a concept to one Review group by classifying it (S-MOD-37). The symbol may come from the
 * local catalog or from MathHub; either way `setModuleSymbolStatus` writes the teaching triples, so
 * a concept can be added without the module having declared it.
 */
export function AddConceptDialog({
  opened,
  onClose,
  group,
  moduleId,
  moduleDescriptionId,
}: AddConceptDialogProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SymbolSearchResult | null>(null);
  const { setStatus, pendingUris, error } = useSymbolStatus({ moduleId, moduleDescriptionId });

  // A fresh dialog must not inherit the previous search or selection.
  useEffect(() => {
    if (!opened) return;
    setQuery("");
    setSelected(null);
  }, [opened]);

  const heading = TEACHING_SECTION_HEADINGS[group];
  const pending = selected ? pendingUris.includes(symbolSearchResultUri(selected)) : false;

  function add() {
    if (!selected) return;
    setStatus(symbolSearchResultUri(selected), group);
    onClose();
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={`Add to ${STATUS_EMOJI[group]} ${heading}`}
      size="lg"
      centered
    >
      <Stack gap="sm">
        <Text size="xs" c="dimmed">
          Search the local catalog or MathHub. The concept is classified as{" "}
          <b>{SYMBOL_STATUS_LABELS[group]}</b> for this module; it does not need a definition here.
        </Text>

        <SymbolResult
          initialQuery={query}
          onQueryChange={(next) => {
            setQuery(next);
            setSelected(null);
          }}
          selectedSymbol={selected}
          onSelectSymbol={setSelected}
        />

        {selected && <SelectedSymbol symbol={selected} />}

        {error && (
          <Alert color="red" p="xs">
            {error.message}
          </Alert>
        )}

        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={add} disabled={!selected} loading={pending}>
            Add to {heading}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
