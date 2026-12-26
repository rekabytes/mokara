"use client";
import { TEXT } from "@mokara/shared/limits";
import { AppSelect } from "@/components/AppSelect";
import type { UatWebsiteDraft } from "@/lib/uat";
import { UAT_ENVIRONMENTS } from "@mokara/shared/options";
import { ENVIRONMENT_LABELS } from "./uat-model";

/** What is wrong with a website before it is sent, or null. */
export function websiteProblem({ name, base_url }: UatWebsiteDraft) {
  if (!name.trim()) return "Name the website.";
  const address = base_url.trim();
  return /^https?:\/\//i.test(address) && URL.canParse(address)
    ? null
    : "Enter the full address, such as https://staging.example.com.";
}

export const trimmed = (draft: UatWebsiteDraft): UatWebsiteDraft => ({
  ...draft,
  name: draft.name.trim(),
  base_url: draft.base_url.trim(),
});

export function UatWebsiteFields({
  value,
  onChange,
}: {
  value: UatWebsiteDraft;
  onChange: (value: UatWebsiteDraft) => void;
}) {
  return (
    <>
      <div className="app-dialog-pair">
        <label className="app-dialog-field">
          Website name
          <input
            maxLength={TEXT.testWebsiteName}
            autoComplete="off"
            placeholder="Customer portal"
            value={value.name}
            onChange={(event) => onChange({ ...value, name: event.target.value })}
          />
        </label>
        <label className="app-dialog-field">
          Environment
          <AppSelect
            value={value.environment}
            onChange={(event) => {
              const environment = UAT_ENVIRONMENTS.find((item) => item === event.target.value);
              if (environment) onChange({ ...value, environment });
            }}
          >
            {UAT_ENVIRONMENTS.map((item) => (
              <option key={item} value={item}>
                {ENVIRONMENT_LABELS[item]}
              </option>
            ))}
          </AppSelect>
        </label>
      </div>
      <label className="app-dialog-field">
        Address
        <input
          type="url"
          autoComplete="off"
          placeholder="https://staging.example.com"
          value={value.base_url}
          onChange={(event) => onChange({ ...value, base_url: event.target.value })}
        />
      </label>
    </>
  );
}
