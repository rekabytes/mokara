"use client";

import { TEXT } from "@mokara/shared/limits";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { useAsyncError } from "@/hooks/useAsyncError";
import { AuthField } from "@/components/AuthField";
import { ErrorBanner } from "@/components/ErrorBanner";

export function SiteAccessForm() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { error, clearError, run } = useAsyncError();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    clearError();
    setLoading(true);
    const opened = await run(async () => {
      await api.openSite(password);
      return true;
    });
    // The address never changed, so reloading opens the page they asked for.
    if (opened) window.location.reload();
    else setLoading(false);
  }

  return (
    <form onSubmit={onSubmit}>
      <AuthField
        label="Site password"
        type="password"
        autoComplete="current-password"
        autoFocus
        required
        maxLength={TEXT.sitePassword}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <ErrorBanner message={error?.message} />
      <button type="submit" className="auth-submit" disabled={loading || !password}>
        {loading ? "Opening…" : "Continue"}
      </button>
    </form>
  );
}
