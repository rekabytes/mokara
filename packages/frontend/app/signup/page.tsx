"use client";

import { isUsername, USERNAME_RULE } from "@mokara/shared/usernames";
import { Suspense, useCallback, useState, useRef, type FormEvent } from "react";
import { authReturnPath } from "@/lib/auth-return-path";
import { startChoice } from "@/lib/plan-choice";
import { TEXT } from "@mokara/shared/limits";
import { newPasswordError, PASSWORD_MIN_CHARACTERS } from "@mokara/shared/passwords";
import { planOffer } from "@mokara/shared/plan-offer";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { manualError } from "@/lib/errors";
import { enterApp } from "@/lib/session";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useUsernameStep } from "@/hooks/useUsernameStep";
import { ErrorBanner } from "@/components/ErrorBanner";
import { SocialSignIn } from "@/components/SocialSignIn";
import { AuthField } from "@/components/AuthField";
import { AuthLayout } from "@/components/AuthLayout";
import { SignupVerification, type SignupVerificationState } from "./SignupVerification";

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const search = useSearchParams();
  const start = startChoice(search.get("from"));
  const [today] = useState(() => new Date());
  const offer = start && planOffer(start, true, today);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  // Rules turn into errors only after someone leaves the field, not while they type.
  const [usernameLeft, setUsernameLeft] = useState(false);
  const [passwordLeft, setPasswordLeft] = useState(false);
  const step = useUsernameStep();
  const { error, setError, run, clearError } = useAsyncError();
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);
  const [verification, setVerification] = useState<SignupVerificationState>({ ready: false });
  const [verificationAttempt, setVerificationAttempt] = useState(0);
  const onVerificationChange = useCallback(
    (next: SignupVerificationState) => {
      setVerification(next);
      if (next.ready) clearError();
    },
    [clearError]
  );

  const usernameValid = isUsername(username);
  const passwordError = newPasswordError(password);
  const passwordValid = passwordError === null;
  const canSubmit = usernameValid && passwordValid && verification.ready && !loading;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (passwordError) {
      setError(manualError(passwordError));
      return;
    }
    if (!canSubmit) return;
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    const res = await run(
      () =>
        api.signUp({
          username: username.trim(),
          password,
          display_name: displayName.trim() || undefined,
          turnstile_token: verification.token,
        }),
      { fallback: "Sign up failed" }
    );
    if (!res) {
      setVerification({ ready: false });
      setVerificationAttempt((value) => value + 1);
      pending.current = false;
      setLoading(false);
      return;
    }
    // Stays busy until the app replaces this page.
    enterApp(authReturnPath(search.get("from")));
  }

  return (
    <AuthLayout
      mode="signup"
      title={step.open ? "Choose a username" : "Create your account"}
      offer={offer}
      description={
        step.open
          ? "It’s how teammates find you."
          : offer
            ? offer.next
            : "Choose how you want to sign up."
      }
      back={
        step.open
          ? {
              label: "Other ways to sign up",
              disabled: loading,
              onClick: () => {
                clearError();
                // The human check unmounts with the form, and its token goes with it.
                setVerification({ ready: false });
                step.hide();
              },
            }
          : undefined
      }
      alternateHref={
        search.has("from")
          ? `/login?from=${encodeURIComponent(authReturnPath(search.get("from")))}`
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
            minLength={TEXT.usernameMin}
            maxLength={TEXT.username}
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            onBlur={() => setUsernameLeft(true)}
            placeholder="alice"
            hint={`${USERNAME_RULE}.`}
            error={
              usernameLeft && username.length > 0 && !usernameValid ? `Use ${USERNAME_RULE}.` : null
            }
          />
          <AuthField
            label="Display name"
            optional
            autoComplete="name"
            maxLength={TEXT.displayName}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Alice Anderson"
          />
          <AuthField
            label="Password"
            type="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_CHARACTERS}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => setPasswordLeft(true)}
            placeholder="Create a password"
            hint={`At least ${PASSWORD_MIN_CHARACTERS} characters.`}
            error={passwordLeft && password.length > 0 ? passwordError : null}
          />
          <SignupVerification key={verificationAttempt} onChange={onVerificationChange} />
          <ErrorBanner message={error?.message} />
          <button type="submit" className="auth-submit" disabled={!canSubmit}>
            {loading ? "Creating…" : "Create account"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
