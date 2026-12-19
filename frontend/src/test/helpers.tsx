import { vi } from "vitest";

export const mockAuth = {
  user: null as null | { id: string; email: string; user_metadata: Record<string, unknown> },
  session: null,
  loading: false,
  configured: true,
  sessionExpired: false,
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPassword: vi.fn(),
  updatePassword: vi.fn(),
  clearSessionExpired: vi.fn(),
};

export const signedIn = () => { mockAuth.user = { id: "u1", email: "a@x.com", user_metadata: { full_name: "Asha Verma" } }; };
export const signedOut = () => { mockAuth.user = null; };
