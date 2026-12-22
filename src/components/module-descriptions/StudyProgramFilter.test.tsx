// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudyProgramFilter } from "./StudyProgramFilter";

// Use the same Node React instance as React DOM instead of Vite's transformed copy.
vi.mock("react", async () => {
  const { createRequire } = await import("node:module");
  const react = createRequire(import.meta.url)("react") as typeof import("react");
  return { ...react, default: react };
});

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const facets = [
  { faculty: "Medizinische Fakultät", subjectAreas: ["Logopädie"] },
  {
    faculty: "Technische Fakultät",
    subjectAreas: ["Materials", "Optics"],
  },
];

// The combobox listbox also takes the label as its accessible name, so target the text field.
function studyProgramInput(): HTMLElement {
  return screen.getByRole("textbox", { name: "Filter by study program" });
}

function renderFilter(value: string[] = []) {
  const onChange = vi.fn();
  render(
    <MantineProvider>
      <StudyProgramFilter facets={facets} value={value} onChange={onChange} />
    </MantineProvider>,
  );
  return onChange;
}

describe("StudyProgramFilter", () => {
  it("labels the control as a study program filter (S-MOD-43)", () => {
    renderFilter();
    expect(studyProgramInput()).toBeTruthy();
  });

  it("groups options by faculty and selects a program (S-MOD-43)", () => {
    const onChange = renderFilter();
    fireEvent.click(studyProgramInput());

    expect(screen.getByText("Medizinische Fakultät")).toBeTruthy();
    expect(screen.getByText("Technische Fakultät")).toBeTruthy();

    fireEvent.click(screen.getByText("Logopädie"));
    expect(onChange).toHaveBeenLastCalledWith(["Logopädie"]);
  });

  it("searches within the grouped options (S-MOD-43)", () => {
    renderFilter();
    const input = studyProgramInput();
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: "Opt" } });

    expect(screen.getByText("Optics")).toBeTruthy();
    expect(screen.queryByText("Materials")).toBeNull();
  });

  it("shows the empty-state message for an unmatched search (S-MOD-43)", () => {
    renderFilter();
    const input = studyProgramInput();
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: "zzz" } });

    expect(screen.getByText("No study program found")).toBeTruthy();
  });
});
