"use client";
import Link from "next/link";
import { ReadFailed } from "@/components/ReadFailed";
import type { TeamWithRole } from "@/lib/api";
import {
  bytesText,
  capNum,
  capWord,
  isUnlimited,
  planNote,
  STARTER_PRICE,
  starterRows,
} from "./billing-copy";
import { Attention } from "./Section";
import { fullDay } from "./settings-model";
import type { useSettingsBilling } from "./use-settings-billing";

export function PlanTab({
  billing,
  billingError,
  billingBusy,
  loadBilling,
  onUpgrade,
  onManage,
  showPitch,
  containers,
}: ReturnType<typeof useSettingsBilling> & { containers: TeamWithRole[] }) {
  if (!billing)
    return billingError ? (
      <ReadFailed message={billingError.message} onRetry={() => void loadBilling()} />
    ) : (
      <p className="work-none work-wait" role="status">
        Loading your plan…
      </p>
    );
  if (isUnlimited(billing))
    return (
      <div className="plan-head">
        <div>
          <h2>No limits</h2>
          <p>This Mokara runs on its own server, so there’s no plan and nothing to pay.</p>
        </div>
      </div>
    );

  const { caps, people, storage } = billing;
  const note = planNote(billing);
  const owned = containers.filter((team) => team.kind === "team" && team.role === "owner").length;
  const rows = starterRows(billing.plans);
  return (
    <>
      {billing.grace_until && (
        <Attention
          action={
            billing.has_subscription && (
              <button
                type="button"
                className="app-button"
                disabled={billingBusy}
                onClick={() => void onManage()}
              >
                Update card
              </button>
            )
          }
        >
          <b>Your last payment didn’t go through.</b> {capWord(billing.plan)} stays on until{" "}
          {fullDay(billing.grace_until)}. Update your card to keep it.
        </Attention>
      )}
      <div className="plan-head">
        <div>
          <h2>{capWord(billing.plan)}</h2>
          {note && <p>{note}</p>}
        </div>
        {billing.billing_configured && billing.has_subscription && (
          <button
            type="button"
            className="app-button is-quiet"
            disabled={billingBusy}
            onClick={() => void onManage()}
          >
            Manage billing
          </button>
        )}
      </div>
      <dl className="plan-use">
        {people?.scope === "account" ? (
          <Use
            label="People"
            used={people.used}
            limit={people.limit}
            note="You and everyone in the teams you own. Someone in two teams counts once."
          />
        ) : (
          <div>
            <dt>
              People in each workspace
              <b>{caps.members === null ? "No limit" : `Up to ${caps.members}`}</b>
            </dt>
            <dd>
              {billing.plan === "free"
                ? "Including you."
                : "Including you. Your plan keeps this older limit until you change to another paid plan. Then people count once across all your teams."}
            </dd>
          </div>
        )}
        <Use
          label="Storage"
          used={storage?.used_bytes ?? null}
          limit={caps.storage_bytes}
          format={bytesText}
          note="Files in all your workspaces, including what teammates add to your teams."
        />
        <Use
          label="Teams you own"
          used={owned}
          limit={caps.teams}
          note="Teams other people own don’t count."
        />
        <div>
          <dt>
            Largest file<b>{bytesText(caps.file_bytes)}</b>
          </dt>
          <dd>For each file added to a task or mDrive.</dd>
        </div>
      </dl>
      {showPitch && (
        <section className="plan-up">
          <div>
            <h2>Starter, {STARTER_PRICE} a month</h2>
            <p>Cancel whenever you like.</p>
          </div>
          <button
            type="button"
            className="app-button"
            disabled={billingBusy}
            onClick={() => void onUpgrade()}
          >
            {billingBusy ? "Opening…" : "Upgrade"}
          </button>
          {rows.length > 0 && (
            <table>
              <thead>
                <tr>
                  <td />
                  <th scope="col">Free</th>
                  <th scope="col">Starter</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, free, starter]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td>{free}</td>
                    <td>{starter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
      <Link className="settings-link" href="/pricing">
        Compare all plans
      </Link>
    </>
  );
}

function Use({
  label,
  used,
  limit,
  format = capNum,
  note,
}: {
  label: string;
  /** Null when the server couldn't say, which is not the same as none. */
  used: number | null;
  limit: number | null;
  format?: (value: number | null) => string;
  note: string;
}) {
  const amount =
    limit === null
      ? used === null
        ? "No limit"
        : `${format(used)}, no limit`
      : used === null
        ? `Up to ${format(limit)}`
        : `${format(used)} of ${format(limit)}`;
  return (
    <div>
      <dt>
        {label}
        <b>{amount}</b>
      </dt>
      <dd>
        {limit !== null && used !== null && (
          <span className="app-meter" data-full={used >= limit || undefined} aria-hidden="true">
            <i style={{ width: `${limit ? Math.min(100, (used / limit) * 100) : 0}%` }} />
          </span>
        )}
        {note}
      </dd>
    </div>
  );
}
