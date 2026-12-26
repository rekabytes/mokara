"use client";

import { TEXT } from "@mokara/shared/limits";
import { Suspense, useState, useRef, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { authReturnPath } from "@/lib/auth-return-path";
import { api } from "@/lib/api";
import { enterApp } from "@/lib/session";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useUsernameStep } from "@/hooks/useUsernameStep";
import { ErrorBanner } from "@/components/ErrorBanner";
import { SocialSignIn } from "@/components/SocialSignIn";
import { AuthField } from "@/components/AuthField";
import { AuthLayout } from "@/components/AuthLayout";

export default function LoginPage() {
  // useSearchParams() bails out of static rendering, and Next requires it to
  // sit under a Suspense boundary — without one, `next build` fails the export
  // of /login outright. The form itself is unchanged, just one level down.
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const search = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { error, setError, run, clearError } = useAsyncError();
  const step = useUsernameStep();
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setError(null);
    setLoading(true);
    const res = await run(() => api.login({ username: username.trim(), password }), {
      fallback: "Login failed",
    });
    if (res) {
      // Stays busy until the app replaces this page.
      enterApp(authReturnPath(search.get("from")));
      return;
    }
    pending.current = false;
    setLoading(false);
  }

  return (
    <AuthLayout
      title={step.open ? "Log in with username" : "Welcome back"}
      description={step.open ? undefined : "Choose how you log in."}
      back={
        step.open
          ? {
              label: "Other ways to log in",
              disabled: loading,
              onClick: () => {
                clearError();
                step.hide();
              },
            }
          : undefined
      }
      alternateHref={
        search.has("from")
          ? `/signup?from=${encodeURIComponent(authReturnPath(search.get("from")))}`
          : undefined
      }
    >
      {/* Stays mounted so going back doesn't reload the sign-in methods. */}
      <div hidden={step.open}>
        <SocialSignIn username={{ onSelect: step.show, ref: step.opener }} />
      </div>
      {step.open && (
        <form onSubmit={onSubmit}>
          <AuthField
            label="Username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            required
            minLength={3}
            maxLength={TEXT.username}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Your username"
          />
          <AuthField
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            minLength={1}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
          />
          <ErrorBanner message={error?.message} />
          <button
            type="submit"
            className="auth-submit"
            disabled={loading || !username.trim() || !password}
          >
            {loading ? "Logging in…" : "Log in"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
