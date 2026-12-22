"use client";

import Image from "next/image";
import { useState } from "react";
import { SITE_TEST_RUN } from "@/components/site/site-test-run";
import { SiteIcon } from "@/components/site/SiteIcons";

export function HomeTesting() {
  const [active, setActive] = useState(0);
  const step = SITE_TEST_RUN[active];
  const [left, top, width, height] = step.box.map((value) => `${value}%`);

  return (
    <div className="site-run">
      <ol>
        {SITE_TEST_RUN.map((item, index) => (
          <li key={item.title}>
            <button type="button" aria-pressed={index === active} onClick={() => setActive(index)}>
              <span className="site-tick">
                <SiteIcon name="tick" size={12} weight={3} />
              </span>
              <span>
                <strong>{item.title}</strong>
                <em>{item.expected}</em>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <figure>
        <div className="site-shot">
          <div className="site-shot-bar">
            <span>{step.url}</span>
            <b>Passed</b>
          </div>
          <div className="site-shot-img">
            <Image
              src={step.image}
              alt={`Screenshot of the test step: ${step.title}`}
              sizes="(max-width: 900px) calc(100vw - 40px), 812px"
            />
            <span style={{ left, top, width, height }} />
          </div>
        </div>
        <figcaption className="site-real">
          A real run on reka-bytes.my, our own studio site.
        </figcaption>
      </figure>
    </div>
  );
}
