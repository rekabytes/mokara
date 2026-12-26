"use client";
import { COUNTS } from "@mokara/shared/limits";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { McpPermissions } from "@/components/McpPermissions";
import type { McpScope } from "@mokara/shared/agent-access";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useAsyncError } from "@/hooks/useAsyncError";
import { ErrorBanner } from "@/components/ErrorBanner";
import { tileIn } from "@/lib/motion";

// Setup exists so agents can work with tasks; start at Tasks, not Read only.
const DEFAULT_SCOPES: McpScope[] = ["mokara:read", "mokara:write"];
type DeviceRequest = Awaited<ReturnType<typeof api.mcpDevice>>;
type Outcome = { status: "approved" | "denied"; agents: number };

function CodeEntry() {
  const router = useRouter();
  const [value, setValue] = useState("");
  return (
    <form
      className="mt-5 grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const code = value.trim();
        if (code) router.replace(`/mcp/device?code=${encodeURIComponent(code)}`);
      }}
    >
      <label className="grid gap-2 text-sm font-medium">
        Code shown by your agent
        <input
          className="field min-h-12 font-mono uppercase tracking-widest"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="ABCD-EFGH"
          autoComplete="off"
          spellCheck={false}
          maxLength={20}
        />
      </label>
      <button className="btn-base btn-primary min-h-11" disabled={!value.trim()}>
        Continue
      </button>
    </form>
  );
}

export function DeviceScreen() {
  const code = useSearchParams().get("code") ?? "";
  const session = useSession();
  const { error, run, clearError } = useAsyncError();
  const [snapshot, setSnapshot] = useState<{
    code: string;
    userId: string;
    request: DeviceRequest;
  } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [scopes, setScopes] = useState<McpScope[]>(DEFAULT_SCOPES);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const pending = useRef(false);
  const mutation = useRef<AbortController | null>(null);
  const from = `/mcp/device${code ? `?code=${encodeURIComponent(code)}` : ""}`;
  const userId = session.status === "authed" ? session.user.id : null;
  const data = snapshot?.code === code && snapshot.userId === userId ? snapshot.request : null;
  // Load the pending setup request once the user is signed in. Cancel the read
  // when the code or the user changes.
  useEffect(() => {
    if (!userId || !code) return;
    const controller = new AbortController();
    clearError();
    void run(() => api.mcpDevice(code, controller.signal), {
      signal: controller.signal,
      loginFrom: from,
    }).then((result) => {
      if (result && !controller.signal.aborted) {
        setSnapshot({ code, userId, request: result });
        setSelected(result.workspaces.length === 1 ? result.workspaces.map((w) => w.id) : []);
        setScopes(DEFAULT_SCOPES);
        setOutcome(null);
      }
    });
    return () => {
      controller.abort();
      mutation.current?.abort();
    };
  }, [code, userId, from, run, clearError]);
  const allowed = selected.filter((id) =>
    data?.workspaces.some((workspace) => workspace.id === id)
  );
  async function decide(approve: boolean) {
    if (pending.current || !data || (approve && !allowed.length)) return;
    pending.current = true;
    const controller = new AbortController();
    mutation.current = controller;
    setBusy(true);
    clearError();
    try {
      const result = await run(
        () =>
          api.decideMcpDevice(
            {
              code: data.user_code,
              approve,
              workspace_ids: approve ? allowed : [],
              scopes: approve ? scopes : ["mokara:read"],
            },
            controller.signal
          ),
        { loginFrom: from, signal: controller.signal }
      );
      if (result) setOutcome(result);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[640px] flex-col justify-center px-5 py-10">
      <Link
        href="/"
        className="mb-6 self-start text-lg font-medium tracking-tight text-[var(--color-ink)] no-underline"
      >
        Mokara
      </Link>
      <motion.section
        variants={tileIn}
        initial="hidden"
        animate="show"
        className="card min-w-0 p-6 sm:p-9"
        aria-labelledby="device-title"
      >
        <p className="mb-3 text-xs font-medium uppercase tracking-widest text-[var(--color-accent)]">
          Agent setup
        </p>
        <h1 id="device-title" className="m-0 text-3xl font-medium tracking-tight">
          Connect your coding agents
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--color-ink-muted)]">
          One approval connects every agent listed below. Each gets its own connection, which you
          can remove at any time in Settings.
        </p>
        {outcome ? (
          <div role="status" className="mt-6">
            <p className="m-0 text-base font-medium">
              {outcome.status === "approved"
                ? `Approved ${outcome.agents === 1 ? "1 agent" : `${outcome.agents} agents`}.`
                : "Declined. Nothing was changed."}
            </p>
            <p className="mt-2 text-sm leading-6 text-[var(--color-ink-muted)]">
              {outcome.status === "approved"
                ? "Go back to your agent. It finishes the setup and checks the connection. You can close this tab."
                : "You can close this tab."}
            </p>
          </div>
        ) : session.status === "anonymous" ? (
          <Link
            className="btn-base btn-primary mt-5 min-h-12 w-full"
            href={`/login?from=${encodeURIComponent(from)}`}
          >
            Sign in to continue
          </Link>
        ) : session.status === "error" ? (
          <>
            <ErrorBanner message={session.error.message} />
            <button className="btn-base btn-ghost mt-3" onClick={() => void session.refresh()}>
              Try again
            </button>
          </>
        ) : session.status !== "authed" ? (
          <p role="status">Checking your account…</p>
        ) : !code ? (
          <CodeEntry />
        ) : data ? (
          <>
            <p className="my-5 text-sm text-[var(--color-ink-muted)]">
              Signed in as{" "}
              <span className="text-[var(--color-ink)]">
                {session.user.display_name || session.user.username}
              </span>
            </p>
            <div className="rounded-[var(--radius-btn)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4">
              <p className="m-0 text-xs text-[var(--color-ink-muted)]">
                Check this code matches the one your agent showed you
              </p>
              <p className="mb-3 mt-1 font-mono text-2xl tracking-widest">{data.user_code}</p>
              <dl className="m-0 grid gap-2 text-xs leading-5">
                <div>
                  <dt className="text-[var(--color-ink-muted)]">Computer</dt>
                  <dd className="m-0 break-words">{data.machine}</dd>
                </div>
                <div>
                  <dt className="text-[var(--color-ink-muted)]">Agents</dt>
                  <dd className="m-0">
                    <ul className="m-0 list-none p-0">
                      {data.agents.map((agent) => (
                        <li key={agent.id} className="break-words">
                          {agent.name}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </dl>
              <p className="mb-0 mt-3 text-xs leading-5 text-[var(--color-ink-muted)]">
                Approve only if you started Mokara setup on this computer in the last few minutes.
                If someone sent you this link, deny it.
              </p>
            </div>
            <p className="mb-1 mt-5 text-sm font-medium">
              Permissions · {data.connection_days} days
            </p>
            <p className="mt-1 text-sm leading-6 text-[var(--color-ink-muted)]">
              Every agent listed gets the same access. Read access is always included.
            </p>
            <McpPermissions scopes={scopes} onScopesChange={setScopes} disabled={busy} />
            <fieldset disabled={busy} className="my-5 min-w-0">
              <legend className="mb-3 text-sm font-medium">Allow access to</legend>
              <div className="grid max-h-64 gap-2 overflow-auto">
                {data.workspaces.map((workspace) => (
                  <label
                    key={workspace.id}
                    className="flex min-w-0 cursor-pointer items-center gap-3 rounded-[var(--radius-btn)] border border-[var(--color-border-soft)] px-4 py-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-[var(--color-accent)]"
                      checked={selected.includes(workspace.id)}
                      disabled={
                        !selected.includes(workspace.id) &&
                        selected.length >= COUNTS.agentWorkspaces
                      }
                      onChange={(event) =>
                        setSelected((current) =>
                          event.target.checked
                            ? [...current, workspace.id]
                            : current.filter((id) => id !== workspace.id)
                        )
                      }
                    />
                    <span className="break-words">{workspace.name}</span>
                  </label>
                ))}
              </div>
              {!data.workspaces.length && (
                <p className="text-sm text-[var(--color-ink-muted)]">
                  You need a workspace before you can connect an agent.
                </p>
              )}
              <p className="mb-0 mt-2 text-xs text-[var(--color-ink-muted)]">
                Select up to {COUNTS.agentWorkspaces} workspaces.
              </p>
            </fieldset>
            <ErrorBanner message={error?.message} />
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                disabled={busy}
                className="btn-base btn-ghost min-h-11 flex-1"
                onClick={() => void decide(false)}
              >
                Deny
              </button>
              <button
                disabled={busy || !allowed.length}
                className="btn-base btn-primary min-h-11 flex-1"
                onClick={() => void decide(true)}
              >
                {busy
                  ? "Approving…"
                  : `Approve ${data.agents.length === 1 ? "agent" : `${data.agents.length} agents`}`}
              </button>
            </div>
          </>
        ) : error ? (
          <>
            <ErrorBanner message={error.message} />
            {/* A mistyped code should not be a dead end. */}
            <CodeEntry key={code} />
          </>
        ) : (
          <p role="status">Loading setup request…</p>
        )}
      </motion.section>
    </main>
  );
}
