import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AuthLayout } from "../../layouts/AuthLayout";
import { Button } from "../../components/common/Button";
import { ErrorMessage, Notice } from "../../components/common/Feedback";
import { TextField } from "../../components/forms/Field";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import {
  forgotSchema, loginSchema, registerSchema, resetSchema,
  type LoginValues, type RegisterValues,
} from "../../schemas";

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

export function LoginPage() {
  const { signIn, sessionExpired, clearSessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue your interview practice.">
      {sessionExpired && <Notice tone="warn">Your session expired. Please sign in again.</Notice>}
      {error && <ErrorMessage message={error} />}
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        setError(null);
        try { await signIn(v.email, v.password); clearSessionExpired(); navigate(from, { replace: true }); } catch (e) { setError(msg(e)); }
      })}>
        <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <TextField label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Sign in</Button>
      </form>
      <div className="flex justify-between text-sm">
        <Link to="/forgot-password" className="text-brand-700 hover:underline">Forgot password?</Link>
        <Link to="/register" className="text-brand-700 hover:underline">Create an account</Link>
      </div>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [confirmSent, setConfirmSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  if (confirmSent) {
    return (
      <AuthLayout title="Check your email">
        <Notice tone="success">We sent a confirmation link to your email. Open it, then sign in.</Notice>
        <Link to="/login" className="text-sm text-brand-700 hover:underline">Back to sign in</Link>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Create your account" subtitle="Practice interviews tailored to your resume and target role.">
      {error && <ErrorMessage message={error} />}
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        setError(null);
        try {
          const { needsEmailConfirmation } = await signUp(v.full_name, v.email, v.password);
          if (needsEmailConfirmation) setConfirmSent(true); else navigate("/", { replace: true });
        } catch (e) { setError(msg(e)); }
      })}>
        <TextField label="Full name" autoComplete="name" error={errors.full_name?.message} {...register("full_name")} />
        <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <TextField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters with upper-case, lower-case and a number." error={errors.password?.message} {...register("password")} />
        <TextField label="Confirm password" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
      <p className="text-sm text-muted">Already registered? <Link to="/login" className="text-brand-700 hover:underline">Sign in</Link></p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>({ resolver: zodResolver(forgotSchema) });
  return (
    <AuthLayout title="Reset your password" subtitle="We will email you a link to choose a new password.">
      {sent && <Notice tone="success">If an account exists for that email, a reset link is on its way.</Notice>}
      {error && <ErrorMessage message={error} />}
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        setError(null);
        try { await resetPassword(v.email); setSent(true); } catch (e) { setError(msg(e)); }
      })}>
        <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Send reset link</Button>
      </form>
      <Link to="/login" className="text-sm text-brand-700 hover:underline">Back to sign in</Link>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ password: string; confirm: string }>({ resolver: zodResolver(resetSchema) });

  useEffect(() => {
    // Supabase signs the user in with the recovery link and emits PASSWORD_RECOVERY.
    void supabase?.auth.getSession().then(({ data }) => setReady(!!data.session));
    const { data } = supabase?.auth.onAuthStateChange((e) => { if (e === "PASSWORD_RECOVERY") setReady(true); }) ?? { data: null };
    return () => data?.subscription.unsubscribe();
  }, []);

  return (
    <AuthLayout title="Choose a new password">
      {!ready && <Notice tone="warn">Open this page from the reset link in your email. The link may have expired; request a new one.</Notice>}
      {error && <ErrorMessage message={error} />}
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        setError(null);
        try { await updatePassword(v.password); navigate("/", { replace: true }); } catch (e) { setError(msg(e)); }
      })}>
        <TextField label="New password" type="password" autoComplete="new-password" error={errors.password?.message} {...register("password")} />
        <TextField label="Confirm password" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
        <Button type="submit" className="w-full" loading={isSubmitting} disabled={!ready}>Update password</Button>
      </form>
    </AuthLayout>
  );
}
