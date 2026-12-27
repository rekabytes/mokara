import { FREE_NOTE } from "@/lib/plan-facts";
import { inWords } from "@mokara/shared/format";
import { FREE_PLAN } from "@mokara/shared/plans";
import { getPublicMetadata, getWebsiteStructuredData } from "@/lib/seo.server";
import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import {
  SiteClose,
  SiteFaq,
  SiteHero,
  SiteIntro,
  type SiteQuestion,
} from "@/components/site/SiteSections";
import { isChristmas } from "@/lib/christmas";
import { AUTH_COOKIE } from "@/lib/cookies";
import { HomeAccess } from "./HomeAccess";
import { HomeDirectoryBadge } from "./HomeDirectoryBadge";
import { HomeStage } from "./HomeStage";
import { HomeTask } from "./HomeTask";
import { HomeTesting } from "./HomeTesting";
import { HomeTimeline } from "./HomeTimeline";
import "./home.css";

export function generateMetadata(): Metadata {
  return getPublicMetadata("/");
}

const QUESTIONS: SiteQuestion[] = [
  {
    question: "Can I start on my own?",
    answer:
      "Yes. Start in a personal workspace, organize your tasks and bring your teammates into a shared workspace when you’re ready.",
  },
  {
    question: "Do I need an AI agent to use Mokara?",
    answer:
      "No. Tasks, projects, comments and progress work directly in Mokara. Connect an agent whenever it fits your workflow.",
  },
  {
    question: "What can my agent do?",
    answer:
      "With the permissions you approve, your agent can read and update work, create tasks, manage steps and comments, publish or link GitHub issues in selected repositories, and test your website. You can revoke the connection in Settings.",
  },
  {
    question: "Is it free to get started?",
    answer: `Yes. The ${FREE_PLAN.name} plan includes the core task features and supports up to ${inWords(FREE_PLAN.limits.members)} people per team. No credit card is needed. See Pricing for the full plan limits.`,
  },
];

export default async function LandingPage() {
  const structuredData = getWebsiteStructuredData();
  const hasSession = (await cookies()).has(AUTH_COOKIE);
  const festive = isChristmas();
  const start = (
    <Link className="site-btn site-btn-white" href={hasSession ? "/tasks" : "/signup"}>
      {hasSession ? "Open your workspace" : "Start your workspace"}
    </Link>
  );

  return (
    <div className="public-site">
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replaceAll("<", "\\u003c"),
          }}
        />
      )}
      <a className="site-skip" href="#main">
        Skip to content
      </a>
      <SiteHeader hasSession={hasSession} />
      <main id="main" className="site site-home">
        <SiteHero
          title={
            <>
              Good work.
              <br />
              Less busywork.
            </>
          }
          lede="One shared place for your team’s tasks, conversations and AI agent. Ask for something once, and the work moves."
          actions={
            <>
              {start}
              <Link className="site-btn site-btn-line" href="/agents">
                Connect an agent
              </Link>
            </>
          }
          note={hasSession ? "Pick up where you left off." : FREE_NOTE}
          festive={festive}
        >
          <HomeStage festive={festive} />
        </SiteHero>

        <section className="site-task" id="product">
          <div className="site-wrap">
            <SiteIntro title="The task is just the beginning.">
              The brief, the feedback, the file that makes everything click. They stay with the
              work, so nobody has to go looking.
            </SiteIntro>
            <HomeTask />
          </div>
        </section>

        <section className="site-access" id="agents">
          <HomeAccess />
        </section>

        <section className="site-night" id="testing">
          <div className="site-wrap">
            <SiteIntro title="Your agent can test your website too.">
              Write the steps the way you’d explain them to a teammate. Your agent runs them in its
              own browser and brings back a screenshot of each one.
            </SiteIntro>
            <HomeTesting />
          </div>
        </section>

        <section id="progress">
          <div className="site-wrap">
            <SiteIntro title="See what’s moving, and what isn’t.">
              Every task sits on one timeline, from the day it’s planned to start to the day it’s
              due. Late work stands out in red.
            </SiteIntro>
            <HomeTimeline />
          </div>
        </section>

        <SiteFaq title="Before you get going." questions={QUESTIONS}>
          <Link className="site-link" href="/pricing">
            Compare plans
          </Link>
          <HomeDirectoryBadge />
        </SiteFaq>

        <SiteClose
          festive={festive}
          title={
            <>
              A fresh page.
              <br />A shared next step.
            </>
          }
          actions={start}
          note={
            hasSession
              ? "Your work is waiting for you."
              : "Start free. Bring your team when you’re ready."
          }
        />
      </main>
      <SiteFooter />
    </div>
  );
}
