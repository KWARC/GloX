import { ModuleReviewPanel } from "@/components/module-descriptions/ModuleReviewPanel";
import { PanelSplitter, usePanelSplit } from "@/components/module-descriptions/PanelSplitter";
import { SourceChip } from "@/components/module-descriptions/ReviewConceptRow";
import type { ModuleDefinitionBlock } from "@/lib/moduleDefinitionExtracts";
import { splitWidths } from "@/lib/modulePanelSplit";
import type { TripleLike } from "@/lib/moduleTeachingPromise";
import type { FloDownStatement } from "@/types/floDown.types";
import { Box, Paper, Stack, Text } from "@mantine/core";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

/** TEMPORARY harness for the review panel rows, chips, and the panel splitter. */
export const Route = createFileRoute("/review-harness")({ component: Harness });

const statement = { type: "root", content: [] } as unknown as FloDownStatement;
const uri = (name: string) => `https://mathhub.info/?a=FAU&m=test&s=${name}`;

function block(id: string): ModuleDefinitionBlock {
  return {
    id,
    originalText: `Definition ${id}`,
    statement,
    declaredSymbols: [uri(id)],
    futureRepo: "courses/FAU/module-descriptions",
    filePath: "defs",
    fileName: id,
    language: "de",
  };
}

const DEFINITIONS = [block("vorgestellt"), block("recognize")];
const TRIPLES: TripleLike[] = DEFINITIONS.map((item, index) => ({
  predicate: index === 0 ? "hasAnticipatedConcept" : "hasMainConcept",
  object: item.declaredSymbols[0],
  dimensions: ["remember" as const],
}));

function Harness() {
  const splitRef = useRef<HTMLDivElement>(null);
  const { rightPercent, setRightPercent, reset } = usePanelSplit();
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = splitRef.current;
    if (!element) return;
    setWidth(element.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const split = splitWidths(width, rightPercent);

  return (
    <Box h="100vh" p="md" style={{ display: "flex", gap: 16 }}>
      <Paper withBorder p="md" h="fit-content">
        <Text size="xs" c="dimmed" mb="xs">
          Chip states
        </Text>
        <Stack gap="xs" align="flex-start">
          <SourceChip source={{ kind: "mathhub", label: "MathHub", href: "https://mathhub.info/?a=FAU&m=test&s=Ring", hrefLabel: "MathHub page for this concept" }} />
          <SourceChip source={{ kind: "other-module", label: "42438", href: "/module-description/42438", hrefLabel: "module 42438" }} />
          <SourceChip source={{ kind: "this-module", label: "this module" }} />
        </Stack>
      </Paper>
      <Box
        ref={splitRef}
        data-testid="panel-split"
        style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "row" }}
      >
        <Paper
          withBorder
          p="md"
          style={{ width: split.left, minWidth: 0, overflow: "auto" }}
          data-testid="harness-left"
        >
          <Text fw={600}>Left panel</Text>
          <Text size="xs" c="dimmed">
            {split.left}px · split {Math.round(rightPercent)}% right
          </Text>
        </Paper>
        <PanelSplitter
          containerRef={splitRef}
          rightPercent={rightPercent}
          onResize={setRightPercent}
          onReset={reset}
        />
        <ModuleReviewPanel
          moduleId="121767"
          moduleDescriptionId="harness"
          definitionBlocks={DEFINITIONS}
          statements={[statement]}
          triples={TRIPLES}
          language="de"
          width={split.right}
        />
      </Box>
    </Box>
  );
}
