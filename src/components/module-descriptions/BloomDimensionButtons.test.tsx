// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BloomDimensionButtons } from "./BloomDimensionButtons";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Bloom dimension buttons", () => {
  it("shows six named toggles, leaves the last dimension selected, and allows multi-select", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false, addEventListener: () => {}, removeEventListener: () => {},
    }));
    const onChange = vi.fn();
    const group = (dimensions: ("remember" | "apply")[], pending = false) => (
      <MantineProvider>
        <BloomDimensionButtons concept="Triangle" dimensions={dimensions} pending={pending} onChange={onChange} />
      </MantineProvider>
    );
    const { rerender } = render(group(["remember"]));
    expect(screen.getByRole("group", { name: "Bloom dimensions for Triangle" })).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(6);
    const remember = screen.getByRole("button", { name: "Remember", pressed: true });
    const apply = screen.getByRole("button", { name: "Apply", pressed: false });
    fireEvent.click(remember);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(apply);
    expect(onChange).toHaveBeenLastCalledWith("apply", true);
    rerender(group(["remember", "apply"]));
    fireEvent.click(remember);
    expect(onChange).toHaveBeenLastCalledWith("remember", false);
    rerender(group(["remember", "apply"], true));
    fireEvent.click(apply);
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
