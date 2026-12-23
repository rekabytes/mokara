"use client";
import { useState, type FormEvent } from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { setSessionUser } from "@/lib/session";
import { Section } from "./Section";

/** People who signed up with Google or GitHub start with a made-up username. */
export function UsernameClaim({ temporary }: { temporary: string }) {
  const [username, setUsername] = useState("");
  const { act, busy, error } = useAction();
  const valid = /^[a-z0-9_]{3,20}$/.test(username);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid) return;
    const result = await act(() => api.claimUsername(username), {
      fallback: "Couldn’t save that username. Try again.",
    });
    if (result) setSessionUser(result.user);
  }
  return (
    <Section
      title="Pick your username"
      help="Teammates use it to invite you. You can only pick it once."
    >
      <form className="settings-line" onSubmit={submit}>
        <label className="app-dialog-field">
          Username
          <span className="app-at">
            @
            <input
              maxLength={20}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="username-rule"
              disabled={busy}
              value={username}
              onChange={(event) =>
                setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
              }
            />
          </span>
        </label>
        <button className="app-button" disabled={!valid || busy}>
          {busy ? "Saving…" : "Use this name"}
        </button>
      </form>
      <p className="settings-hint" id="username-rule">
        3 to 20 small letters, numbers or underscores. Until then you’re @{temporary}.
      </p>
      <ErrorBanner className="mt-4" message={error?.message} />
    </Section>
  );
}
