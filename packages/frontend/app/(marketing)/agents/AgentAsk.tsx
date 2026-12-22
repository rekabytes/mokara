"use client";

import { useState } from "react";
import { SiteIcon } from "@/components/site/SiteIcons";
import { useTimedSteps } from "@/hooks/useTimedSteps";
import { SITE_DEMO } from "@/lib/motion";

const EXAMPLES: { ask: string; used: [tool: string, result: string][]; answer: string }[] = [
  {
    ask: "What’s due this week, and who has it?",
    used: [
      ["list_tasks", "Found 4 due tasks"],
      ["list_members", "Matched them to people"],
    ],
    answer:
      "Four tasks are due. Jonas has the E2E suite and the welcome screen, both today. Mira has the token audit on Thursday and the onboarding emails on Friday.",
  },
  {
    ask: "Create a testing task and publish a GitHub issue for it.",
    used: [
      ["create_task", "Added the task with 3 steps"],
      ["publish_github_issue", "Published issue #42"],
    ],
    answer: "Done. The task is in Todo and linked to issue #42, so they stay in step.",
  },
  {
    ask: "Break the pricing page into smaller steps.",
    used: [
      ["get_task", "Read the task"],
      ["edit_steps", "Added 4 steps"],
    ],
    answer:
      "I split it into four: draft the plans, build the cards, write the questions, and check it on a phone.",
  },
  {
    ask: "Find the brand guide and tell me which blue we use.",
    used: [
      ["list_drive_items", "Found brand-guide.pdf"],
      ["read_drive_file", "Read page 6"],
    ],
    answer: "Your main blue is #4F46E5. The guide keeps the lighter one, #6366F1, for the logo.",
  },
  {
    ask: "Run the checkout test on our website.",
    used: [
      ["start_uat_run", "Started a run of UAT-2"],
      ["report_uat_step", "Saved 5 screenshots"],
      ["finish_uat_run", "5 of 5 steps passed"],
    ],
    answer: "Checkout works. All five steps passed, and the screenshots are in Mokara.",
  },
];

export function AgentAsk() {
  const [active, setActive] = useState(0);
  const example = EXAMPLES[active];
  const { step, play } = useTimedSteps(example.used.length + 1, SITE_DEMO.conversation);

  return (
    <div className="site-ask">
      <ul>
        {EXAMPLES.map((item, index) => (
          <li key={item.ask}>
            <button
              type="button"
              aria-pressed={index === active}
              onClick={() => {
                setActive(index);
                play();
              }}
            >
              {item.ask}
            </button>
          </li>
        ))}
      </ul>
      <div className="site-talk site-night">
        <p className="site-say">{example.ask}</p>
        <ul className="site-log">
          {example.used.map(([tool, result], index) => (
            <li key={tool} className={step > index ? undefined : "site-wait"}>
              <SiteIcon name="tick" size={14} weight={2.6} />
              <span>
                {result}
                <code>{tool}</code>
              </span>
            </li>
          ))}
        </ul>
        <p
          className={`site-reply${step > example.used.length ? "" : " site-wait"}`}
          aria-live="polite"
        >
          {example.answer}
        </p>
        <footer>Example conversation</footer>
      </div>
    </div>
  );
}
