"use client";

import { TEXT } from "@mokara/shared/limits";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { manualError } from "@/lib/errors";
import { useAsyncError } from "@/hooks/useAsyncError";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useContainers } from "@/lib/containers";

export default function NewTeamPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const { error, setError } = useAsyncError();
  const { create, error: containersError } = useContainers();
  const pending = useRef(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending.current) return;
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError(manualError("Team name is required"));
      return;
    }
    if (trimmed.length > TEXT.teamName) {
      setError(manualError(`Team name must be ${TEXT.teamName} characters or fewer`));
      return;
    }
    pending.current = true;
    setLoading(true);
    try {
      const team = await create(trimmed, "team");
      if (team) router.push(`/teams/${team.id}`);
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-9">
      <header className="mt-7 flex flex-col gap-2">
        <h1 className="m-0 text-[clamp(1.6rem,4vw,2.1rem)] font-bold leading-[1.15] tracking-[-0.025em]">
          Create a team
        </h1>
        <p className="m-0 text-[0.98rem] text-[var(--color-ink-muted)]">
          Invite teammates by username next. Your plan sets how many can join.
        </p>
      </header>

      <form
        onSubmit={onSubmit}
        className="card flex max-w-[480px] flex-col gap-[0.85rem] p-7 text-left"
      >
        <label className="flex flex-col gap-[0.35rem]">
          <span className="text-[0.78rem] font-semibold tracking-[0.01em] text-[var(--color-ink-muted)]">
            Team name
          </span>
          <input
            className="field"
            type="text"
            autoFocus
            required
            maxLength={TEXT.teamName}
            disabled={loading}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Acme"
          />
        </label>

        <ErrorBanner className="mb-4" message={error?.message ?? containersError?.message} />

        <div className="mt-2 flex justify-end gap-2">
          <Link href="/tasks" className="btn-base btn-ghost">
            Cancel
          </Link>
          <button type="submit" className="btn-base btn-primary" disabled={loading || !name.trim()}>
            {loading ? "Creating…" : "Create team"}
          </button>
        </div>
      </form>
    </div>
  );
}
