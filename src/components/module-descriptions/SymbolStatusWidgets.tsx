import { useSymbolStatus } from "@/hooks/module-descriptions/useSymbolStatus";
import {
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
  Group,
  Menu,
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
 * One small button per symbol (Review mode): concept name plus the status emoji.
 * Clicking opens a menu with the four statuses.
 */
export function SymbolStatusWidgets({
  moduleId,
  moduleDescriptionId,
  symbols,
  triples,
  inline = false,
  ownedUris,
}: SymbolStatusWidgetsProps) {
  const { setStatus, pendingSymbolUri, error } = useSymbolStatus({
    moduleId,
    moduleDescriptionId,
  });
  const [copiedUri, setCopiedUri] = useState<string | null>(null);
  const statuses = useMemo(() => statusBySymbol(triples), [triples]);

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
    return (
        <Menu key={symbol.uri} position="bottom-start" withinPortal shadow="md">
          <Menu.Target>
            <Tooltip
              label={copiedUri === symbol.uri ? "URI copied" : symbol.uri}
              withArrow
              openDelay={300}
              multiline
              maw={420}
              style={{ wordBreak: "break-all" }}
            >
              <Button
                size={inline ? "compact-md" : "compact-xs"}
                variant="subtle"
                color={inline ? "dark" : "gray"}
                c={inline ? "black" : undefined}
                fw={inline || symbol.declaredHere ? 700 : 400}
                px={inline ? 4 : undefined}
                loading={pendingSymbolUri === symbol.uri}
              >
                {symbolNameFromUri(symbol.uri, symbol.label)} {STATUS_EMOJI[status]}
              </Button>
            </Tooltip>
          </Menu.Target>
          <Menu.Dropdown>
            {STATUS_OPTIONS.map((option) => (
              <Menu.Item
                key={option}
                onClick={() => setStatus(symbol.uri, option)}
                fw={option === status ? 700 : 400}
              >
                <Text size="sm" component="span">
                  {STATUS_EMOJI[option]}{" "}
                  {option === "none"
                    ? ownedUris?.has(symbol.uri)
                      ? "Unclassified"
                      : "Remove"
                    : SYMBOL_STATUS_LABELS[option]}
                </Text>
              </Menu.Item>
            ))}
            <Menu.Divider />
            <Menu.Item onClick={() => void copyUri(symbol.uri)}>
              <Text size="sm" component="span">
                📋 Copy URI
              </Text>
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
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
