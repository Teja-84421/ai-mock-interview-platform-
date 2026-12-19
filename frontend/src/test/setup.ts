import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => cleanup());

class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;

vi.stubEnv("VITE_API_BASE_URL", "http://localhost:5000/api");

// Recharts logs a size warning because jsdom has no layout engine; it is expected in tests.
const origError = console.error;
const origWarn = console.warn;
const isChartNoise = (args: unknown[]) => typeof args[0] === "string" && args[0].includes("width(0) and height(0)");
console.error = (...args: unknown[]) => { if (!isChartNoise(args)) origError(...args); };
console.warn = (...args: unknown[]) => { if (!isChartNoise(args)) origWarn(...args); };
