// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ModuleDefinitionBlock } from "@/lib/moduleDefinitionExtracts";
import type { FloDownStatement } from "@/types/floDown.types";

// Use the same Node React instance as React DOM instead of Vite's transformed copy.
vi.mock("react", async () => {
  const { createRequire } = await import("node:module");
  const react = createRequire(import.meta.url)("react") as typeof import("react");
  return { ...react, default: react };
});

vi.mock("@/hooks/module-descriptions/useSymbolStatus", () => ({
  useSymbolStatus: () => ({
    setDimension: vi.fn(),
    setDimensionStatus: vi.fn(),
    setStatus: vi.fn(),
    pendingUris: [],
  }),
}));

// The definition bodies pull in WASM and MathHub; these tests only check when they mount.
vi.mock("@/components/FtmlPreview", () => ({
  FtmlPreview: ({ docId }: { docId: string }) => (
    <div data-testid="ftml-preview" style={{ height: 90, background: "#e7f5ff", padding: 8 }}>
      definition body for {docId}
    </div>
  ),
}));
// The definition list is a hook now; the mock derives its state from `enabled` like the real hook
// so a collapsed row reports no navigator.
vi.mock("@/components/module-descriptions/MathHubDefinitionViewer", async () => {
  const actual = await vi.importActual<
    typeof import("@/components/module-descriptions/MathHubDefinitionViewer")
  >("@/components/module-descriptions/MathHubDefinitionViewer");
  return {
    ...actual,
    useMathHubDefinitions: ({ enabled, symbolUri }: { enabled: boolean; symbolUri: string | null }) => {
      const active = enabled && Boolean(symbolUri);
      return {
        enabled: active,
        total: active ? 3 : 0,
        position: 0,
        currentUri: active
          ? "https://mathhub.info/?a=FAU&m=test&d=doc&l=de&e=definition_1"
          : undefined,
        definition: null,
        listLoading: false,
        definitionLoading: false,
        listError: null,
        definitionError: null,
        lang: active ? "de" : null,
        next: vi.fn(),
        previous: vi.fn(),
        showPager: active,
      };
    },
    MathHubDefinitionViewer: ({ symbolUri }: { symbolUri: string }) => (
      <div data-testid="mathhub-definition">{symbolUri}</div>
    ),
  };
});
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#">{children}</a>,
}));

const resolveReferencedConcepts = vi.fn();
vi.mock("@/serverFns/moduleDescription.server", () => ({
  resolveReferencedConcepts: (input: { data: { uris: string[] } }) => resolveReferencedConcepts(input),
}));

import { ModuleReviewPanel } from "./ModuleReviewPanel";

const statement = { type: "root", content: [] } as unknown as FloDownStatement;

const ringUri = "https://example.org/?m=m&s=Ring";
const mathHubUri = "https://mathhub.info/?a=FAU&m=test&s=Gruppe";
const otherModuleUri = "https://example.org/?m=42438&s=Koerper";

function definitionBlock(id: string, declaredUri: string): ModuleDefinitionBlock {
  return {
    id,
    originalText: `definition ${id}`,
    statement,
    declaredSymbols: [declaredUri],
    futureRepo: "courses/FAU/module-descriptions",
    filePath: "defs",
    fileName: id,
    language: "de",
  };
}

function renderPanel() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MantineProvider env="test">
        <ModuleReviewPanel
          moduleId="62083"
          moduleDescriptionId="desc-1"
          definitionBlocks={[definitionBlock("Ring", ringUri)]}
          statements={[statement]}
          triples={[
            { predicate: "teachingPromise", object: ringUri, dimensions: ["remember"] },
            { predicate: "otherCompetency", object: mathHubUri, dimensions: ["understand"] },
            { predicate: "hasPreReq", object: otherModuleUri, dimensions: ["remember"] },
          ]}
        />
      </MantineProvider>
    </QueryClientProvider>,
  );
}

/** Other competencies and Prerequisites start collapsed; tests that read their rows open them first. */
function groupHeader(heading: string) {
  return screen.getByRole("button", { name: new RegExp(`^${heading}, \\d+ concepts$`) });
}

function openGroup(heading: string) {
  const header = groupHeader(heading);
  if (header.getAttribute("aria-expanded") === "false") fireEvent.click(header);
  return header;
}

beforeEach(() => {
  window.localStorage.clear();
  resolveReferencedConcepts.mockResolvedValue({
    [mathHubUri]: { kind: "mathhub", href: "https://mathhub.info/?a=FAU&m=test&s=Gruppe" },
    [otherModuleUri]: {
      kind: "modules",
      moduleIds: ["42438"],
      block: {
        id: "other-block",
        statement,
        declaredSymbols: [otherModuleUri],
        declaredSymbolsInfo: [],
      },
    },
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("lists all four groups with counts, expanded and collapsed, and no definition body", () => {
  renderPanel();
  expect(groupHeader("Unclassified").getAttribute("aria-expanded"))
    .toBe("true");
  expect(groupHeader("Teaching promises").getAttribute("aria-expanded"))
    .toBe("true");
  expect(groupHeader("Other competencies")
    .getAttribute("aria-expanded")).toBe("false");
  expect(groupHeader("Prerequisites").getAttribute("aria-expanded"))
    .toBe("false");
  expect(screen.queryByTestId("review-card-body")).toBeNull();
  expect(screen.queryByTestId("ftml-preview")).toBeNull();
});

it("shows only the concept count on a group header", () => {
  renderPanel();
  const promised = groupHeader("Teaching promises");
  expect(promised.textContent).toContain("Teaching promises");
  expect(promised.textContent).toContain("1");
  // The extracted/referenced breakdown was removed as clutter.
  expect(promised.textContent).not.toContain("extracted");
  expect(promised.textContent).not.toContain("referenced");
});

it("collapses a group and remembers the choice across mounts", () => {
  const view = renderPanel();
  const promised = groupHeader("Teaching promises");
  fireEvent.click(promised);
  expect(groupHeader("Teaching promises").getAttribute("aria-expanded"))
    .toBe("false");
  expect(window.localStorage.getItem("glox:module-review-collapsed-groups")).toContain("teachingPromise");

  view.unmount();
  renderPanel();
  expect(groupHeader("Teaching promises").getAttribute("aria-expanded"))
    .toBe("false");
});

it("expands concepts independently and mounts each open definition", async () => {
  renderPanel();
  fireEvent.click(screen.getByRole("button", { name: "Ring — show definition" }));
  const body = await screen.findByTestId("review-card-body");
  expect(within(body).getByTestId("ftml-preview").textContent).toContain("Ring");
  expect(screen.getByRole("button", { name: "Ring — hide definition" })).toBeTruthy();

  // A second concept opens alongside the first: several rows may be open at once.
  openGroup("Other competencies");
  fireEvent.click(screen.getByRole("button", { name: /Gruppe — show definition/ }));
  await waitFor(() => expect(screen.getByTestId("mathhub-definition")).toBeTruthy());
  expect(screen.getAllByTestId("review-card-body")).toHaveLength(2);
  expect(screen.getByTestId("ftml-preview").textContent).toContain("Ring");

  // Closing one leaves the other open.
  fireEvent.click(screen.getByRole("button", { name: "Ring — hide definition" }));
  expect(screen.getAllByTestId("review-card-body")).toHaveLength(1);
  expect(screen.getByTestId("mathhub-definition")).toBeTruthy();
});

it("labels each concept with where it comes from", async () => {
  renderPanel();
  openGroup("Other competencies");
  openGroup("Prerequisites");
  await waitFor(() => {
    const kinds = screen
      .getAllByTestId("concept-source")
      .map((chip) => chip.getAttribute("data-source-kind"));
    expect(kinds).toContain("mathhub");
    expect(kinds).toContain("other-module");
  });
  const kinds = screen.getAllByTestId("concept-source").map((chip) => chip.getAttribute("data-source-kind"));
  expect(kinds).toContain("this-module");
});

it("filters concepts and hides the groups the search empties", () => {
  renderPanel();
  openGroup("Other competencies");
  openGroup("Prerequisites");
  fireEvent.change(screen.getByLabelText("Filter concepts"), { target: { value: "Gruppe" } });
  expect(screen.queryByRole("button", { name: "Ring — show definition" })).toBeNull();
  expect(screen.getByRole("button", { name: "Gruppe — show definition" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Teaching promises, \d+ concepts$/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Prerequisites, \d+ concepts$/ })).toBeNull();
});

it("renders the expanded definition inside the card it belongs to", () => {
  renderPanel();
  const card = screen.getByTestId("review-card");
  fireEvent.click(card);
  const body = screen.getByTestId("review-card-body");
  // The body must be inside the bordered card, not a sibling below it.
  expect(card.contains(body)).toBe(true);
  expect(card.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_CONTAINED_BY).toBeTruthy();
});

it("keeps the row open when the expanded definition is clicked", () => {
  renderPanel();
  fireEvent.click(screen.getByTestId("review-card"));
  const body = screen.getByTestId("review-card-body");
  fireEvent.click(within(body).getByTestId("ftml-preview"));
  // Reading the definition must not collapse the card out from under the reviewer.
  expect(screen.getByRole("button", { name: "Ring — hide definition" })).toBeTruthy();
  expect(screen.getByTestId("review-card-body")).toBeTruthy();
});

it("shows an other-module concept's definition without repeating its owner", async () => {
  renderPanel();
  openGroup("Prerequisites");
  fireEvent.click(screen.getByRole("button", { name: /Koerper — show definition/ }));

  const body = await screen.findByTestId("review-card-body");
  // The definition renders, but the owner is not restated: the chip already names the module.
  const preview = await within(body).findByTestId("ftml-preview");
  expect(preview).toBeTruthy();
  expect(body.textContent).not.toContain("Defined in");
  expect(within(body).queryByRole("link")).toBeNull();
});

it("opens another module's description from its chip, leaving the row alone", async () => {
  renderPanel();
  openGroup("Prerequisites");
  // No catalog title in the fixture, so the chip's label and hover text fall back to the id.
  const link = await screen.findByRole("link", { name: /42438/ });
  expect(link.getAttribute("href")).toBe("/module-description/42438");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  expect(within(link).getByTestId("external-link-icon")).toBeTruthy();

  fireEvent.click(link);
  expect(screen.getByRole("button", { name: /Koerper — show definition/ })).toBeTruthy();
  expect(screen.queryByTestId("review-card-body")).toBeNull();
});

it("collapses every group with one button, then expands them again", () => {
  renderPanel();
  // Unclassified and Main start open, so the control offers "collapse".
  const collapse = screen.getByRole("button", { name: "Collapse all groups" });
  fireEvent.click(collapse);
  for (const heading of ["Unclassified", "Teaching promises", "Other competencies", "Prerequisites"]) {
    expect(groupHeader(heading).getAttribute("aria-expanded")).toBe("false");
  }
  expect(screen.queryByRole("button", { name: "Ring — show definition" })).toBeNull();

  // Everything is collapsed, so the same control now offers "expand".
  const expand = screen.getByRole("button", { name: "Expand all groups" });
  fireEvent.click(expand);
  for (const heading of ["Unclassified", "Teaching promises", "Other competencies", "Prerequisites"]) {
    expect(groupHeader(heading).getAttribute("aria-expanded")).toBe("true");
  }
});

it("offers collapse, not expand, when only some groups are open", () => {
  renderPanel();
  // Teaching promises start open, Other competencies and Prerequisites collapsed: a partial state.
  openGroup("Prerequisites");
  expect(screen.getByRole("button", { name: "Collapse all groups" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Expand all groups" })).toBeNull();
});

it("puts the definition navigator in the row header, not the body", async () => {
  renderPanel();
  openGroup("Other competencies");
  fireEvent.click(screen.getByRole("button", { name: /Gruppe — show definition/ }));

  const card = screen
    .getByRole("button", { name: /Gruppe — hide definition/ })
    .closest('[data-testid="referenced-card"]') as HTMLElement;
  // The provenance lookup resolves asynchronously; the navigator appears once it is known.
  const pager = await within(card).findByTestId("mathhub-definition-pager");
  const body = screen.getByTestId("review-card-body");
  // Beside the concept widget, so an expanded card does not spend a whole line on it.
  expect(body.contains(pager)).toBe(false);
  expect(within(pager).getByText("1 of 3 (de)")).toBeTruthy();

  // Directly right of the symbol widget, and before the provenance chip.
  const widget = within(card).getByTestId("symbol-status-widgets");
  const chip = within(card).getByTestId("concept-source");
  const pagerBeforeChip = Boolean(
    widget.compareDocumentPosition(pager) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  const chipAfterPager = Boolean(
    pager.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(pagerBeforeChip).toBe(true);
  expect(chipAfterPager).toBe(true);

  // The navigator is only present while the card is expanded.
  fireEvent.click(screen.getByRole("button", { name: /Gruppe — hide definition/ }));
  expect(within(card).queryByTestId("mathhub-definition-pager")).toBeNull();
});

it("offers an add button on the three status groups but not Unclassified", () => {
  renderPanel();
  for (const heading of ["Teaching promises", "Other competencies", "Prerequisites"]) {
    expect(screen.getByRole("button", { name: `Add a concept to ${heading}` })).toBeTruthy();
  }
  // Unclassified is a queue, not a chosen category.
  expect(screen.queryByRole("button", { name: "Add a concept to Unclassified" })).toBeNull();
});

it("opens the add dialog from a group without toggling the group", () => {
  renderPanel();
  const header = groupHeader("Teaching promises");
  expect(header.getAttribute("aria-expanded")).toBe("true");

  fireEvent.click(screen.getByRole("button", { name: "Add a concept to Teaching promises" }));

  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Add to Teaching promises$/ })).toBeTruthy();
  // The plus must not collapse the group it sits in.
  expect(groupHeader("Teaching promises").getAttribute("aria-expanded")).toBe("true");
});

it("toggles from anywhere on the row, not just the chevron", () => {
  renderPanel();
  const card = screen.getByTestId("review-card");
  fireEvent.click(card);
  expect(screen.getByRole("button", { name: "Ring — hide definition" })).toBeTruthy();
  expect(screen.getByTestId("review-card-body")).toBeTruthy();

  fireEvent.click(card);
  expect(screen.getByRole("button", { name: "Ring — show definition" })).toBeTruthy();
  expect(screen.queryByTestId("review-card-body")).toBeNull();
});

it("does not toggle the row when its own controls are clicked", () => {
  renderPanel();
  const card = screen.getByTestId("review-card");
  // The classification button opens the status dropdown, so the row must stay collapsed.
  fireEvent.click(within(card).getByRole("button", { name: /Ring — Teaching promise/ }));
  expect(screen.getByRole("button", { name: "Ring — show definition" })).toBeTruthy();
  expect(screen.queryByTestId("review-card-body")).toBeNull();
});

it("marks a MathHub chip as an external link and leaves the row alone", async () => {
  renderPanel();
  openGroup("Other competencies");
  const link = await screen.findByRole("link", { name: /MathHub page for this concept/ });
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  expect(within(link).getByTestId("external-link-icon")).toBeTruthy();
  expect(link.style.cursor).toBe("alias");

  fireEvent.click(link);
  // The chip opens MathHub; it must not expand the row it sits in.
  expect(screen.getByRole("button", { name: "Gruppe — show definition" })).toBeTruthy();
  expect(screen.queryByTestId("review-card-body")).toBeNull();
});
