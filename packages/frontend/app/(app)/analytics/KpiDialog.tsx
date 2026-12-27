"use client";
import { TEXT } from "@mokara/shared/limits";
import { useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { AppSelect } from "@/components/AppSelect";
import { ErrorBanner } from "@/components/ErrorBanner";
import { api } from "@/lib/api";
import {
  goalValue,
  type CreateKpiGoalInput,
  type KpiGoal,
  type KpiGoalList,
} from "@/lib/kpi-goals";
import { nextPeriodDates } from "@/lib/kpi-periods";
import { calendarDay, isoDay } from "./days";
import { amount, cadence, periodName, periodText } from "./kpi-model";
import { useSaveOnce } from "./use-save-once";

const MEASURES = [
  { id: "number", label: "Number" },
  { id: "percentage", label: "Percent" },
  { id: "money", label: "Money" },
] as const;

/** A new KPI, the next period of one, or the details of one that exists. Its
 * numbers and dates never change afterwards, so past results keep their meaning. */
export function KpiDialog({
  teamId,
  userId,
  list,
  goal,
  previous,
  today,
  onSaved,
  onClose,
}: {
  teamId: string;
  userId: string;
  list: KpiGoalList;
  goal: KpiGoal | null;
  previous: KpiGoal | null;
  today: string;
  onSaved: (id: string) => void;
  onClose: () => void;
}) {
  const seed = goal ?? previous;
  const isMember = (id: string) => list.members.some((member) => member.id === id);
  const following = previous && nextPeriodDates(previous.end_date, cadence(previous));
  const [name, setName] = useState(seed?.name ?? "");
  const [measure, setMeasure] = useState<CreateKpiGoalInput["measurement"]>(
    seed?.measurement ?? "number"
  );
  const [unit, setUnit] = useState(seed?.unit ?? "");
  const [baseline, setBaseline] = useState(seed?.baseline ?? "0");
  const [target, setTarget] = useState(seed?.target ?? "");
  const [from, setFrom] = useState(following?.start_date ?? today);
  const [until, setUntil] = useState(following?.end_date ?? isoDay(calendarDay(today) + 30));
  const [scope, setScope] = useState(seed?.scope ?? (list.can_create_team ? "team" : "personal"));
  const [owner, setOwner] = useState(
    seed?.owner_id && isMember(seed.owner_id) ? seed.owner_id : userId
  );
  const [helpers, setHelpers] = useState(seed?.contributor_ids.filter(isMember) ?? []);
  const [problem, setProblem] = useState<string | null>(null);
  const { save, busy, error } = useSaveOnce();
  const others = list.members.filter((member) => member.id !== owner);
  const named = following ? periodName(following, today) : "";
  const nextName = /\d/.test(named) ? "the next period" : named;

  async function submit() {
    const start = amount(baseline);
    const end = amount(target);
    const outside = (value: string | null) =>
      measure === "percentage" && value !== null && (Number(value) < 0 || Number(value) > 100);
    const wrong = !name.trim()
      ? "Give the KPI a name."
      : goal
        ? null
        : measure === "money" && !/^[A-Z]{3}$/.test(unit)
          ? "Use a three-letter currency code, such as MYR."
          : start === null || end === null
            ? "Enter the start and the target as numbers, such as 0 and 100."
            : outside(start) || outside(end)
              ? "Percentages are between 0 and 100."
              : Number(start) === Number(end)
                ? "The target has to be different from where it starts."
                : !from || !until || until < from
                  ? "The last day has to be after the first."
                  : null;
    setProblem(wrong);
    if (wrong) return;
    const contributor_ids = scope === "team" ? helpers.filter((id) => id !== owner) : [];
    const details = { name: name.trim(), owner_id: owner, contributor_ids };
    if (goal) {
      const saved = await save(
        { ...details, expected_revision: goal.revision, archived: goal.archived },
        (input) => api.updateKpiGoal(teamId, goal.id, input)
      );
      if (saved) onSaved(saved.goal.id);
      return;
    }
    if (start === null || end === null) return;
    const values = {
      ...details,
      scope,
      measurement: measure,
      unit: previous ? previous.unit : measure === "percentage" ? "%" : unit.trim() || null,
      baseline: start,
      target: end,
      start_date: from,
      end_date: until,
    };
    const saved = previous
      ? await save({ ...values, expected_revision: previous.revision }, (input) =>
          api.createKpiPeriod(teamId, previous.id, input)
        )
      : await save(values, (input) => api.createKpiGoal(teamId, input));
    if (saved) onSaved(saved.goal.id);
  }

  return (
    <AppDialog
      size="medium"
      title={goal ? "Edit KPI" : previous ? `Set up ${nextName}` : "New KPI"}
      help={
        goal
          ? `${goalValue(goal, goal.baseline)} to ${goalValue(goal, goal.target)}, ${periodText(goal, today)}. These stay as they are, so past results keep their meaning.`
          : previous
            ? `A new period with its own target. ${periodName(previous, today)} stays as it is.`
            : "A number you record yourself, with a target and dates."
      }
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy}>
            {busy ? "Saving…" : goal ? "Save" : previous ? `Create ${nextName}` : "Create KPI"}
          </button>
        </>
      }
    >
      <fieldset disabled={busy}>
        <label className="app-dialog-field">
          Name
          <input
            data-autofocus
            maxLength={TEXT.kpiName}
            autoComplete="off"
            placeholder="Online sales"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        {!seed && (
          <>
            <p className="app-dialog-field" id="kpi-measure">
              Measured in
            </p>
            <div className="app-choice" role="group" aria-labelledby="kpi-measure">
              {MEASURES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={measure === id}
                  onClick={() => {
                    if (id === measure) return;
                    setMeasure(id);
                    setUnit(id === "money" ? "MYR" : "");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {measure !== "percentage" && (
              <label className="app-dialog-field">
                {measure === "money" ? "Currency" : "Unit, optional"}
                <input
                  autoComplete="off"
                  maxLength={measure === "money" ? 3 : TEXT.kpiUnit}
                  placeholder={measure === "money" ? "MYR" : "hours"}
                  value={unit}
                  onChange={(event) =>
                    setUnit(
                      measure === "money" ? event.target.value.toUpperCase() : event.target.value
                    )
                  }
                />
              </label>
            )}
          </>
        )}
        <div className="app-dialog-pair">
          {!goal && (
            <>
              <label className="app-dialog-field">
                Starts at
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  value={baseline}
                  onChange={(event) => setBaseline(event.target.value)}
                />
              </label>
              <label className="app-dialog-field">
                Target
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="100"
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                />
              </label>
              <label className="app-dialog-field">
                From
                <input
                  type="date"
                  min={following?.start_date}
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </label>
              <label className="app-dialog-field">
                Until
                <input
                  type="date"
                  min={from}
                  value={until}
                  onChange={(event) => setUntil(event.target.value)}
                />
              </label>
            </>
          )}
          <label className="app-dialog-field">
            Owner
            <AppSelect
              value={owner}
              disabled={scope === "personal"}
              onChange={(event) => setOwner(event.target.value)}
            >
              {list.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </AppSelect>
          </label>
          {!seed && (
            <label className="app-dialog-field">
              Who can see it
              <AppSelect
                value={scope}
                disabled={!list.can_create_team}
                onChange={(event) => {
                  const personal = event.target.value === "personal";
                  setScope(personal ? "personal" : "team");
                  if (personal) setOwner(userId);
                }}
              >
                {list.can_create_team && <option value="team">The whole team</option>}
                <option value="personal">Only you</option>
              </AppSelect>
            </label>
          )}
        </div>
        {scope === "team" && others.length > 0 && (
          <div className="kpi-helper-list" role="group" aria-labelledby="kpi-helpers">
            <p className="app-dialog-field" id="kpi-helpers">
              Who else can check in
            </p>
            {others.map((member) => (
              <label key={member.id}>
                <input
                  type="checkbox"
                  checked={helpers.includes(member.id)}
                  onChange={(event) =>
                    setHelpers((old) =>
                      event.target.checked
                        ? [...old, member.id]
                        : old.filter((id) => id !== member.id)
                    )
                  }
                />
                {member.name}
              </label>
            ))}
          </div>
        )}
        {!seed && !list.can_create_team && (
          <p className="analytics-note">
            Only you will see it. In a workspace with teammates, its owner can share KPIs with
            everyone.
          </p>
        )}
      </fieldset>
      <ErrorBanner className="mt-4" message={problem ?? error?.message} />
    </AppDialog>
  );
}
