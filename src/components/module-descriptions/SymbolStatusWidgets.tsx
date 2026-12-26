import { BloomDimensionButtons } from "@/components/module-descriptions/BloomDimensionButtons";
import { useSymbolStatus } from "@/hooks/module-descriptions/useSymbolStatus";
import {
  BLOOM_DIMENSIONS,
  BLOOM_ORDER,
  categoriesBySymbol,
  STATUS_EMOJI,
  SYMBOL_STATUS_LABELS,
  symbolNameFromUri,
  type SymbolStatus,
  type TeachingStatus,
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

const STATUS_OPTIONS: SymbolStatus[] = ["teachingPromise", "otherCompetency", "prereq", "none"];

type SymbolStatusWidgetsProps = {
  moduleId: string;
  moduleDescriptionId: string;
  symbols: WidgetSymbol[];
  triples: readonly TripleLike[];
  /** No top margin; for use in place of a card title. */
  inline?: boolean;
  /**
   * Review-panel row density: only the first symbol is named and the rest collapse into a `+N`
   * badge, so a row stays one line whatever the definition declares.
   */
  dense?: boolean;
  /** Symbols this module uses retain an Unclassified entry after the last assignment is cleared. */
  ownedUris?: ReadonlySet<string>;
  /** Scope the trigger to its review section; the dropdown always edits the entire concept. */
  reviewGroup?: TeachingStatus;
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
  dense = false,
  ownedUris,
  reviewGroup,
}: SymbolStatusWidgetsProps) {
  const { setStatus, setDimension, setDimensionStatus, pendingUris, error } = useSymbolStatus({
    moduleId,
    moduleDescriptionId,
  });
  const [copiedUri, setCopiedUri] = useState<string | null>(null);
  const [openUri, setOpenUri] = useState<string | null>(null);
  const [advancedUri, setAdvancedUri] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const categoriesByUri = useMemo(() => categoriesBySymbol(triples), [triples]);

  function closeDropdown() {
    setOpenUri(null);
    setAdvancedUri(null);
  }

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

  const definienda = symbols.filter((symbol) => symbol.declaredHere);
  const symrefs = symbols.filter((symbol) => !symbol.declaredHere);
  const ordered = [...definienda, ...symrefs];
  // Dense rows show one concept and summarize the rest; the full list stays one click away.
  const visible = dense && !showAll ? ordered.slice(0, 1) : ordered;
  const hidden = ordered.slice(visible.length);

  function renderSymbol(symbol: WidgetSymbol) {
    const categories = [...(categoriesByUri.get(symbol.uri) ?? [])];
    const [status = "none", dimensions = []] = categories[0] ?? [];
    const mixed = categories.length > 1;
    const scoped = reviewGroup && categoriesByUri.get(symbol.uri)?.get(reviewGroup);
    const advanced = mixed || advancedUri === symbol.uri;
    const pending = pendingUris.includes(symbol.uri);
    const name = symbolNameFromUri(symbol.uri, symbol.label);
    const selected = BLOOM_ORDER.filter((dimension) => scoped
      ? scoped.has(dimension)
      : categories.some(([, group]) => group.has(dimension)));
    const selectionLabel = selected.map((dimension) => BLOOM_DIMENSIONS[dimension].label).join(", ");
    const breakdown = mixed && categories.map(([category, values]) =>
      `${SYMBOL_STATUS_LABELS[category]}: ${BLOOM_ORDER.filter((dimension) => values.has(dimension))
        .map((dimension) => BLOOM_DIMENSIONS[dimension].label).join(", ")}`,
    ).join("\n");
    const opened = openUri === symbol.uri;
    return (
        <Popover key={symbol.uri} position="bottom-start" withinPortal shadow="md" trapFocus returnFocus
          opened={opened}
          onChange={(open) => { if (!open && opened) closeDropdown(); }}
        >
          <Popover.Target>
            <Tooltip
              label={copiedUri === symbol.uri ? "URI copied" : breakdown ? `${symbol.uri}\n${breakdown}` : symbol.uri}
              disabled={opened}
              withArrow
              openDelay={300}
              multiline
              maw={420}
              style={{ overflowWrap: "anywhere", whiteSpace: "pre-line" }}
            >
              <Button
                type="button"
                onClick={() => opened ? closeDropdown() : setOpenUri(symbol.uri)}
                size={inline ? "compact-sm" : "compact-xs"}
                variant="default"
                c={inline ? "black" : undefined}
                fw={inline || symbol.declaredHere ? 700 : 400}
                px={inline ? 4 : undefined}
                aria-busy={pending}
                aria-label={[name, mixed ? "Mixed" : SYMBOL_STATUS_LABELS[status],
                  reviewGroup && scoped && mixed ? SYMBOL_STATUS_LABELS[reviewGroup] : "", selectionLabel].filter(Boolean).join(" — ")}
                leftSection={<span aria-hidden>{reviewGroup && scoped ? STATUS_EMOJI[reviewGroup] : mixed ? "🔀" : STATUS_EMOJI[status]}</span>}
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
              {!advanced && (
                <>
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
                        closeDropdown();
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
                    dimensions={[...dimensions]}
                    pending={pending}
                    unclassified={status === "none"}
                    onChange={(dimension, checked) => setDimension(symbol.uri, dimension, checked)}
                  />
                </>
              )}
              {!mixed && (
                <Button type="button" size="compact-sm" variant="subtle" color="gray"
                  justify="flex-start" aria-expanded={advanced}
                  onClick={() => setAdvancedUri(advanced ? null : symbol.uri)}>
                  {advanced ? "Use simple controls" : "Assign by dimension"}
                </Button>
              )}
              {advanced && (
                <Stack gap={4} aria-label="Assign by dimension">
                  {BLOOM_ORDER.map((dimension) => {
                    const label = BLOOM_DIMENSIONS[dimension].label;
                    const assigned = categories.find(([, values]) => values.has(dimension))?.[0] ?? "none";
                    return (
                      <Group key={dimension} justify="space-between" gap="xs" wrap="nowrap" role="group" aria-label={label}>
                        <Text size="xs">{label}</Text>
                        <Group gap={2} wrap="nowrap">
                          {STATUS_OPTIONS.map((option) => (
                            <Tooltip key={option} label={SYMBOL_STATUS_LABELS[option]}>
                              <Button type="button" size="compact-xs" px={5}
                                variant={option === assigned ? "light" : "subtle"}
                                color={option === assigned ? "blue" : "gray"}
                                aria-label={`${label}: ${SYMBOL_STATUS_LABELS[option]}`}
                                aria-pressed={option === assigned}
                                disabled={pending}
                                onClick={() => {
                                  if (option !== assigned) {
                                    setAdvancedUri(symbol.uri);
                                    setDimensionStatus(symbol.uri, dimension, option);
                                  }
                                }}>
                                <span aria-hidden>{STATUS_EMOJI[option]}</span>
                              </Button>
                            </Tooltip>
                          ))}
                        </Group>
                      </Group>
                    );
                  })}
                </Stack>
              )}
              <Divider />
              <Button type="button" size="compact-sm" variant="subtle" color="gray"
                justify="flex-start" leftSection={<span aria-hidden>📋</span>} onClick={() => {
                  closeDropdown();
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
    <Box mt={inline || dense ? 0 : "xs"} data-testid="symbol-status-widgets">
      {error && (
        <Alert color="red" p="xs" mb="xs">
          {error.message}
        </Alert>
      )}
      <Group gap={4} wrap={dense ? "nowrap" : "wrap"}>
        {visible.filter((symbol) => symbol.declaredHere).map(renderSymbol)}
        {visible.some((symbol) => symbol.declaredHere) && symrefs.length > 0 && (
          <Text c="dimmed" size="sm" aria-hidden mx={2}>
            |
          </Text>
        )}
        {visible.filter((symbol) => !symbol.declaredHere).map(renderSymbol)}
        {hidden.length > 0 && (
          <Tooltip
            label={hidden.map((symbol) => symbolNameFromUri(symbol.uri, symbol.label)).join(", ")}
            multiline
            maw={360}
            withArrow
            openDelay={300}
          >
            <Button
              type="button"
              size="compact-xs"
              variant="subtle"
              color="gray"
              onClick={() => setShowAll(true)}
              aria-label={`Show ${hidden.length} more concepts`}
            >
              +{hidden.length}
            </Button>
          </Tooltip>
        )}
      </Group>
    </Box>
  );
}
