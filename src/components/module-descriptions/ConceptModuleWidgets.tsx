import type { ConceptModule } from "@/serverFns/moduleDescription.server";
import {
  moduleDescriptionPath,
  moduleHoverLabel,
  moduleShortLabel,
} from "@/lib/moduleReviewPanel";
import {
  BLOOM_DIMENSIONS,
  STATUS_EMOJI,
  SYMBOL_STATUS_LABELS,
} from "@/lib/moduleTeachingPromise";
import { Box, Button, Group, Text, Tooltip } from "@mantine/core";

type ConceptModuleWidgetsProps = {
  /** Modules that classify this concept; empty when none does. */
  modules: readonly ConceptModule[];
  loading?: boolean;
};

/** The status icon: the single category's emoji, or 🔀 when the module assigns several. */
function statusIcon(module: ConceptModule): string {
  if (module.mixed) return "🔀";
  const [first] = module.categories;
  return first ? STATUS_EMOJI[first.status] : STATUS_EMOJI.none;
}

function accessibleStatus(module: ConceptModule): string {
  if (module.mixed) {
    return module.categories
      .map((category) => `${SYMBOL_STATUS_LABELS[category.status]}: ${category.dimensions.map((d) => BLOOM_DIMENSIONS[d].label).join(", ")}`)
      .join("; ");
  }
  const [first] = module.categories;
  return first
    ? `${SYMBOL_STATUS_LABELS[first.status]} — ${first.dimensions.map((d) => BLOOM_DIMENSIONS[d].label).join(", ")}`
    : "";
}

/**
 * The modules that classify a concept, one button each: status icon, module id, and that module's
 * Bloom dimensions. Hovering names the module; clicking opens its description in a new tab.
 * Renders nothing when no module classifies the concept.
 */
export function ConceptModuleWidgets({ modules, loading = false }: ConceptModuleWidgetsProps) {
  if (loading || modules.length === 0) return null;
  return (
    <Group gap={4} data-testid="concept-module-widgets">
      {modules.map((module) => (
          <Tooltip
            key={module.moduleId}
            label={moduleHoverLabel(module)}
            withArrow
            openDelay={300}
            multiline
            maw={320}
          >
          <Button
            component="a"
            href={moduleDescriptionPath(module.moduleId)}
              target="_blank"
              rel="noopener noreferrer"
              size="compact-xs"
              variant="default"
              px={4}
              aria-label={`${moduleHoverLabel(module)} — ${accessibleStatus(module)} (opens in a new tab)`}
              data-testid="concept-module-widget"
              data-module-id={module.moduleId}
              data-mixed={module.mixed ? "true" : "false"}
            >
              <Group gap={4} wrap="nowrap">
                <span aria-hidden>{statusIcon(module)}</span>
                <Text size="10px" fw={500} style={{ whiteSpace: "nowrap" }}>
                  {moduleShortLabel(module)}
                </Text>
                {module.dimensions.length > 0 && (
                  <Box component="span" style={{ display: "flex", gap: 1 }} aria-hidden>
                    {module.dimensions.map((dimension) => (
                      <img
                        key={dimension}
                        src={`/bloom-dimensions/${BLOOM_DIMENSIONS[dimension].label}.svg`}
                        alt=""
                        width={10}
                        height={10}
                      />
                    ))}
                  </Box>
                )}
              </Group>
            </Button>
          </Tooltip>
      ))}
    </Group>
  );
}
