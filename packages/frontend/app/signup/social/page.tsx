"use client";

import { useCallback, useEffect, useState, useRef, type FormEvent } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { enterApp } from "@/lib/session";
import { useAsyncError } from "@/hooks/useAsyncError";
import { ErrorBanner } from "@/components/ErrorBanner";
import { AuthLayout } from "@/components/AuthLayout";
import { ProviderMark } from "@/components/SocialSignIn";
import { SignupVerification, type SignupVerificationState } from "../SignupVerification";

export default function SocialSignupPage() {
  const { error, run, clearError } = useAsyncError();
  const [profile, setProfile] = useState<{ provider: string; email: string } | null>(null);
  const [verification, setVerification] = useState<SignupVerificationState>({ ready: false });
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);
  const onVerificationChange = useCallback(
    (next: SignupVerificationState) => {
      setVerification(next);
      if (next.ready) clearError();
    },
    [clearError]
  );
  // Sync the temporary registration profile held by the backend's HttpOnly cookie.
  useEffect(() => {
    const controller = new AbortController();
    void run(() => api.pendingSocial(controller.signal), { signal: controller.signal }).then(
      (result) => {
        if (result) {
          setProfile(result);
        }
      }
    );
    return () => {
      controller.abort();
    };
  }, [run]);
  const canSubmit = Boolean(profile) && verification.ready && !loading;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    clearError();
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    const result = await run(() =>
      api.completeSocial({
        turnstile_token: verification.token,
      })
    );
    if (!result) {
      setVerification({ ready: false });
      setAttempt((value) => value + 1);
      pending.current = false;
      setLoading(false);
      return;
    }
    // Stays busy until the app replaces this page.
    enterApp(result.redirect);
  }
  return (
    <AuthLayout
      mode="signup"
      title="Almost there"
      description="Complete the check to create your account. You can claim your username later in Settings."
    >
      {profile && (
        <div className="auth-account">
          <ProviderMark provider={profile.provider === "google" ? "google" : "github"} />
          <div>
            {profile.email}
            <small>Verified with {profile.provider === "google" ? "Google" : "GitHub"}</small>
          </div>
        </div>
      )}
      <form onSubmit={submit}>
        {profile && <SignupVerification key={attempt} onChange={onVerificationChange} />}
        <ErrorBanner message={error?.message} />
        <button className="auth-submit" disabled={!canSubmit}>
          {loading ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="auth-more">
        Already use Mokara? <Link href="/login">Log in</Link> and connect this account from
        Settings, or <Link href="/signup">start again</Link>.
      </p>
    </AuthLayout>
  );
}
