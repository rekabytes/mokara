"use client";

import { type SocialProvider, SOCIAL_PROVIDERS } from "@mokara/shared/options";
import { useEffect, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import { api } from "@/lib/api";
import { ERROR_RULES } from "@mokara/shared/errors";
import { useAsyncError } from "@/hooks/useAsyncError";
import { ErrorBanner } from "@/components/ErrorBanner";
import { SiteIcon } from "@/components/site/SiteIcons";

type Provider = SocialProvider;
const names = { google: "Google", github: "GitHub" };
/** Google, GitHub and the button that opens the username form. */
export function SocialSignIn({
  username,
}: {
  username: { onSelect: () => void; ref: RefObject<HTMLButtonElement | null> };
}) {
  const [providers, setProviders] = useState<{ provider: Provider; enabled: boolean }[] | null>(
    null
  );
  const pending = useRef(false);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [callbackMessage, setCallbackMessage] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const { error, run, clearError } = useAsyncError();

  // Sync provider availability and callback state from the server/browser URL.
  useEffect(() => {
    const controller = new AbortController();
    clearError();
    const code = new URLSearchParams(window.location.search).get("auth_error");
    setCallbackMessage(code?.startsWith("social_") ? ERROR_RULES[code]?.message : undefined);
    void run(
      async () => {
        const available = await api.socialProviders(controller.signal);
        if (!controller.signal.aborted) setProviders(available.providers);
        return true;
      },
      { fallback: "Couldn't load sign-in methods. Please retry.", signal: controller.signal }
    );
    return () => controller.abort();
  }, [attempt, run, clearError]);

  async function start(provider: Provider) {
    if (pending.current) return;
    pending.current = true;
    try {
      clearError();
      setBusy(provider);
      const from = new URLSearchParams(window.location.search).get("from") ?? undefined;
      const result = await run(() => api.startSocial(provider, { intent: "login", from }));
      if (result) window.location.assign(result.url);
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  return (
    <div className="auth-methods">
      <ErrorBanner message={error?.message ?? callbackMessage} />
      {SOCIAL_PROVIDERS.map((provider) => (
        <button
          key={provider}
          type="button"
          className="auth-method"
          disabled={
            busy !== null || !providers?.some((item) => item.provider === provider && item.enabled)
          }
          onClick={() => void start(provider)}
        >
          <ProviderMark provider={provider} />
          {busy === provider ? "Opening…" : `Continue with ${names[provider]}`}
        </button>
      ))}
      <button
        ref={username.ref}
        type="button"
        className="auth-method"
        disabled={busy !== null}
        onClick={username.onSelect}
      >
        <SiteIcon name="user" weight={2} />
        Continue with username
      </button>
      {!providers && !error && (
        <p role="status" className="auth-status">
          Loading sign-in methods…
        </p>
      )}
      {providers && providers.every((item) => !item.enabled) && (
        <p className="auth-status">Google and GitHub sign-in are currently unavailable.</p>
      )}
      {error && (
        <button
          type="button"
          className="auth-method"
          onClick={() => setAttempt((value) => value + 1)}
        >
          Retry
        </button>
      )}
    </div>
  );
}

// Official marks: developers.google.com/identity/branding-guidelines and brand.github.com/foundations/logo.
export function ProviderMark({ provider }: { provider: Provider }) {
  return (
    <Image
      className="size-[18px] flex-none object-contain"
      src={provider === "google" ? "/auth/google.png" : "/auth/github.svg"}
      width={18}
      height={18}
      alt=""
      aria-hidden="true"
      unoptimized
    />
  );
}
