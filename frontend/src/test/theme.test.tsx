import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ThemeProvider } from "../contexts/ThemeContext";
import { ThemeToggle } from "../components/common/ThemeToggle";

describe("theme switching", () => {
  beforeEach(() => { localStorage.clear(); delete document.documentElement.dataset.theme; });

  it("starts light when nothing is saved and no system preference exists", () => {
    render(<ThemeProvider><ThemeToggle /></ThemeProvider>);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("button", { name: /switch to dark theme/i })).toBeInTheDocument();
  });

  it("switches to dark, applies it to the page and remembers the choice", async () => {
    render(<ThemeProvider><ThemeToggle /></ThemeProvider>);
    await userEvent.click(screen.getByRole("button", { name: /switch to dark theme/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
    await userEvent.click(screen.getByRole("button", { name: /switch to light theme/i }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");
  });

  it("restores the saved theme on load", () => {
    localStorage.setItem("theme", "dark");
    render(<ThemeProvider><ThemeToggle showLabel /></ThemeProvider>);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByText("Light theme")).toBeInTheDocument();
  });
});
