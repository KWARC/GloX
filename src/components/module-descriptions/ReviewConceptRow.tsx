import type { ModuleDefinitionBlock } from "@/lib/moduleDefinitionExtracts";
import type { ConceptSource } from "@/lib/moduleReviewPanel";
import {
  blockSymbols,
  type ReviewEntry,
  type TeachingStatus,
  type TripleLike,
} from "@/lib/moduleTeachingPromise";
import { SymbolStatusWidgets } from "@/components/module-descriptions/SymbolStatusWidgets";
import { Badge, Box, Group, Paper, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconChevronRight, IconExternalLink } from "@tabler/icons-react";
import { useState, type MouseEvent, type ReactNode } from "react";

type ReviewConceptRowProps = {
  entry: ReviewEntry<ModuleDefinitionBlock>;
  /** Review section the row sits in; scopes the widget's dimensions to that category. */
  reviewGroup?: TeachingStatus;
  source: ConceptSource;
  expanded: boolean;
  onToggle: () => void;
  moduleId: string;
  moduleDescriptionId: string;
  triples: readonly TripleLike[];
  ownedUris: ReadonlySet<string>;
  /** Extra header content between the widget and the provenance chip (the definition navigator). */
  headerExtra?: ReactNode;
  /** Expanded definition body, rendered inside the card so it clearly belongs to this concept. */
  body?: ReactNode;
};

const SOURCE_COLOR: Record<ConceptSource["kind"], string> = {
  "this-module": "gray",
  mathhub: "blue",
  "other-module": "grape",
  unknown: "gray",
  pending: "gray",
};

/** Symbols a row shows: a definition's symbols, or the single referenced concept. */
function rowSymbols(entry: ReviewEntry<ModuleDefinitionBlock>) {
  if (entry.kind === "own") return blockSymbols(entry.block);
  return [{ uri: entry.uri, label: entry.label, declaredHere: entry.kind === "referenced" }];
}

/**
 * A click on the row toggles it, except on its own controls: the classification button opens the
 * status dropdown, the provenance chip may be a MathHub link, and expanding text should not
 * collapse the row out from under a selection.
 */
function isRowControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest("button, a, input, select, textarea, [data-row-control]"));
}

/**
 * One concept in the Review panel as a single line, cheap enough for thousands of rows.
 * The whole row is the expand/collapse control; its inner controls keep their own behaviour.
 */
export function ReviewConceptRow({
  entry,
  reviewGroup,
  source,
  expanded,
  onToggle,
  moduleId,
  moduleDescriptionId,
  triples,
  ownedUris,
  headerExtra,
  body,
}: ReviewConceptRowProps) {
  const [hovered, setHovered] = useState(false);
  const symbols = rowSymbols(entry);
  const name = symbols[0]?.label ?? (entry.kind === "own" ? entry.block.fileName : "");

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    if (isRowControl(event.target)) return;
    onToggle();
  }

  return (
    <Paper
      withBorder
      p={0}
      radius="sm"
      data-testid={entry.kind === "own" ? "review-card" : "referenced-card"}
      onClick={handleClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        cursor: "pointer",
        background: hovered ? "var(--mantine-color-gray-0)" : undefined,
        // Keep the expanded body's own scroll area inside the card's rounded border.
        overflow: "hidden",
      }}
    >
      <Group gap={2} wrap="nowrap" pr={4} align="center">
        <UnstyledButton
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={`${name} — ${expanded ? "hide" : "show"} definition`}
          p={4}
          style={{ display: "flex", alignItems: "center" }}
        >
          <IconChevronRight
            size={14}
            style={{
              transition: "transform 120ms ease",
              transform: expanded ? "rotate(90deg)" : undefined,
            }}
          />
        </UnstyledButton>
        <Box
          style={{
            minWidth: 0,
            flex: 1,
            display: "flex",
            alignItems: "center",
            gap: 4,
          }}
        >
          <Box style={{ minWidth: 0 }}>
            <SymbolStatusWidgets
              moduleId={moduleId}
              moduleDescriptionId={moduleDescriptionId}
              symbols={symbols}
              triples={triples}
              ownedUris={ownedUris}
              reviewGroup={reviewGroup}
              dense
            />
          </Box>
          {/* Directly right of the concept widget: the definition navigator. */}
          {headerExtra}
        </Box>
        <SourceChip source={source} />
      </Group>
      {body && (
        <Box
          data-row-control="body"
          style={{ borderTop: "1px solid var(--mantine-color-gray-3)" }}
        >
          {body}
        </Box>
      )}
    </Paper>
  );
}

/** Provenance chip: `this module`, `MathHub` (a link), another module's id, or not found. */
export function SourceChip({ source }: { source: ConceptSource }) {
  const chip = (
    <Badge
      size="xs"
      radius="sm"
      variant="light"
      color={SOURCE_COLOR[source.kind]}
      tt="none"
      fw={500}
      data-testid="concept-source"
      data-source-kind={source.kind}
      rightSection={
        source.href ? (
          <IconExternalLink size={10} aria-hidden data-testid="external-link-icon" />
        ) : undefined
      }
    >
      <Text size="10px" style={{ whiteSpace: "nowrap" }}>
        {source.label}
        {source.extraOwners ? ` +${source.extraOwners}` : ""}
      </Text>
    </Badge>
  );
  // A truncated title is not self-explanatory, so hovering names the module in full.
  const labelled = source.hrefLabel ? (
    <Tooltip label={source.hrefLabel} withArrow openDelay={300} multiline maw={320}>
      {chip}
    </Tooltip>
  ) : (
    chip
  );
  // A flex wrapper keeps the inline-grid badge centred; a block wrapper would add the line-box
  // baseline gap below it and push the chip off the row's centre line.
  return (
    <Box pr={4} style={{ display: "flex", alignItems: "center" }}>
      {source.href ? (
        <AnchorChip href={source.href} label={source.hrefLabel ?? source.label}>
          {labelled}
        </AnchorChip>
      ) : (
        labelled
      )}
    </Box>
  );
}

function AnchorChip({
  href,
  label,
  children,
}: {
  href: string;
  /** What the link opens, e.g. `MathHub page for this concept` or `module 42438`. */
  label: string;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} (opens in a new tab)`}
      title={`Open ${label} in a new tab`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        textDecoration: hovered ? "underline" : "none",
        // The chip leaves the page, so it must not look like the row's expand cursor.
        cursor: "alias",
      }}
    >
      {children}
    </a>
  );
}
