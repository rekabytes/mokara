"use client";
import { TEXT } from "@mokara/shared/limits";
import { useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { AppOption } from "@/components/AppOption";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAction } from "@/hooks/use-action";
import { api, type Project } from "@/lib/api";
import { COLORS } from "./team-model";

/** A new project, or the name and color of one that exists. Who can use it is
 * chosen once: the server never changes it afterwards. */
export function ProjectDialog({
  teamId,
  teamName,
  project,
  canShare,
  onSaved,
  onClose,
}: {
  teamId: string;
  teamName: string;
  project: Project | null;
  canShare: boolean;
  onSaved: (id: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(project?.name ?? "");
  const [color, setColor] = useState<string>(project?.color ?? COLORS[0].value);
  const [shared, setShared] = useState(canShare);
  const [problem, setProblem] = useState<string | null>(null);
  const { act, busy, error } = useAction();

  async function submit() {
    const trimmed = name.trim();
    setProblem(trimmed ? null : "Give the project a name.");
    if (!trimmed) return;
    await act(
      async () => {
        const saved = project
          ? await api.updateProject(project.id, { name: trimmed, color })
          : await api.createProject(teamId, {
              name: trimmed,
              color,
              scope: shared ? "team" : "personal",
            });
        await onSaved(saved.project.id);
      },
      { fallback: "Couldn’t save the project. Try again." }
    );
  }

  return (
    <AppDialog
      title={project ? "Name and color" : "New project"}
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy}>
            {busy ? "Saving…" : project ? "Save" : "Create project"}
          </button>
        </>
      }
    >
      <fieldset disabled={busy}>
        <label className="app-dialog-field">
          Name
          <input
            data-autofocus
            maxLength={TEXT.projectName}
            autoComplete="off"
            placeholder="Website Redesign"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <p className="app-dialog-field" id="project-color">
          Color
        </p>
        <div className="team-colors" role="radiogroup" aria-labelledby="project-color">
          {COLORS.map(({ name: label, value }) => (
            <input
              key={value}
              type="radio"
              name="project-color"
              aria-label={label}
              title={label}
              checked={color === value}
              style={{ color: value }}
              onChange={() => setColor(value)}
            />
          ))}
        </div>
        {!project && canShare && (
          <div role="radiogroup" aria-labelledby="project-scope">
            <p className="app-dialog-field" id="project-scope">
              Who can use it
            </p>
            <AppOption
              name="project-scope"
              title={`Everyone in ${teamName}`}
              note="Anyone can add their tasks to it"
              checked={shared}
              onPick={() => setShared(true)}
            />
            <AppOption
              name="project-scope"
              title="Only you"
              note="Your teammates can see it, but not use it"
              checked={!shared}
              onPick={() => setShared(false)}
            />
          </div>
        )}
      </fieldset>
      <ErrorBanner className="mt-4" message={problem ?? error?.message} />
    </AppDialog>
  );
}
