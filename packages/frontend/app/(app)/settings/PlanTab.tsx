"use client";
import { useState } from "react";
import Link from "next/link";
import { ReadFailed } from "@/components/ReadFailed";
import type { BillingInfo, TeamWithRole } from "@/lib/api";
import {
  FREE_PLAN,
  FREE_YEAR_MONTHS,
  planName,
  priceText,
  TRIAL_DAYS,
  TRIAL_TEXT,
  type BillingInterval,
  type PlanChoice,
} from "@mokara/shared/plans";
import {
  capBytes,
  capNum,
  isUnlimited,
  paymentNote,
  pickChoice,
  planChoices,
  planNote,
  planRows,
} from "./billing-copy";
import { Attention } from "./Section";
import type { useSettingsBilling } from "./use-settings-billing";

export function PlanTab({
  billing,
  billingError,
  billingBusy,
  loadBilling,
  onUpgrade,
  onManage,
  showPitch,
  start,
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
          <b>Your last payment didn’t go through.</b>{" "}
          {paymentNote(billing.plan, billing.grace_until)}
        </Attention>
      )}
      <div className="plan-head">
        <div>
          <h2>{planName(billing.plan)}</h2>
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
          format={capBytes}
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
            Largest file<b>{capBytes(caps.file_bytes)}</b>
          </dt>
          <dd>For each file added to a task or mDrive.</dd>
        </div>
      </dl>
      {showPitch && (
        <PlanPicker billing={billing} start={start} busy={billingBusy} onUpgrade={onUpgrade} />
      )}
      <Link className="settings-link" href="/pricing">
        Compare all plans
      </Link>
    </>
  );
}

const INTERVALS: Record<BillingInterval, string> = {
  monthly: "Monthly",
  yearly: `Yearly, ${FREE_YEAR_MONTHS} months free`,
};

function PlanPicker({
  billing,
  start,
  busy,
  onUpgrade,
}: {
  billing: BillingInfo;
  start?: PlanChoice;
  busy: boolean;
  onUpgrade: (choice: PlanChoice) => Promise<void>;
}) {
  const choices = planChoices(billing.purchase_options);
  const [choice, setChoice] = useState(
    choices[0] && start ? pickChoice(choices, choices[0], start) : choices[0]
  );
  if (!choice) return null;
  const plans = [...new Set(choices.map((c) => c.plan))];
  const intervals = [...new Set(choices.map((c) => c.interval))];
  const name = planName(choice.plan);
  const trial = billing.trial === "available";
  const rows = planRows(billing.plans, choice.plan);
  return (
    <section className="plan-up" aria-label="Upgrade">
      {(plans.length > 1 || intervals.length > 1) && (
        <div className="plan-pick">
          {plans.length > 1 && (
            <div role="group" aria-label="Plan">
              {plans.map((plan) => (
                <button
                  key={plan}
                  type="button"
                  aria-pressed={choice.plan === plan}
                  onClick={() => setChoice(pickChoice(choices, choice, { plan }))}
                >
                  {planName(plan)}
                </button>
              ))}
            </div>
          )}
          {intervals.length > 1 && (
            <div role="group" aria-label="How often to pay">
              {intervals.map((interval) => (
                <button
                  key={interval}
                  type="button"
                  aria-pressed={choice.interval === interval}
                  onClick={() => setChoice(pickChoice(choices, choice, { interval }))}
                >
                  {INTERVALS[interval]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div aria-live="polite">
        <h2>
          {name}, {trial ? TRIAL_TEXT : priceText(choice)}
        </h2>
        <p>
          {trial
            ? `$0 today, then ${priceText(choice)}. Cancel in the first ${TRIAL_DAYS} days and you pay nothing.`
            : "Cancel whenever you like."}
        </p>
      </div>
      <button
        type="button"
        className="app-button"
        disabled={busy}
        onClick={() => void onUpgrade(choice)}
      >
        {busy ? "Opening…" : trial ? `Start ${TRIAL_TEXT}` : `Upgrade to ${name}`}
      </button>
      {rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <td />
              <th scope="col">{FREE_PLAN.name}</th>
              <th scope="col">{name}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, free, paid]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{free}</td>
                <td>{paid}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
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
