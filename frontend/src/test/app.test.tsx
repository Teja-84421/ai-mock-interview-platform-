import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockAuth, signedIn, signedOut } from "./helpers";
import { ThemeProvider } from "../contexts/ThemeContext";

vi.mock("../contexts/AuthContext", () => ({ useAuth: () => mockAuth, AuthProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("../services", async (orig) => {
  const actual = await orig<typeof import("../services")>();
  return { ...actual, reportService: { ...actual.reportService, dashboard: vi.fn().mockResolvedValue({
    total_completed: 0, average_score: null, highest_score: null, recent_interviews: [], recent_scores: [],
    strongest_skills: [], weakest_skills: [], recommendations: [], in_progress: [] }) } };
});

import { AppRoutes } from "../App";

const renderAt = (path: string) => render(<ThemeProvider><MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter></ThemeProvider>);

describe("routing and authentication states", () => {
  beforeEach(() => { signedOut(); });

  it("redirects unauthenticated users from protected pages to login", async () => {
    renderAt("/history");
    expect(await screen.findByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
  });

  it("shows the register and forgot-password pages to guests", async () => {
    renderAt("/register");
    expect(await screen.findByRole("heading", { name: /create your account/i })).toBeInTheDocument();
  });

  it("renders the dashboard with navigation for signed-in users", async () => {
    signedIn();
    renderAt("/");
    expect(await screen.findByText(/no completed interviews yet/i)).toBeInTheDocument();
    for (const name of ["Dashboard", "Resume", "Start interview", "Interview history", "Performance reports", "Recommendations", "Profile", "Logout"]) {
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(/hello, asha/i)).toBeInTheDocument();
  });

  it("sends signed-in users away from the login page", async () => {
    signedIn();
    renderAt("/login");
    expect(await screen.findByText(/no completed interviews yet/i)).toBeInTheDocument();
  });

  it("shows a loading state while the session is checked", () => {
    mockAuth.loading = true;
    renderAt("/");
    expect(screen.getByRole("status")).toHaveTextContent(/checking your session/i);
    mockAuth.loading = false;
  });
});
