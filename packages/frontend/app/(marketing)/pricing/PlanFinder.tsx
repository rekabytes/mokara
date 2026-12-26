"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { SiteIcon } from "@/components/site/SiteIcons";
import { FREE_PLAN, PLANS } from "@mokara/shared/plans";
import { COMPARISON, estimatedMyr } from "./pricing-data";

/** Past the biggest plan, so the slider can say so. */
const MAX = Math.max(...PLANS.map((plan) => plan.limits.members)) + 10;
const ROWS: typeof COMPARISON = [
  {
    rows: [
      ["Price per month", PLANS.map((plan) => `$${plan.monthlyUsd}`)],
      ["Estimate in ringgit", PLANS.map((plan) => estimatedMyr(plan.monthlyUsd))],
      ...COMPARISON[0].rows,
    ],
  },
  ...COMPARISON.slice(1),
];

function advice(index: number): [string, string] {
  const plan = PLANS[index];
  if (!plan)
    return [
      "That’s more than our hosted plans hold.",
      "You can run Mokara yourself with no limits.",
    ];
  if (!plan.open)
    return [
      `${plan.name} will fit, but it isn’t open yet.`,
      "You can run Mokara yourself today with no limits.",
    ];
  if (plan.monthlyUsd === 0) return ["Free fits.", "You can stay on it as long as you like."];
  return [
    `${plan.name} fits.`,
    `It’s $${plan.monthlyUsd} a month in total, for up to ${plan.limits.members} people.`,
  ];
}

/** Team-size slider that marks the matching column in the comparison table. */
export function PlanFinder() {
  const [people, setPeople] = useState<number>(FREE_PLAN.limits.members);
  const table = useRef<HTMLDivElement>(null);
  const match = PLANS.findIndex((plan) => people <= plan.limits.members);
  const [headline, detail] = advice(match);
  const fit = (index: number) => (index === match ? "site-fit" : undefined);

  useEffect(() => {
    // On narrow screens the table scrolls sideways: bring the matching plan into view.
    const box = table.current;
    const heading = box?.querySelector<HTMLElement>("thead .site-fit");
    if (box && heading && box.scrollWidth > box.clientWidth)
      box.scrollLeft = heading.offsetLeft - 150;
  }, [match]);

  return (
    <div className="site-box">
      <div className="site-pick">
        <label htmlFor="team-size">
          <span className="sr-only">Team size: </span>
          <output htmlFor="team-size">
            {people === 1 ? "Just me" : people === MAX ? `${MAX} or more` : `${people} people`}
          </output>
        </label>
        <input
          id="team-size"
          type="range"
          min={1}
          max={MAX}
          value={people}
          style={{ "--v": `${((people - 1) / (MAX - 1)) * 100}%` } as CSSProperties}
          onChange={(event) => setPeople(Number(event.target.value))}
        />
        <p aria-live="polite">
          <b>{headline}</b> {detail}
        </p>
      </div>
      <div className="site-cmp" ref={table} tabIndex={0} role="group" aria-label="Plan comparison">
        <table>
          <thead>
            <tr>
              <td />
              {PLANS.map((plan, index) => (
                <th key={plan.id} scope="col" className={fit(index)}>
                  {plan.name}
                  <small>{plan.open ? "Open now" : "Planned"}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((group, groupIndex) => (
              <Fragment key={group.title ?? groupIndex}>
                {group.title && (
                  <tr className="site-grp">
                    <th scope="row">{group.title}</th>
                    {PLANS.map((plan, index) => (
                      <td key={plan.id} className={fit(index)} />
                    ))}
                  </tr>
                )}
                {group.rows.map(([label, cells]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {cells.map((value, index) => (
                      <td key={PLANS[index].id} className={fit(index)}>
                        {value === true ? (
                          <span className="site-yes">
                            <SiteIcon name="tick" weight={2.2} />
                            <span className="sr-only">Included</span>
                          </span>
                        ) : value === false ? (
                          <span className="site-no">Not included</span>
                        ) : (
                          value
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
