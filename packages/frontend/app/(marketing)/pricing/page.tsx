import { getPublicMetadata } from "@/lib/seo.server";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { Bars, Status, type SitePriority, type SiteStatus } from "@/components/site/SiteMarks";
import { SiteIcon } from "@/components/site/SiteIcons";
import { SiteMark } from "@/components/site/SiteMark";
import { SiteClose, SiteFaq, SiteHero, SiteIntro } from "@/components/site/SiteSections";
import { SITE_TEST_RUN } from "@/components/site/site-test-run";
import { AUTH_COOKIE } from "@/lib/cookies";
import { signupToStart } from "@/lib/plan-choice";
import { inWords } from "@mokara/shared/format";
import {
  FREE_PLAN,
  isPaidPlan,
  paidPlanNames,
  planInfo,
  PLANS,
  priceText,
  TRIAL_DAYS,
  TRIAL_TEXT,
} from "@mokara/shared/plans";
import { PlanFinder } from "./PlanFinder";
import {
  MYR_ESTIMATE,
  PLAN_CARDS,
  PRICING_QUESTIONS,
  estimatedMyr,
  type PlanCard,
} from "./pricing-data";
import "./pricing.css";

export function generateMetadata(): Metadata {
  return getPublicMetadata("/pricing");
}

const EXAMPLE_TASKS: [string, SitePriority, SiteStatus][] = [
  ["Fix flaky E2E suite on CI", "high", "todo"],
  ["Audit design tokens", "high", "going"],
  ["Q3 brand deck for review", "low", "going"],
  ["Review the welcome screen", "medium", "done"],
];

const PLANNED = PLANS.filter((plan) => !plan.open);
const FREE_PEOPLE = inWords(FREE_PLAN.limits.members);

export default async function PricingPage() {
  const hasSession = (await cookies()).has(AUTH_COOKIE);

  return (
    <main id="main" className="site site-pricing">
      <SiteHero
        title={
          <>
            Pay for capacity.
            <br />
            Never for features.
          </>
        }
        lede="Tasks, agents and website testing work the same on every plan, including the free one. Pay when you need more people, more workspaces or more storage."
      >
        <div className="site-plans">
          {PLAN_CARDS.map((card) => (
            <Card key={card.id} card={card} hasSession={hasSession} />
          ))}
        </div>
        <p className="site-fine">
          The free month is {TRIAL_DAYS} days, once per account, and needs a card. Cancel before it
          ends and you pay nothing. Charged in US dollars by card or Link. The ringgit amount is an
          estimate from {MYR_ESTIMATE.asOf}, and your bank’s rate may differ.
        </p>
      </SiteHero>

      <section id="compare">
        <div className="site-wrap">
          <SiteIntro title="How many of you are there?">
            Slide to your team’s size and we’ll point at the plan that fits.
          </SiteIntro>
          <PlanFinder />
          {PLANNED.map((plan) => (
            <p key={plan.id} className="site-fine">
              {plan.name} isn’t open for signup yet. Its price is here so you know what to expect.
            </p>
          ))}
        </div>
      </section>

      <section className="site-every">
        <div className="site-wrap">
          <SiteIntro title="All of this is on Free.">
            These work the same on every plan, so your team can use them from the first day.
          </SiteIntro>
          <div className="site-trio">
            <article>
              <div className="site-pic site-pic-task" aria-hidden="true">
                {EXAMPLE_TASKS.map(([title, priority, status]) => (
                  <div key={title} className={status === "done" ? "is-done" : undefined}>
                    <Bars priority={priority} />
                    <Status value={status} />
                    <span>{title}</span>
                  </div>
                ))}
              </div>
              <h3>Tasks and projects</h3>
              <p>
                Boards, steps, comments, files, due dates and reminders. Progress and KPIs come from
                the same tasks.
              </p>
            </article>
            <article>
              <div className="site-pic site-pic-agent" aria-hidden="true">
                <p className="site-me">What should we focus on this week?</p>
                <p className="site-it">
                  <SiteIcon name="tick" weight={2.2} />
                  Read 7 active tasks
                </p>
                <p>Two need attention: the flaky E2E suite and the design token audit.</p>
              </div>
              <h3>Your AI agent</h3>
              <p>Connect the agent you already use and choose what it’s allowed to do.</p>
            </article>
            <article>
              <div className="site-pic site-pic-uat">
                <div className="site-uat-bar">
                  <span>reka-bytes.my</span>
                  <b>Passed</b>
                </div>
                <div className="site-uat-img">
                  <Image
                    src={SITE_TEST_RUN[0].image}
                    alt="A real website test screenshot of reka-bytes.my"
                    sizes="(max-width: 680px) 150vw, 560px"
                  />
                </div>
              </div>
              <h3>Website testing</h3>
              <p>
                Your agent follows your steps on a live site and saves a screenshot of each one.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="site-self">
        <div className="site-wrap">
          <div className="site-self-in site-on-indigo">
            <SiteMark />
            <h2>Run it yourself, and the limits come off.</h2>
            <div>
              <p>
                The Docker images we run for you are published with every release. Bring your own
                Postgres, Redis and S3-compatible storage. There’s no license key, and nothing
                reports back to us.
              </p>
              <a
                className="site-btn site-btn-white"
                href="https://github.com/rekabytes/mokara"
                target="_blank"
                rel="noopener noreferrer"
              >
                View on GitHub
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <SiteFaq title="Before you pay for anything." questions={PRICING_QUESTIONS} />

      <SiteClose
        title={
          <>
            {FREE_PEOPLE.charAt(0).toUpperCase() + FREE_PEOPLE.slice(1)} is enough.
            <br />
            Until it isn’t.
          </>
        }
        actions={
          <Link
            className="site-btn site-btn-white"
            href={hasSession ? "/settings#plan" : "/signup"}
          >
            {hasSession ? "Open Plan & billing" : "Create free account"}
          </Link>
        }
        note={`Try ${paidPlanNames("or")} free for a month when your team grows.`}
      />
    </main>
  );
}

function Card({ card, hasSession }: { card: PlanCard; hasSession: boolean }) {
  const plan = planInfo(card.id);
  const paid = isPaidPlan(card.id) ? card.id : null;
  const action = hasSession
    ? paid
      ? { href: "/settings#plan", label: "Upgrade in Settings" }
      : { href: "/tasks", label: "Open app" }
    : paid
      ? { href: signupToStart({ plan: paid, interval: "monthly" }), label: `Start ${TRIAL_TEXT}` }
      : { href: "/signup", label: "Create free account" };

  return (
    <article
      className={`site-plan${paid ? " site-night" : ""}`}
      aria-labelledby={`plan-${card.id}`}
    >
      <h2 id={`plan-${card.id}`}>{plan.name}</h2>
      <p className="site-tag">{plan.tagline}</p>
      <p className="site-price">
        ${plan.monthlyUsd}
        {paid && <small>/ month for the whole team</small>}
      </p>
      <p className="site-rm">
        {paid
          ? `${TRIAL_TEXT}, then about ${estimatedMyr(plan.monthlyUsd)} a month`
          : "No card, no trial clock"}
      </p>
      <Link
        className={`site-btn ${paid ? "site-btn-white" : "site-btn-indigo"}`}
        href={action.href}
      >
        {action.label}
        {paid && !hasSession && <span className="sr-only"> of {plan.name}</span>}
      </Link>
      {paid && !hasSession && (
        <Link className="site-yearly" href={signupToStart({ plan: paid, interval: "yearly" })}>
          Or pay {priceText({ plan: paid, interval: "yearly" })} after the free month
        </Link>
      )}
      <dl>
        {card.capacity.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>{card.addsLabel}</h3>
      <ul>
        {card.adds.map((item) => (
          <li key={item}>
            <SiteIcon name="tick" weight={2.2} />
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}
