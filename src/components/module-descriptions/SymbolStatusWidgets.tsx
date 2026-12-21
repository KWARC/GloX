import { BloomDimensionButtons } from "@/components/module-descriptions/BloomDimensionButtons";
import { useSymbolStatus } from "@/hooks/module-descriptions/useSymbolStatus";
import {
  BLOOM_DIMENSIONS,
  BLOOM_ORDER,
  statusBySymbol,
  STATUS_EMOJI,
  SYMBOL_STATUS_LABELS,
  symbolNameFromUri,
  type SymbolStatus,
  type TripleLike,
} from "@/lib/moduleTeachingPromise";
import {
  Alert,
  Box,
  Button,
  Divider,
  Group,
  Popover,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { useMemo, useState } from "react";

export type WidgetSymbol = { uri: string; label: string; declaredHere?: boolean };

const STATUS_OPTIONS: SymbolStatus[] = ["main", "anticipated", "prereq", "none"];

type SymbolStatusWidgetsProps = {
  moduleId: string;
  moduleDescriptionId: string;
  symbols: WidgetSymbol[];
  triples: readonly TripleLike[];
  /** No top margin; for use in place of a card title. */
  inline?: boolean;
  /** Symbols some definition of this module declares: choosing "none" leaves the concept unclassified. Others are removed. */
  ownedUris?: ReadonlySet<string>;
};

/**
 * One button per symbol, with selected dimensions and status around the concept name.
 * Editing controls live in its dropdown.
 */
export function SymbolStatusWidgets({
  moduleId,
  moduleDescriptionId,
  symbols,
  triples,
  inline = false,
  ownedUris,
}: SymbolStatusWidgetsProps) {
  const { setStatus, setDimension, pendingUris, error } = useSymbolStatus({
    moduleId,
    moduleDescriptionId,
  });
  const [copiedUri, setCopiedUri] = useState<string | null>(null);
  const [openUri, setOpenUri] = useState<string | null>(null);
  const statuses = useMemo(() => statusBySymbol(triples), [triples]);
  const dimensionsBySymbol = useMemo(
    () => new Map(triples.map(({ object, dimensions }) => [object, dimensions])),
    [triples],
  );

  async function copyUri(uri: string) {
    try {
      await navigator.clipboard.writeText(uri);
      setCopiedUri(uri);
      setTimeout(() => setCopiedUri((current) => (current === uri ? null : current)), 1500);
    } catch {
      setCopiedUri(null);
    }
  }

  if (symbols.length === 0) return null;

  // Definienda (declared here, bold) first, then a divider, then symrefs, all in one wrapping row.
  const definienda = symbols.filter((symbol) => symbol.declaredHere);
  const symrefs = symbols.filter((symbol) => !symbol.declaredHere);

  function renderSymbol(symbol: WidgetSymbol) {
    const status = statuses.get(symbol.uri) ?? "none";
    const pending = pendingUris.includes(symbol.uri);
    const name = symbolNameFromUri(symbol.uri, symbol.label);
    const dimensions = dimensionsBySymbol.get(symbol.uri) ?? [];
    const selected = BLOOM_ORDER.filter((dimension) => dimensions.includes(dimension));
    const selectionLabel = selected.map((dimension) => BLOOM_DIMENSIONS[dimension].label).join(", ");
    const opened = openUri === symbol.uri;
    return (
        <Popover key={symbol.uri} position="bottom-start" withinPortal shadow="md" trapFocus returnFocus
          opened={opened}
          onChange={(open) => setOpenUri((current) => open ? symbol.uri : current === symbol.uri ? null : current)}
        >
          <Popover.Target>
            <Tooltip
              label={copiedUri === symbol.uri ? "URI copied" : symbol.uri}
              disabled={opened}
              withArrow
              openDelay={300}
              multiline
              maw={420}
              style={{ wordBreak: "break-all" }}
            >
              <Button
                type="button"
                onClick={() => setOpenUri((current) => current === symbol.uri ? null : symbol.uri)}
                size={inline ? "compact-md" : "compact-xs"}
                variant="default"
                c={inline ? "black" : undefined}
                fw={inline || symbol.declaredHere ? 700 : 400}
                px={inline ? 4 : undefined}
                aria-busy={pending}
                aria-label={[name, SYMBOL_STATUS_LABELS[status], selectionLabel].filter(Boolean).join(" — ")}
                leftSection={<span aria-hidden>{STATUS_EMOJI[status]}</span>}
                rightSection={selected.length > 0 && (
                  <Group gap={2} wrap="nowrap">
                    {selected.map((dimension) => (
                      <img key={dimension} src={`/bloom-dimensions/${BLOOM_DIMENSIONS[dimension].label}.svg`}
                        alt="" width={12} height={12} />
                    ))}
                  </Group>
                )}
              >
                {name}
              </Button>
            </Tooltip>
          </Popover.Target>
          <Popover.Dropdown aria-label={`Classification for ${name}`} p="xs">
            <Stack gap={4}>
              {STATUS_OPTIONS.map((option) => (
                <Button
                  key={option}
                  type="button"
                  size="compact-sm"
                  variant={option === status ? "light" : "subtle"}
                  color={option === status ? "blue" : "gray"}
                  justify="flex-start"
                  leftSection={<span aria-hidden>{STATUS_EMOJI[option]}</span>}
                  aria-pressed={option === status}
                  disabled={pending}
                  onClick={() => {
                    setOpenUri(null);
                    if (option !== status) setStatus(symbol.uri, option);
                  }}
                  fw={option === status ? 700 : 400}
                >
                  {option === "none"
                    ? ownedUris?.has(symbol.uri) ? "Unclassified" : "Remove"
                    : SYMBOL_STATUS_LABELS[option]}
                </Button>
              ))}
              <Divider />
              <BloomDimensionButtons
                concept={name}
                dimensions={dimensions}
                pending={pending}
                unclassified={status === "none"}
                onChange={(dimension, checked) => setDimension(symbol.uri, dimension, checked)}
              />
              <Divider />
              <Button type="button" size="compact-sm" variant="subtle" color="gray"
                justify="flex-start" leftSection={<span aria-hidden>📋</span>} onClick={() => {
                  setOpenUri(null);
                  void copyUri(symbol.uri);
                }}>
                Copy URI
              </Button>
            </Stack>
          </Popover.Dropdown>
        </Popover>
    );
  }

  return (
    <Box mt={inline ? 0 : "xs"} data-testid="symbol-status-widgets">
      {error && (
        <Alert color="red" p="xs" mb="xs">
          {error.message}
        </Alert>
      )}
      <Group gap={4}>
        {definienda.map(renderSymbol)}
        {definienda.length > 0 && symrefs.length > 0 && (
          <Text c="dimmed" size="sm" aria-hidden mx={2}>
            |
          </Text>
        )}
        {symrefs.map(renderSymbol)}
      </Group>
    </Box>
  );
}
