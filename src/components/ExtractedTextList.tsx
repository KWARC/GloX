import { parseDeclaredSymbolsInfo } from "@/server/declaredSymbolsInfo";
import { ExtractedItem } from "@/server/text-selection";
import { blockTypeLabel, getTopLevelBlockType } from "@/types/blockType";
import {
  ActionIcon,
  Group,
  Paper,
  ScrollArea,
  Stack,
  Text,
  Textarea,
  Tooltip,
} from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useState, type MouseEvent, type ReactNode } from "react";
import {
  IconDog,
  IconArrowLeft,
  IconDeviceFloppy,
  IconPencil,
  IconSettings,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { FolderSymlink } from "lucide-react";
import { FtmlPreview, type FloDownSymbolContext } from "./FtmlPreview";

function DeclaredSymbolLink({
  symbolName,
  symbolUri,
}: {
  symbolName: string;
  symbolUri: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copyUri(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    await navigator.clipboard.writeText(symbolUri);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Tooltip
      label={copied ? "Copied!" : symbolUri}
      withArrow
      multiline
      maw={420}
    >
      <Text
        component="span"
        size="xs"
        c="blue"
        style={{ cursor: "pointer", textDecoration: "underline dotted" }}
        onClick={(event) => void copyUri(event)}
      >
        {symbolName}
      </Text>
    </Tooltip>
  );
}

function DeclaredSymbolsSummary({
  declaredSymbolsInfo,
}: {
  declaredSymbolsInfo?: ExtractedItem["declaredSymbolsInfo"];
}) {
  const symbols = parseDeclaredSymbolsInfo(declaredSymbolsInfo);
  if (!symbols.length) return null;

  return (
    <Text size="xs" c="dimmed" mt={4}>
      Declared:{" "}
      {symbols.map((symbol, index) => (
        <span key={symbol.symbolUri}>
          {index > 0 && ", "}
          <DeclaredSymbolLink
            symbolName={symbol.symbolName}
            symbolUri={symbol.symbolUri}
          />
        </span>
      ))}
    </Text>
  );
}

interface ExtractedTextPanelProps {
  isLocked?: boolean;
  compact?: boolean;
  extracts: ExtractedItem[];
  editingId: string | null;
  selectedId: string | null;
  onToggleEdit: (id: string) => void;
  onUpdate: (
    id: string,
    statement: ExtractedItem["statement"],
  ) => Promise<void>;
  onDownload?: (item: ExtractedItem) => void;
  onDelete: (id: string) => void;
  onSelection: (extractId: string) => void;
  onOpenSemanticPanel: (floDownBlockId: string) => void;
  onRecomputeReferences?: (floDownBlockId: string) => void;
  onOpenLatexPreview?: (item: ExtractedItem) => void;
  showPageNumber?: boolean;
  showFloDownBlockMeta?: boolean;
  onEditFloDownBlockMeta?: (item: ExtractedItem) => void;
  showFloDownBlockMetaIconOnly?: boolean;
  showJsonEdit?: boolean;
  showActions?: boolean;
  showDelete?: boolean;
  onGoToSourcePage?: (pageNumber: number) => void;
  itemLabels?: Record<string, string>;
  fillHeight?: boolean;
  symbolContext?: FloDownSymbolContext;
  /** Rendered at the bottom of each item (module Review mode symbol widgets). */
  renderFooter?: (item: ExtractedItem) => ReactNode;
}

export function ExtractedTextPanel({
  extracts,
  editingId,
  selectedId,
  onToggleEdit,
  onUpdate,
  onDelete,
  onSelection,
  onOpenSemanticPanel,
  onRecomputeReferences,
  showPageNumber = true,
  showFloDownBlockMeta = true,
  showFloDownBlockMetaIconOnly = false,
  showJsonEdit = true,
  showActions = true,
  showDelete = true,
  onGoToSourcePage,
  onEditFloDownBlockMeta,
  isLocked = false,
  compact = false,
  itemLabels,
  fillHeight = !compact,
  symbolContext,
  renderFooter,
}: ExtractedTextPanelProps) {
  const isMobile = useMediaQuery("(max-width: 768px)");
  const [jsonDrafts, setJsonDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  function openJsonEditor(item: ExtractedItem) {
    setJsonDrafts((current) => ({
      ...current,
      [item.id]: JSON.stringify(item.statement, null, 2),
    }));
    onToggleEdit(item.id);
  }

  async function saveJsonEditor(item: ExtractedItem) {
    try {
      const statement = JSON.parse(
        jsonDrafts[item.id] ?? JSON.stringify(item.statement),
      ) as ExtractedItem["statement"];

      setSavingId(item.id);
      await onUpdate(item.id, statement);
      setJsonDrafts((current) => {
        const { [item.id]: _, ...remaining } = current;
        return remaining;
      });
    } catch {
      alert("Invalid FTML JSON");
    } finally {
      setSavingId(null);
    }
  }

  function discardJsonEditor(item: ExtractedItem) {
    setJsonDrafts((current) => {
      const { [item.id]: _, ...remaining } = current;
      return remaining;
    });
    onToggleEdit(item.id);
  }

  return (
    <Paper
      withBorder={!compact}
      p={compact ? 0 : "md"}
      h={fillHeight ? "100%" : "auto"}
      radius="md"
      bg={compact ? "transparent" : "blue.0"}
    >
      <ScrollArea h={fillHeight ? "100%" : "auto"}>
        <Stack gap={compact ? "xs" : "sm"}>
          {!extracts.length ? (
            <Text size={isMobile ? "md" : "sm"} c="dark" ta="center">
              No extracted text yet
            </Text>
          ) : (
            extracts.map((item) => {
              const isSelected = item.id === selectedId;
              const isEditing = item.id === editingId;

              return (
                <Paper
                  key={item.id}
                  withBorder
                  p={compact ? 6 : "sm"}
                  radius="md"
                  bg={isEditing ? "yellow.0" : undefined}
                  style={{
                    borderColor: isEditing
                      ? "var(--mantine-color-yellow-6)"
                      : isSelected
                        ? "var(--mantine-color-blue-6)"
                        : undefined,
                    borderWidth: isEditing || isSelected ? 2 : undefined,
                  }}
                >
                  <Group justify="space-between" mb={compact ? 2 : 4}>
                    {showPageNumber ? (
                      <Text size={isMobile ? "sm" : "xs"}>
                        {item.pageNumber === null
                          ? `New · ${blockTypeLabel(getTopLevelBlockType(item.statement))}`
                          : `Page ${item.pageNumber} · ${blockTypeLabel(getTopLevelBlockType(item.statement))}`}
                      </Text>
                    ) : itemLabels?.[item.id] ? (
                      <Text size="sm" fw={600}>
                        {itemLabels[item.id]}
                      </Text>
                    ) : (
                      <div />
                    )}

                    {showActions ? (
                      <Group gap={compact ? "xs" : "xs"}>
                        {isEditing ? (
                          <>
                            <Tooltip label="Save JSON changes" withArrow>
                              <ActionIcon
                                size={compact ? 22 : isMobile ? "md" : "sm"}
                                variant="subtle"
                                color="blue"
                                disabled={isLocked || savingId === item.id}
                                loading={savingId === item.id}
                                onClick={() => void saveJsonEditor(item)}
                              >
                                <IconDeviceFloppy size={16} />
                              </ActionIcon>
                            </Tooltip>
                            <Tooltip label="Discard changes" withArrow>
                              <ActionIcon
                                size={compact ? 22 : isMobile ? "md" : "sm"}
                                variant="subtle"
                                color="red"
                                disabled={isLocked || savingId === item.id}
                                onClick={() => discardJsonEditor(item)}
                              >
                                <IconX size={16} />
                              </ActionIcon>
                            </Tooltip>
                          </>
                        ) : (
                          <>
                            {item.pageNumber !== null && onGoToSourcePage && (
                              <Tooltip label="Go to source page" withArrow>
                                <ActionIcon
                                  size={compact ? 22 : isMobile ? "md" : "sm"}
                                  variant="subtle"
                                  color="blue"
                                  onClick={() =>
                                    onGoToSourcePage(item.pageNumber!)
                                  }
                                >
                                  <IconArrowLeft size={16} />
                                </ActionIcon>
                              </Tooltip>
                            )}
                            {showDelete && (
                              <Tooltip label="Delete content" withArrow>
                                <ActionIcon
                                  size={compact ? 22 : isMobile ? "md" : "sm"}
                                  color="red"
                                  disabled={isLocked}
                                  onClick={() => onDelete(item.id)}
                                >
                                  <IconTrash size={14} />
                                </ActionIcon>
                              </Tooltip>
                            )}

                            {showJsonEdit && (
                              <Tooltip label="Edit JSON format" withArrow>
                                <ActionIcon
                                  size={compact ? 22 : isMobile ? "md" : "sm"}
                                  variant="subtle"
                                  disabled={isLocked}
                                  onClick={() => openJsonEditor(item)}
                                >
                                  <IconPencil size={16} />
                                </ActionIcon>
                              </Tooltip>
                            )}

                            {onRecomputeReferences && (
                              <Tooltip label="sn-ify" withArrow>
                                <ActionIcon
                                  size={compact ? 22 : isMobile ? "md" : "sm"}
                                  variant="subtle"
                                  color="teal"
                                  disabled={isLocked}
                                  onClick={() =>
                                    onRecomputeReferences(item.id)
                                  }
                                >
                                  <IconDog size={15} />
                                </ActionIcon>
                              </Tooltip>
                            )}
                            <Tooltip label="Manage semantics" withArrow>
                              <ActionIcon
                                size={compact ? 22 : isMobile ? "md" : "sm"}
                                variant="subtle"
                                disabled={isLocked}
                                onClick={() => onOpenSemanticPanel(item.id)}
                              >
                                <IconSettings size={16} />
                              </ActionIcon>
                            </Tooltip>
                          </>
                        )}
                      </Group>
                    ) : (
                      <div />
                    )}
                  </Group>

                  {isEditing ? (
                    <Textarea
                      value={
                        jsonDrafts[item.id] ??
                        JSON.stringify(item.statement, null, 2)
                      }
                      autosize
                      minRows={4}
                      styles={{
                        input: { fontFamily: "monospace", fontSize: 11 },
                      }}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setJsonDrafts((current) => ({
                          ...current,
                          [item.id]: value,
                        }));
                      }}
                    />
                  ) : (
                    <>
                      <div
                        style={{ userSelect: "text", cursor: "text" }}
                        onMouseUp={() => onSelection(item.id)}
                      >
                        <FtmlPreview
                          key={item.id}
                          docId={item.id}
                          ftmlAst={item.statement}
                          declaredSymbols={item.declaredSymbols}
                          declaredSymbolsInfo={item.declaredSymbolsInfo}
                          symbolContext={symbolContext}
                        />

                        {/* <SuggestedDefinienda item={item} /> */}
                      </div>
                      <DeclaredSymbolsSummary
                        declaredSymbolsInfo={item.declaredSymbolsInfo}
                      />
                    </>
                  )}

                  {renderFooter?.(item)}

                  {showFloDownBlockMeta && (
                    <Tooltip label="Move file path" withArrow>
                      <Group
                        gap={compact ? 4 : 6}
                        mt={compact ? 3 : 6}
                        title={`Archive: ${item.futureRepo} | Module Path: ${item.filePath} | Module: ${item.fileName} | Lang: ${item.language}`}
                        style={{
                          cursor: onEditFloDownBlockMeta ? "pointer" : "default",
                        }}
                        onClick={() => onEditFloDownBlockMeta?.(item)}
                      >
                        <FolderSymlink size={14} />
                        {!showFloDownBlockMetaIconOnly && (
                          <Text size={isMobile ? "xs" : "10px"} c="dimmed" ff="monospace">
                            [{item.futureRepo}] [{item.filePath}] [{item.fileName}
                            ] [{item.language}]
                          </Text>
                        )}
                      </Group>
                    </Tooltip>
                  )}
                </Paper>
              );
            })
          )}
        </Stack>
      </ScrollArea>
    </Paper>
  );
}
