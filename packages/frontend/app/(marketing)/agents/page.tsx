import { SETUP_AGENTS, setupAgent, type SetupAgentId } from "@mokara/shared/agents";
import { DAYS } from "@mokara/shared/limits";
import { getPublicMetadata } from "@/lib/seo.server";
import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Status } from "@/components/site/SiteMarks";
import {
  SiteClose,
  SiteFaq,
  SiteHero,
  SiteIntro,
  type SiteQuestion,
} from "@/components/site/SiteSections";
import { AUTH_COOKIE } from "@/lib/cookies";
import { getMcpConnectionUrl } from "@/lib/mcp-connection.server";
import { AgentAccess } from "./AgentAccess";
import { AgentAsk } from "./AgentAsk";
import { AgentHandover } from "./AgentHandover";
import { AgentPrompt } from "./AgentPrompt";
import { AgentTools } from "./AgentTools";
import "./agents.css";

/** The agents in the example. The rest are named below it. */
const SHOWN: SetupAgentId[] = ["claude-code", "codex", "opencode"];

export function generateMetadata(): Metadata {
  return getPublicMetadata("/agents");
}

const QUESTIONS: SiteQuestion[] = [
  {
    question: "How do I disconnect an agent?",
    answer:
      "Open Settings, then Agents, pick it and choose Remove access. Each agent has its own connection, so the others keep working.",
  },
  {
    question: "How long does a connection last?",
    answer: `Connections made with the setup prompt last ${DAYS.agentConnection} days. Run the setup again to renew them.`,
  },
  {
    question: "Will my agent use Mokara without being told?",
    answer:
      "Yes, for task work. Setup adds a short rule to each agent’s global rules, so questions about tasks, projects and KPIs go to Mokara. You can say no during setup, or remove it later.",
  },
  {
    question: "Does my agent see my password?",
    answer:
      "No. You sign in to Mokara in your own browser and approve the access there. The setup saves a token in the agent’s settings file on your computer, so treat that file like a password.",
  },
  {
    question: "Can it delete my work?",
    answer: "Only if you turn on deleting. It’s off at every access level.",
  },
  {
    question: "Do I need an agent to use Mokara?",
    answer:
      "No. Tasks, projects, files and support all work by hand, and you can connect an agent later.",
  },
];

export default async function AgentsPage() {
  const hasSession = (await cookies()).has(AUTH_COOKIE);
  const connectionUrl = await getMcpConnectionUrl();
  const guide = (
    <Link className="site-link" href="/docs/mcp">
      Read the setup guide
    </Link>
  );

  return (
    <main id="main" className="site site-page site-p-agents">
      <SiteHero
        title={
          <>
            Put your agent
            <br />
            on the team.
          </>
        }
        lede="Connect the coding agent you already use. It can read your work, move tasks along and test your website, within the limits you set."
        actions={
          <>
            <a className="site-btn site-btn-white" href="#start">
              Connect an agent
            </a>
            <a className="site-btn site-btn-line" href="#tools">
              See what it can do
            </a>
          </>
        }
        note="Included on every plan, even Free."
      >
        <div className="site-setup" id="start">
          <div className="site-paste site-night">
            {connectionUrl ? (
              <>
                <p>Paste this into your agent</p>
                <AgentPrompt
                  prompt={`Set up Mokara: read ${new URL("/setup.md", connectionUrl).href} and follow it.`}
                />
              </>
            ) : (
              <p>The setup prompt is temporarily unavailable. Try again in a few minutes.</p>
            )}
          </div>
          <ol>
            <li>
              <h3>It finds your agents</h3>
              <p>The setup looks for coding agents on your computer and asks you to confirm.</p>
              <div className="site-mini">
                {SHOWN.map((id) => (
                  <span key={id}>
                    <Status value="done" />
                    {setupAgent(id).name}
                  </span>
                ))}
              </div>
            </li>
            <li>
              <h3>You approve once</h3>
              <p>Open the link, check that the code matches, then choose access and workspaces.</p>
              <div className="site-mini site-code">
                <span>Code</span>
                <b>K7QM-2XPD</b>
              </div>
            </li>
            <li>
              <h3>It checks itself</h3>
              <p>
                Each agent gets its own connection, so you can switch one off without touching the
                rest.
              </p>
              <div className="site-mini">
                <span>
                  <Status value="done" />3 agents connected
                </span>
                <span className="site-q">They can see Atlas Studio</span>
              </div>
            </li>
          </ol>
        </div>
        <p className="site-with">
          Also works with{" "}
          {SETUP_AGENTS.filter(({ id }) => !SHOWN.includes(id))
            .map(({ name }) => name)
            .join(", ")}{" "}
          and other agents that support remote MCP. {guide}
        </p>
      </SiteHero>

      <section>
        <div className="site-wrap">
          <SiteIntro title="Ask the way you’d ask a teammate.">
            You don’t need to learn commands. Your agent picks the right Mokara tools for the
            request.
          </SiteIntro>
          <AgentAsk />
        </div>
      </section>

      <section className="site-lvl">
        <div className="site-wrap">
          <AgentAccess />
        </div>
      </section>

      <section className="site-give">
        <AgentHandover />
      </section>

      <section className="site-night" id="tools">
        <div className="site-wrap">
          <SiteIntro title="See what your agent can do.">
            It only gets the tools for the access you approve. Here’s the full list, so nothing is a
            surprise.
          </SiteIntro>
          <AgentTools />
        </div>
      </section>

      <SiteFaq title="Before you connect one." questions={QUESTIONS}>
        {guide}
      </SiteFaq>

      <SiteClose
        title={
          <>
            Give it one task.
            <br />
            See how it goes.
          </>
        }
        actions={
          <>
            <a className="site-btn site-btn-white" href="#start">
              Connect an agent
            </a>
            <Link className="site-btn site-btn-line" href={hasSession ? "/tasks" : "/signup"}>
              {hasSession ? "Open your workspace" : "Start your workspace"}
            </Link>
          </>
        }
        note="Start with read-only access if you’d like to look around first."
      />
    </main>
  );
}
