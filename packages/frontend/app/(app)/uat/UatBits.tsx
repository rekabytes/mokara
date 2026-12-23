"use client";
import { LineIcon } from "@/components/LineIcon";
import type { StepState } from "./uat-model";

/** The round mark before a test or a step. Steps without a result show their
 * number. */
export function StepMark({ state, number }: { state: StepState; number?: number }) {
  return (
    <i className="uat-mark" data-state={state} aria-hidden="true">
      {state === "passed" ? (
        <LineIcon name="tick" size={13} weight={3} />
      ) : state === "failed" ? (
        <LineIcon name="close" size={12} weight={3} />
      ) : state === "blocked" ? (
        <LineIcon name="bang" size={13} weight={3} />
      ) : state === "running" ? null : (
        number
      )}
    </i>
  );
}

/** A test's steps as a row of small bars. */
export function StepBars({ states }: { states: StepState[] }) {
  return (
    <span className="uat-bars" aria-hidden="true">
      {states.map((state, index) => (
        <i key={index} data-state={state} />
      ))}
    </span>
  );
}
