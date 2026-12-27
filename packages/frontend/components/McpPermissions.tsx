import Link from "next/link";
import {
  MCP_PERMISSIONS,
  MCP_PRESETS,
  matchingPreset,
  type McpScope,
} from "@mokara/shared/agent-access";
export function McpPermissions({
  scopes,
  onScopesChange,
  availableScopes,
  disabled = false,
}: {
  scopes: McpScope[];
  onScopesChange: (scopes: McpScope[]) => void;
  availableScopes?: string[];
  disabled?: boolean;
}) {
  const presets = MCP_PRESETS.filter(
    (preset) => !availableScopes || preset.scopes.every((scope) => availableScopes.includes(scope))
  );
  const active = matchingPreset(scopes);
  return (
    <div className="my-5 min-w-0">
      {presets.length > 1 && (
        <fieldset disabled={disabled} className="m-0 mb-5 min-w-0 border-0 p-0">
          <legend className="mb-3 text-sm font-medium">Access level</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {presets.map((preset) => {
              const checked = active?.id === preset.id;
              return (
                <label
                  key={preset.id}
                  className={`flex min-w-0 cursor-pointer flex-col gap-1 rounded-[var(--radius-btn)] border px-4 py-3 text-sm ${
                    checked
                      ? "border-[var(--color-accent)] bg-[var(--color-surface)]"
                      : "border-[var(--color-border-soft)]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="mcp-preset"
                      className="size-4 shrink-0 accent-[var(--color-accent)]"
                      checked={checked}
                      onChange={() => onScopesChange([...preset.scopes])}
                    />
                    <span className="font-medium">{preset.title}</span>
                  </span>
                  {"recommended" in preset && preset.recommended && (
                    <span className="text-xs text-[var(--color-accent)]">Recommended</span>
                  )}
                  <span className="text-xs leading-5 text-[var(--color-ink-muted)]">
                    {preset.description}
                  </span>
                </label>
              );
            })}
          </div>
          {!active && (
            <p className="mb-0 mt-2 text-xs text-[var(--color-ink-muted)]">
              Custom: the permissions below do not match a preset.
            </p>
          )}
        </fieldset>
      )}
      <fieldset disabled={disabled} className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-3 text-sm font-medium">
          {presets.length > 1 ? "Detailed permissions" : "Agent permissions"}
        </legend>
        <div className="grid gap-2">
          {MCP_PERMISSIONS.filter(
            (permission) => !availableScopes || availableScopes.includes(permission.scope)
          ).map((permission) => (
            <label
              key={permission.scope}
              className="flex min-w-0 items-start gap-3 rounded-[var(--radius-btn)] border border-[var(--color-border-soft)] px-4 py-3 text-sm"
            >
              <input
                type="checkbox"
                className="mt-1 size-4 shrink-0 accent-[var(--color-accent)]"
                checked={scopes.includes(permission.scope)}
                disabled={permission.scope === "mokara:read"}
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...scopes, permission.scope]
                    : scopes.filter((scope) => scope !== permission.scope);
                  onScopesChange(next);
                }}
              />
              <span className="min-w-0">
                <span className="block font-medium">{permission.title}</span>
                <span className="mt-1 block text-xs leading-5 text-[var(--color-ink-muted)]">
                  {permission.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {scopes.includes("mokara:github") && (
        <div className="mt-4 rounded-[var(--radius-btn)] border border-[var(--color-border-soft)] p-4 text-xs leading-5 text-[var(--color-ink-muted)]">
          <p className="m-0 font-medium text-[var(--color-ink)]">
            Follows your active repositories
          </p>
          <p className="mb-0 mt-2">
            This agent can use your active GitHub repositories, including those you activate later.
            Manage the list in{" "}
            <Link href="/settings#github" className="underline">
              Settings → GitHub
            </Link>
            . Your next agent request uses the updated list without reconnecting. The agent cannot
            access inactive repositories or repositories you no longer have permission to use.
          </p>
        </div>
      )}
    </div>
  );
}
