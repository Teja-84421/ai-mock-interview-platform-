import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockAuth, signedOut } from "./helpers";
import { ThemeProvider } from "../contexts/ThemeContext";

vi.mock("../contexts/AuthContext", () => ({ useAuth: () => mockAuth }));
import { LoginPage, RegisterPage } from "../pages/auth/AuthPages";

const wrap = (ui: React.ReactElement) => render(<ThemeProvider><MemoryRouter>{ui}</MemoryRouter></ThemeProvider>);

describe("login form", () => {
  beforeEach(() => { signedOut(); vi.clearAllMocks(); });

  it("validates email and password before calling the API", async () => {
    wrap(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your password/i)).toBeInTheDocument();
    expect(mockAuth.signIn).not.toHaveBeenCalled();
  });

  it("submits valid credentials", async () => {
    mockAuth.signIn.mockResolvedValue(undefined);
    wrap(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "a@x.com");
    await userEvent.type(screen.getByLabelText("Password"), "Secret123");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(mockAuth.signIn).toHaveBeenCalledWith("a@x.com", "Secret123"));
  });

  it("shows authentication errors", async () => {
    mockAuth.signIn.mockRejectedValue(new Error("Incorrect email or password."));
    wrap(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "a@x.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
  });

  it("tells the user when their session expired", () => {
    mockAuth.sessionExpired = true;
    wrap(<LoginPage />);
    expect(screen.getByText(/session expired/i)).toBeInTheDocument();
    mockAuth.sessionExpired = false;
  });
});

describe("register form", () => {
  beforeEach(() => { signedOut(); vi.clearAllMocks(); });

  it("enforces password strength and confirmation", async () => {
    wrap(<RegisterPage />);
    await userEvent.type(screen.getByLabelText("Full name"), "Asha Verma");
    await userEvent.type(screen.getByLabelText("Email"), "a@x.com");
    await userEvent.type(screen.getByLabelText("Password"), "weak");
    await userEvent.type(screen.getByLabelText("Confirm password"), "different");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/do not match/i)).toBeInTheDocument();
    expect(mockAuth.signUp).not.toHaveBeenCalled();
  });

  it("asks the user to confirm their email after sign up", async () => {
    mockAuth.signUp.mockResolvedValue({ needsEmailConfirmation: true });
    wrap(<RegisterPage />);
    await userEvent.type(screen.getByLabelText("Full name"), "Asha Verma");
    await userEvent.type(screen.getByLabelText("Email"), "a@x.com");
    await userEvent.type(screen.getByLabelText("Password"), "Strong123");
    await userEvent.type(screen.getByLabelText("Confirm password"), "Strong123");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByText(/check your email/i)).toBeInTheDocument();
    expect(mockAuth.signUp).toHaveBeenCalledWith("Asha Verma", "a@x.com", "Strong123");
  });
});


describe("password visibility", () => {
  beforeEach(() => { signedOut(); vi.clearAllMocks(); });

  it("toggles the login password between hidden and visible", async () => {
    wrap(<LoginPage />);
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.type(input, "Secret123");
    await userEvent.click(screen.getByRole("button", { name: /show password/i }));
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveValue("Secret123");
    await userEvent.click(screen.getByRole("button", { name: /hide password/i }));
    expect(input).toHaveAttribute("type", "password");
  });

  it("toggles each password field independently when registering", async () => {
    wrap(<RegisterPage />);
    const [pw, confirm] = [screen.getByLabelText("Password"), screen.getByLabelText("Confirm password")];
    const [showPw] = screen.getAllByRole("button", { name: /show password/i });
    await userEvent.click(showPw);
    expect(pw).toHaveAttribute("type", "text");
    expect(confirm).toHaveAttribute("type", "password");
    expect(screen.getAllByRole("button", { name: /show password/i })).toHaveLength(1);
  });
});
