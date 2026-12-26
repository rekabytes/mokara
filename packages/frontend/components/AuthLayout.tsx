import type { ReactNode } from "react";
import Link from "next/link";
import { LegalLinksLine } from "@/components/LegalLinksLine";
import { Status, type SiteStatus } from "@/components/site/SiteMarks";
import { SiteIcon } from "@/components/site/SiteIcons";
import { SiteMark } from "@/components/site/SiteMark";
import { FREE_CAPACITY } from "@/lib/free-plan";
import type { PlanChoice } from "@/lib/plan-choice";

const TASKS: { title: string; status: SiteStatus; due: string }[] = [
  { title: "Audit design tokens", status: "going", due: "Today" },
  { title: "Review the welcome screen", status: "going", due: "Today" },
  { title: "Fix flaky E2E suite on CI", status: "todo", due: "Tomorrow" },
  { title: "Write onboarding emails", status: "done", due: "Done" },
];

const INCLUDED = [...FREE_CAPACITY, { label: "AI agents and website testing", value: "Included" }];

const MODES = {
  login: {
    ask: "New to Mokara?",
    alternate: "Create account",
    href: "/signup",
    legal: "Use of Mokara is governed by our",
  },
  signup: {
    ask: "Already have an account?",
    alternate: "Log in",
    href: "/login",
    legal: "By creating an account you agree to our",
  },
};

/** Shared frame for login, signup and the step after Google or GitHub. Styles: site/auth.css. */
export function AuthLayout({
  title,
  description,
  mode = "login",
  back,
  children,
  alternateHref,
  start,
}: {
  title: string;
  description?: string;
  mode?: keyof typeof MODES;
  /** Shown above the title on a second step. */
  back?: { label: string; onClick: () => void; disabled?: boolean };
  children: ReactNode;
  alternateHref?: string;
  /** Signing up to start this paid plan's free month. */
  start?: PlanChoice | null;
}) {
  const copy = MODES[mode];
  return (
    <div className="public-site auth">
      <div className="auth-bg">
        <SiteMark />
      </div>
      <header className="auth-head site-wrap">
        <Link href="/" className="site-brand" aria-label="Mokara home">
          <SiteMark />
          mokara
        </Link>
        <div className="auth-alternate">
          <span>{copy.ask}</span>
          <Link className="site-btn site-btn-white" href={alternateHref ?? copy.href}>
            {copy.alternate}
          </Link>
        </div>
      </header>
      <main className="auth-main site-wrap">
        {mode === "login" ? (
          <LoginAside />
        ) : start ? (
          <FreeMonthAside plan={start.plan} />
        ) : (
          <SignupAside />
        )}
        <section className="auth-card" aria-labelledby="auth-heading">
          {back && (
            <button
              type="button"
              className="auth-back"
              disabled={back.disabled}
              onClick={back.onClick}
            >
              <SiteIcon name="back" size={16} weight={2.2} />
              {back.label}
            </button>
          )}
          <h1 id="auth-heading">{title}</h1>
          {description && <p className="auth-lede">{description}</p>}
          <div className="auth-body">{children}</div>
          <LegalLinksLine lead={copy.legal} />
        </section>
      </main>
    </div>
  );
}

function LoginAside() {
  return (
    <aside className="auth-aside">
      <h2>
        Pick up where
        <br />
        you left off.
      </h2>
      <p>Your tasks, files and conversations are where you left them.</p>
      <div className="auth-tasks" aria-hidden="true">
        <b>
          Your tasks <span>{TASKS.length}</span>
        </b>
        <ul>
          {TASKS.map((task) => (
            <li key={task.title}>
              <Status value={task.status} />
              <span>{task.title}</span>
              <small>{task.due}</small>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

function FreeMonthAside({ plan }: { plan: PlanChoice["plan"] }) {
  return (
    <aside className="auth-aside">
      <h2>
        {plan === "pro" ? "Pro" : "Starter"},
        <br />1 month free.
      </h2>
      <p>Cancel in the first 30 days and you pay nothing. Your account stays, on the Free plan.</p>
    </aside>
  );
}

function SignupAside() {
  return (
    <aside className="auth-aside">
      <h2>
        Start free.
        <br />
        Bring your team.
      </h2>
      <p>No credit card and no trial clock. This is what the Free plan includes:</p>
      <dl className="auth-plan">
        {INCLUDED.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
