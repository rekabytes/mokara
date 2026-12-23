"use client";

import Image from "next/image";
import { useState } from "react";
import { Segments } from "@/components/site/SiteApp";
import { Status } from "@/components/site/SiteMarks";
import { SITE_TEST_RUN } from "@/components/site/site-test-run";

/** A finished run, laid out like the test view in UAT. */
export function HomeTesting() {
  const [active, setActive] = useState(0);
  const step = SITE_TEST_RUN[active];
  const [left, top, width, height] = step.box.map((value) => `${value}%`);

  return (
    <>
      <div className="demo-test">
        <div>
          <h3>Find your way around the site</h3>
          <p className="demo-meta">
            <em>reka-bytes.my</em>
            <span>Production</span>
          </p>
          <div className="demo-summary">
            <b>All {SITE_TEST_RUN.length} steps passed</b>
            <p>Run by Claude Code in its own browser.</p>
            <Segments states={SITE_TEST_RUN.map(() => "ok")} />
          </div>
          <ol className="demo-steps">
            {SITE_TEST_RUN.map((item, index) => (
              <li key={item.title}>
                <button
                  type="button"
                  aria-pressed={index === active}
                  onClick={() => setActive(index)}
                >
                  <Status value="done" />
                  <span>
                    <b>{item.title}</b>
                    <small>Passed</small>
                  </span>
                  <Image src={item.image} alt="" sizes="66px" />
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="demo-see">
          <p className="demo-see-step">
            Step {active + 1} of {SITE_TEST_RUN.length}
          </p>
          <h3>{step.title}</h3>
          <dl className="demo-compare">
            <div>
              <dt>Expected</dt>
              <dd>{step.expected}</dd>
            </div>
            <div>
              <dt>Result</dt>
              <dd>Passed, with a screenshot</dd>
            </div>
          </dl>
          <div className="site-shot">
            <div className="site-shot-bar">
              <span>{step.url}</span>
            </div>
            <div className="site-shot-img">
              <Image
                src={step.image}
                alt={`Screenshot of the test step: ${step.title}`}
                sizes="(max-width: 900px) calc(100vw - 76px), 754px"
              />
              <span style={{ left, top, width, height }} />
            </div>
          </div>
        </div>
      </div>
      <p className="site-real">A real run on reka-bytes.my, our own studio site.</p>
    </>
  );
}
