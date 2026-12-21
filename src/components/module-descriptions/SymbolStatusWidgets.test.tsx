// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SymbolStatusWidgets } from "./SymbolStatusWidgets";

// Use the same Node React instance as React DOM instead of Vite's transformed copy.
vi.mock("react", async () => {
  const { createRequire } = await import("node:module");
  const react = createRequire(import.meta.url)("react") as typeof import("react");
  return { ...react, default: react };
});

const { setDimension, setStatus } = vi.hoisted(() => ({
  setDimension: vi.fn(),
  setStatus: vi.fn(),
}));
vi.mock("@/hooks/module-descriptions/useSymbolStatus", () => ({
  useSymbolStatus: () => ({ setDimension, setStatus, pendingUris: [] }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("summarizes selected dimensions on the trigger and edits them inside the classification dropdown", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false, addEventListener: () => {}, removeEventListener: () => {},
  }));
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  const uri = "https://example.org/?m=m&s=Triangle";
  render(
    <MantineProvider env="test">
      <SymbolStatusWidgets moduleId="m" moduleDescriptionId="id"
        symbols={[{ uri, label: "Triangle" }]}
        triples={[{ object: uri, predicate: "hasMainConcept", dimensions: ["remember", "analyse"] }]} />
    </MantineProvider>,
  );
  const trigger = screen.getByRole("button", { name: "Triangle — Main concept — Remember, Analyse" });
  const text = within(trigger).getByText("Triangle");
  const status = within(trigger).getByText("🎯");
  const icons = Array.from(trigger.querySelectorAll("img"));
  expect(icons.map((icon) => icon.getAttribute("src"))).toEqual([
    "/bloom-dimensions/Remember.svg", "/bloom-dimensions/Analyse.svg",
  ]);
  expect(status.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(text.compareDocumentPosition(icons[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Bloom dimensions for Triangle" })).toBeNull();

  fireEvent.click(trigger);
  const dropdown = await screen.findByRole("dialog", { name: "Classification for Triangle" });
  const row = within(dropdown).getByRole("group", { name: "Bloom dimensions for Triangle" });
  expect(within(row).getAllByRole("button")).toHaveLength(6);
  fireEvent.click(within(row).getByRole("button", { name: "Apply", pressed: false }));
  expect(setDimension).toHaveBeenCalledWith(uri, "apply", true);
  expect(screen.getByRole("dialog", { name: "Classification for Triangle" })).toBe(dropdown);
  fireEvent.click(within(dropdown).getByRole("button", { name: "Prerequisite" }));
  expect(setStatus).toHaveBeenCalledWith(uri, "prereq");
});
