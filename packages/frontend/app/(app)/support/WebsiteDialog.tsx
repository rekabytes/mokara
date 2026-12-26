"use client";
import { TEXT } from "@mokara/shared/limits";
import { useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { TicketCard, TicketStart } from "@/components/support/TicketCard";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { api } from "@/lib/api";
import { backdropVariants, reducedSheetVariants, sheetVariants } from "@/lib/motion";
import { supportButtonStyle, supportContrastRatio } from "@/lib/support-model";
import type { SupportSite } from "@/lib/support-types";
import {
  ACCENTS,
  DEFAULT_ACCENT,
  hexColor,
  TEXT_COLORS,
  websiteAddresses,
  websiteDraft,
  websitePayload,
  type WebsiteDraft,
} from "./website-model";

export function WebsiteDialog({
  teamId,
  site,
  onSaved,
  onClose,
}: {
  teamId: string;
  site: SupportSite | null;
  onSaved: (id: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => websiteDraft(site));
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(false);
  const pending = useRef(false);
  const { run, error, clearError } = useAsyncError();
  const focus = useDialogFocus(),
    reduced = useReducedMotion(),
    id = useId();
  const set = (change: Partial<WebsiteDraft>) => setDraft((old) => ({ ...old, ...change }));

  const typed = hexColor(draft.accent);
  // The preview keeps the last color that made sense while a code is typed.
  const [accent, setAccent] = useState(typed ?? DEFAULT_ACCENT);
  const paint = (value: string) => {
    set({ accent: value.toUpperCase() });
    const next = hexColor(value);
    if (next) setAccent(next);
  };
  const hard =
    draft.textColor !== null &&
    supportContrastRatio(
      supportButtonStyle(accent, draft.textColor).backgroundColor,
      draft.textColor
    ) < 4.5;
  const { wrong } = websiteAddresses(draft.addresses);
  const payload = websitePayload(draft);
  const brand = { name: draft.name, accent, button_text_color: draft.textColor };
  async function save() {
    if (pending.current || !payload) return;
    pending.current = true;
    setBusy(true);
    clearError();
    const result = await run(() => api.saveSupportSite(teamId, payload, site?.id), {
      loginFrom: "/support",
    });
    pending.current = false;
    setBusy(false);
    if (result) onSaved("site" in result ? result.site.id : (site?.id ?? ""));
  }
  return (
    <motion.div
      ref={focus}
      data-focus-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      tabIndex={-1}
      className="app-dialog support-editor"
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="app-dialog-scrim" />
      <motion.form
        className="app-dialog-card"
        variants={reduced ? reducedSheetVariants : sheetVariants}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <header>
          <h2 id={`${id}-title`}>{site ? "Edit website" : "Add website"}</h2>
          <button
            type="button"
            className="app-icon-button"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
          >
            <LineIcon name="close" size={18} weight={2} />
          </button>
        </header>
        <div className="support-editor-panes">
          <fieldset disabled={busy}>
            <label>
              Website name
              <input
                data-autofocus
                name="name"
                maxLength={TEXT.siteName}
                placeholder="Your business"
                autoComplete="off"
                value={draft.name}
                onChange={(event) => set({ name: event.target.value })}
              />
              <small>Customers see it on the form and as the sender of your emails.</small>
            </label>
            <label>
              Website address
              <textarea
                name="origins"
                rows={2}
                placeholder="https://example.com"
                spellCheck={false}
                aria-invalid={(left && wrong !== null) || undefined}
                value={draft.addresses}
                onChange={(event) => {
                  setLeft(false);
                  set({ addresses: event.target.value });
                }}
                // Shows the address that will be saved: no path, no slash.
                onBlur={() => {
                  setLeft(true);
                  const next = websiteAddresses(draft.addresses);
                  if (next.wrong === null) set({ addresses: next.origins.join("\n") });
                }}
              />
              {left && wrong !== null ? (
                <small data-error>
                  {wrong} isn’t a website address. Use one like https://example.com.
                </small>
              ) : (
                <small>
                  The form only opens on these addresses. One per line, and add the www version if
                  you use it.
                </small>
              )}
            </label>
            <label>
              Introduction
              <textarea
                name="greeting"
                rows={2}
                maxLength={TEXT.siteGreeting}
                value={draft.greeting}
                onChange={(event) => set({ greeting: event.target.value })}
              />
            </label>
            <p id={`${id}-color`}>Color</p>
            <div className="support-colors" role="group" aria-labelledby={`${id}-color`}>
              {ACCENTS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  aria-label={color.name}
                  aria-pressed={typed === color.value}
                  style={{ background: color.value }}
                  onClick={() => paint(color.value)}
                >
                  {typed === color.value && <LineIcon name="tick" weight={2.6} />}
                </button>
              ))}
              <input
                name="accent"
                aria-label="Color code"
                maxLength={7}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={typed === null || undefined}
                value={draft.accent}
                onChange={(event) => paint(event.target.value)}
              />
            </div>
            {typed === null && (
              <small data-error>Use a code with six characters, like #6366F1.</small>
            )}
            <p id={`${id}-text`}>Text on your color</p>
            <div className="support-colors" role="group" aria-labelledby={`${id}-text`}>
              {TEXT_COLORS.map((color) => (
                <button
                  key={color.name}
                  type="button"
                  className="is-word"
                  aria-pressed={draft.textColor === color.value}
                  onClick={() => set({ textColor: color.value })}
                >
                  {color.name}
                </button>
              ))}
              {draft.textColor !== null &&
                !TEXT_COLORS.some((color) => color.value === draft.textColor) && (
                  <button type="button" className="is-word" aria-pressed>
                    {draft.textColor.toUpperCase()}
                  </button>
                )}
            </div>
            {hard && (
              <small data-error>This text is hard to read on your color. Automatic fixes it.</small>
            )}
            <button
              type="button"
              className="app-switch"
              role="switch"
              aria-checked={draft.enabled}
              onClick={() => set({ enabled: !draft.enabled })}
            >
              <span>
                <strong>Take new tickets</strong>
                <small>Turn off to pause the form</small>
              </span>
              <i />
            </button>
            <ErrorBanner className="mt-4" message={error?.message} />
          </fieldset>
          <div className="support-preview">
            <p>What customers see</p>
            <div inert>
              <TicketCard brand={brand}>
                <TicketStart brand={brand} greeting={draft.greeting} available={draft.enabled} />
              </TicketCard>
            </div>
          </div>
        </div>
        <footer>
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy || !payload}>
            {busy ? "Saving…" : site ? "Save website" : "Add website"}
          </button>
        </footer>
      </motion.form>
    </motion.div>
  );
}
