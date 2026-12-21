import { BLOOM_DIMENSIONS, BLOOM_ORDER, type BloomDimension } from "@/lib/moduleTeachingPromise";
import { ActionIcon, Group, Tooltip } from "@mantine/core";

export function BloomDimensionButtons({
  concept, dimensions, pending, unclassified = false, onChange,
}: {
  concept: string;
  dimensions: readonly BloomDimension[];
  pending: boolean;
  unclassified?: boolean;
  onChange: (dimension: BloomDimension, selected: boolean) => void;
}) {
  return (
    <Group aria-label={`Bloom dimensions for ${concept}`} role="group" gap={1} wrap="nowrap">
      {BLOOM_ORDER.map((dimension) => {
        const { label } = BLOOM_DIMENSIONS[dimension];
        const selected = dimensions.includes(dimension);
        const lastSelected = selected && dimensions.length === 1;
        const disabled = pending || unclassified || lastSelected;
        const hint = unclassified ? "Classify the concept first" : lastSelected ? "Keep at least one dimension" : null;
        return (
          <Tooltip key={dimension} label={hint ? `${label} — ${hint}` : label}
            events={{ hover: true, focus: true, touch: false }}>
            <ActionIcon
              type="button"
              size="sm"
              variant={selected ? "light" : "default"}
              color="blue"
              aria-label={label}
              aria-pressed={selected}
              aria-disabled={disabled}
              onClick={() => {
                if (!disabled) onChange(dimension, !selected);
              }}
            >
              <img src={`/bloom-dimensions/${label}.svg`} alt="" width={16} height={16}
                style={{ opacity: selected ? 1 : 0.7 }} />
            </ActionIcon>
          </Tooltip>
        );
      })}
    </Group>
  );
}
