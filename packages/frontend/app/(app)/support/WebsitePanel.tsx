"use client";
import { useState } from "react";
import Link from "next/link";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { supportEmbed } from "@/lib/support-model";
import type { SupportSite } from "@/lib/support-types";
import { usePanelEscape } from "@/hooks/use-panel-escape";
import { WebsiteMenu, type WebsiteActions } from "./WebsiteMenu";
import { WebsiteTile } from "./WebsiteTile";

export function WebsitePanel({
  site,
  onClose,
  ...actions
}: WebsiteActions & { site: SupportSite; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const { run, error } = useAsyncError();
  const focus = useDialogFocus({ mediaQuery: "(max-width: 800px)" });
  usePanelEscape(onClose);
  const code = supportEmbed(site.form_url);
  const copy = async () => {
    const ok = await run(
      async () => {
        await navigator.clipboard.writeText(code);
        return true;
      },
      { fallback: "Couldn’t copy the code. Select it above and copy it instead." }
    );
    if (ok) setCopied(true);
  };
  return (
    <aside
      ref={focus}
      data-focus-scope
      data-side-panel
      tabIndex={-1}
      aria-label="Website details"
      className="work-detail"
    >
      <div className="work-detail-top support-site-top">
        <WebsiteMenu site={site} {...actions} />
        <button
          type="button"
          aria-label="Close website"
          onClick={onClose}
          className="app-icon-button"
        >
          <LineIcon name="close" size={18} weight={2} />
        </button>
      </div>
      <div className="work-detail-body support-detail">
        <div className="support-site-title">
          <WebsiteTile site={site} />
          <h2>{site.name}</h2>
        </div>
        <div className="support-buttons">
          {actions.owner && (
            <button type="button" className="app-button" onClick={() => actions.onEdit(site)}>
              Edit website
            </button>
          )}
          {site.form_url && (
            <a
              className="app-button is-quiet"
              href={site.form_url}
              target="_blank"
              rel="noreferrer"
            >
              <LineIcon name="external" />
              Preview form
            </a>
          )}
        </div>
        {actions.owner && (
          <section>
            <button
              type="button"
              className="app-switch"
              role="switch"
              aria-checked={site.enabled}
              onClick={() => actions.onToggle(site)}
            >
              <span>
                <strong>Take new tickets</strong>
                <small>
                  {site.enabled
                    ? "The form is open to customers"
                    : site.paused_by_plan
                      ? "Paused by your plan. Tickets you already have stay open"
                      : "Paused. Tickets you already have stay open"}
                </small>
              </span>
              <i />
            </button>
          </section>
        )}
        <section>
          <h3>Put the form on your site</h3>
          {site.form_url ? (
            <>
              <p>Paste this into your Help page, where the form should appear.</p>
              <code className="support-code">{code}</code>
              <div className="support-buttons">
                <button type="button" className="app-button is-quiet" onClick={() => void copy()}>
                  <LineIcon name={copied ? "tick" : "copy"} weight={copied ? 2.4 : 1.8} />
                  {copied ? "Copied" : "Copy code"}
                </button>
              </div>
              <ErrorBanner className="mt-3" message={error?.message} />
            </>
          ) : (
            <p>This server has no public address set, so there is no code to copy yet.</p>
          )}
        </section>
        <section>
          <h3>Then send a test ticket</h3>
          <p>
            Open your Help page and fill in the form. The ticket shows up in this inbox and a
            confirmation goes to the email you enter.{" "}
            <Link href="/docs/support#test">If something doesn’t work</Link>
          </p>
        </section>
        <section>
          <h3>Works on</h3>
          <ul>
            {site.origins.map((origin) => (
              <li key={origin}>{origin}</li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  );
}
