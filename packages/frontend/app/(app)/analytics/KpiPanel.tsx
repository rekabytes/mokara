"use client";
import { count } from "@mokara/shared/format";
import { useCallback, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import { ReadFailed } from "@/components/ReadFailed";
import { PanelContent } from "@/components/SidePanel";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api";
import { goalValue, type KpiGoal, type KpiGoalReview } from "@/lib/kpi-goals";
import { nextPeriodDates } from "@/lib/kpi-periods";
import { KpiChanges } from "./KpiChanges";
import { KpiCompare } from "./KpiCompare";
import { KpiTrend } from "./KpiTrend";
import { calendarDay, dayName } from "./days";
import { cadence, kpiToday, periodName, periodText, reached, timeLeft } from "./kpi-model";

type Observation = KpiGoalReview["observations"][number];

export function KpiPanel({
  teamId,
  goal,
  userId,
  onDialog,
  onOpen,
  onChanged,
  onClose,
}: {
  teamId: string;
  goal: KpiGoal;
  userId: string | null;
  onDialog: (kind: "check_in" | "edit" | "next") => void;
  onOpen: (id: string) => void;
  onChanged: () => void;
  onClose: () => void;
}) {
  const today = kpiToday();
  const { id, revision } = goal;
  // A saved check-in raises the revision, which reads the list again.
  const review = useLive(
    useCallback(() => api.kpiGoalReview(teamId, id), [teamId, id]),
    { version: revision }
  );
  const [older, setOlder] = useState<{ rows: Observation[]; next: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const { run, error } = useAsyncError();
  const observations = review.data ? [...review.data.observations, ...(older?.rows ?? [])] : [];
  const cursor = older ? older.next : review.data?.next_cursor;
  const next = nextPeriodDates(goal.end_date, cadence(goal));
  const nextName = periodName(next, today);

  async function once(work: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    await work();
    pending.current = false;
    setBusy(false);
  }
  const showOlder = () =>
    once(async () => {
      if (!cursor) return;
      const page = await run(() => api.kpiGoalReview(teamId, id, cursor), {
        fallback: "Couldn’t load older check-ins.",
      });
      if (page)
        setOlder((old) => ({
          rows: [...(old?.rows ?? []), ...page.observations],
          next: page.next_cursor,
        }));
    });
  const archive = (archived: boolean) =>
    once(async () => {
      const owner = goal.owner_id ?? userId;
      if (!owner) return;
      const saved = await run(
        () =>
          api.updateKpiGoal(teamId, id, {
            request_id: crypto.randomUUID(),
            expected_revision: revision,
            name: goal.name,
            owner_id: owner,
            contributor_ids: goal.contributor_ids,
            archived,
          }),
        { fallback: "Couldn’t save this KPI." }
      );
      if (saved) onChanged();
    });

  return (
    <PanelContent
      label="KPI"
      onClose={onClose}
      top={
        <div className="work-detail-top">
          <span className="kpi-kind">
            {goal.scope === "team" ? "Shared with the team" : "Only you"}
            {goal.archived && ", archived"}
          </span>
          {(goal.can_manage || goal.can_create_period) && (
            <PropertyMenu
              look="icon"
              label="KPI actions"
              value={<LineIcon name="dots" size={18} weight={2.6} />}
            >
              {goal.can_create_period && (
                <MenuAction onClick={() => onDialog("next")}>
                  <LineIcon name="next" />
                  Set up {/\d/.test(nextName) ? "the next period" : nextName}
                </MenuAction>
              )}
              {goal.can_manage && (
                <>
                  <MenuAction onClick={() => onDialog("edit")}>
                    <LineIcon name="pencil" />
                    Edit KPI
                  </MenuAction>
                  <hr />
                  <MenuAction onClick={() => void archive(!goal.archived)}>
                    <LineIcon name={goal.archived ? "restore" : "archive"} />
                    {goal.archived ? "Bring back" : "Archive"}
                  </MenuAction>
                </>
              )}
            </PropertyMenu>
          )}
          <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <LineIcon name="close" size={18} weight={2} />
          </button>
        </div>
      }
    >
      <h2>{goal.name}</h2>
      <p className="kpi-big">
        <b>{goal.current_value === null ? "No result yet" : goalValue(goal, goal.current_value)}</b>
        <span>of {goalValue(goal, goal.target)}</span>
      </p>
      <span
        className="app-meter kpi-meter"
        role="progressbar"
        aria-label={goal.name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={goal.progress ?? undefined}
        aria-valuetext={goal.progress === null ? "No result yet" : `${goal.progress}%`}
      >
        <i style={{ width: `${goal.progress ?? 0}%` }} />
      </span>
      <p className="kpi-under">
        <span>
          {goal.progress === null
            ? goal.archived
              ? "No check-ins"
              : "Waiting for the first check-in"
            : reached(goal)
              ? "Target reached"
              : `${Math.floor(goal.progress)}% of the way`}
        </span>
        <span>{goal.archived ? "Archived" : timeLeft(goal, today)}</span>
      </p>
      {goal.can_check_in && (
        <div className="work-buttons">
          <button type="button" className="app-button" onClick={() => onDialog("check_in")}>
            Check in
          </button>
        </div>
      )}
      <ErrorBanner className="mt-3" message={error?.message} />
      {!review.data && review.error && (
        <ReadFailed message={review.error.message} onRetry={review.refresh} />
      )}
      {observations.length > 0 && (
        <section>
          <h3>Trend</h3>
          <KpiTrend goal={goal} observations={observations} today={today} />
        </section>
      )}
      <dl className="app-props">
        <dt>Owner</dt>
        <dd className="app-prop-text analytics-with-mark">
          {goal.owner_id ? (
            <>
              <Avatar name={goal.owner_name} />
              {goal.owner_name}
            </>
          ) : (
            `Nobody, was ${goal.owner_name}`
          )}
        </dd>
        <dt>Period</dt>
        <dd className="app-prop-text">{periodText(goal, today)}</dd>
        <dt>Started at</dt>
        <dd className="app-prop-text">{goalValue(goal, goal.baseline)}</dd>
      </dl>
      {observations.length > 0 && (
        <section>
          <h3>
            Check-ins
            <span>
              {observations.length}
              {cursor ? "+" : ""}
            </span>
          </h3>
          <ul className="kpi-check-ins">
            {observations.map((row) => (
              <li key={row.id}>
                <b>{goalValue(goal, row.value)}</b>
                <small>
                  {row.author_name}, {dayName(calendarDay(row.observed_on), calendarDay(today))}
                </small>
                {row.note && <p>{row.note}</p>}
              </li>
            ))}
          </ul>
          {cursor && (
            <button
              type="button"
              className="analytics-link"
              disabled={busy}
              onClick={() => void showOlder()}
            >
              {busy ? "Loading…" : "Show older check-ins"}
            </button>
          )}
        </section>
      )}
      {(goal.previous_goal_id || goal.next_goal_id) && (
        <KpiCompare teamId={teamId} goal={goal} today={today} onOpen={onOpen} />
      )}
      <KpiChanges key={revision} teamId={teamId} goalId={id} />
      {goal.scope === "team" && goal.contributor_ids.length > 0 && (
        <p className="analytics-note kpi-helpers">
          {count(goal.contributor_ids.length, "teammate")} can also check in.
        </p>
      )}
    </PanelContent>
  );
}
