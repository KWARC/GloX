// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SymbolStatusWidgets } from "./SymbolStatusWidgets";

// Use the same Node React instance as React DOM instead of Vite's transformed copy.
vi.mock("react", async () => {
  const { createRequire } = await import("node:module");
  const react = createRequire(import.meta.url)("react") as typeof import("react");
  return { ...react, default: react };
});

const { setDimension, setDimensionStatus, setStatus } = vi.hoisted(() => ({
  setDimension: vi.fn(),
  setDimensionStatus: vi.fn(),
  setStatus: vi.fn(),
}));
vi.mock("@/hooks/module-descriptions/useSymbolStatus", () => ({
  useSymbolStatus: () => ({ setDimension, setDimensionStatus, setStatus, pendingUris: [] }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false, addEventListener: () => {}, removeEventListener: () => {},
  }));
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

it("summarizes selected dimensions on the trigger and edits them inside the classification dropdown", async () => {
  const uri = "https://example.org/?m=m&s=Triangle";
  render(
    <MantineProvider env="test">
      <SymbolStatusWidgets moduleId="m" moduleDescriptionId="id"
        symbols={[{ uri, label: "Triangle" }]}
        triples={[{ object: uri, predicate: "teachingPromise", dimensions: ["remember", "analyse"] }]} />
    </MantineProvider>,
  );
  const trigger = screen.getByRole("button", { name: "Triangle — Teaching promise — Remember, Analyse" });
  const text = within(trigger).getByText("Triangle");
  const status = within(trigger).getByText("⭐");
  const icons = Array.from(trigger.querySelectorAll("img"));
  expect(icons.map((icon) => icon.getAttribute("src"))).toEqual([
    "/bloom-dimensions/Remember.svg", "/bloom-dimensions/Analyse.svg",
  ]);
  expect(status.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(text.compareDocumentPosition(icons[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Bloom dimensions for Triangle" })).toBeNull();

  fireEvent.click(trigger);
  const dropdown = await screen.findByRole("dialog", { name: "Classification for Triangle" });
  expect(within(within(dropdown).getByRole("button", { name: "Other competency" })).getByText("🎯")).toBeTruthy();
  const row = within(dropdown).getByRole("group", { name: "Bloom dimensions for Triangle" });
  expect(within(row).getAllByRole("button")).toHaveLength(6);
  fireEvent.click(within(row).getByRole("button", { name: "Apply", pressed: false }));
  expect(setDimension).toHaveBeenCalledWith(uri, "apply", true);
  expect(screen.getByRole("dialog", { name: "Classification for Triangle" })).toBe(dropdown);
  fireEvent.click(within(dropdown).getByRole("button", { name: "Prerequisite" }));
  expect(setStatus).toHaveBeenCalledWith(uri, "prereq");
});

it("reveals per-dimension controls on demand and prevents bulk edits when mixed", async () => {
  const uri = "https://example.org/?m=m&s=Triangle";
  const view = (mixed: boolean) => (
    <MantineProvider env="test">
      <SymbolStatusWidgets moduleId="m" moduleDescriptionId="id"
        symbols={[{ uri, label: "Triangle" }]}
        triples={[
          { object: uri, predicate: "hasPreReq", dimensions: ["remember"] },
          ...(mixed ? [{ object: uri, predicate: "teachingPromise", dimensions: ["create"] as const }] : []),
        ]} />
    </MantineProvider>
  );
  const { rerender } = render(view(false));
  fireEvent.click(screen.getByRole("button", { name: "Triangle — Prerequisite — Remember" }));
  const dropdown = await screen.findByRole("dialog", { name: "Classification for Triangle" });
  expect(within(dropdown).queryByRole("group", { name: "Create" })).toBeNull();
  fireEvent.click(within(dropdown).getByRole("button", { name: "Assign by dimension" }));
  expect(within(dropdown).getAllByRole("group")).toHaveLength(6);
  fireEvent.click(within(dropdown).getByRole("button", { name: "Create: Teaching promise", pressed: false }));
  expect(setDimensionStatus).toHaveBeenCalledWith(uri, "create", "teachingPromise");

  rerender(view(true));
  const trigger = screen.getByRole("button", { name: "Triangle — Mixed — Remember, Create" });
  expect(within(trigger).getByText("🔀")).toBeTruthy();
  expect(within(trigger).queryByText("Mixed")).toBeNull();
  expect(within(dropdown).queryByRole("button", { name: "Teaching promise" })).toBeNull();
  expect(within(dropdown).getByRole("button", { name: "Remember: Prerequisite", pressed: true })).toBeTruthy();
  expect(within(dropdown).getByRole("button", { name: "Create: Teaching promise", pressed: true })).toBeTruthy();
  fireEvent.click(within(dropdown).getByRole("button", { name: "Create: None" }));
  expect(setDimensionStatus).toHaveBeenLastCalledWith(uri, "create", "none");
});

it("shows only the Review group's dimensions on the trigger but edits every assignment", async () => {
  const uri = "https://example.org/?m=m&s=Triangle";
  render(
    <MantineProvider env="test">
      <SymbolStatusWidgets moduleId="m" moduleDescriptionId="id" reviewGroup="prereq"
        symbols={[{ uri, label: "Triangle" }]}
        triples={[
          { object: uri, predicate: "hasPreReq", dimensions: ["remember"] },
          { object: uri, predicate: "teachingPromise", dimensions: ["create"] },
        ]} />
    </MantineProvider>,
  );
  const trigger = screen.getByRole("button", { name: "Triangle — Mixed — Prerequisite — Remember" });
  expect(Array.from(trigger.querySelectorAll("img"), (icon) => icon.getAttribute("src")))
    .toEqual(["/bloom-dimensions/Remember.svg"]);
  fireEvent.click(trigger);
  const dropdown = await screen.findByRole("dialog", { name: "Classification for Triangle" });
  expect(within(dropdown).getByRole("button", { name: "Create: Teaching promise", pressed: true })).toBeTruthy();
});
