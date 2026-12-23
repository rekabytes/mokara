import { dayName } from "./days";
import type { Bucket } from "./overview-model";

export function barName(bar: Bucket, today: number) {
  if (bar.from !== bar.to) return `${dayName(bar.from, today)} to ${dayName(bar.to, today)}`;
  return bar.to === today ? "Today" : dayName(bar.to, today);
}

export function ActivityTable({ bars, today }: { bars: Bucket[]; today: number }) {
  return (
    <div
      className="activity-table"
      tabIndex={0}
      role="region"
      aria-label="New and finished tasks, as a table"
    >
      <table>
        <thead>
          <tr>
            <th scope="col">{bars.some((bar) => bar.from !== bar.to) ? "Week" : "Day"}</th>
            <th scope="col">New</th>
            <th scope="col">Finished</th>
          </tr>
        </thead>
        <tbody>
          {bars.toReversed().map((bar) => (
            <tr key={bar.to}>
              <th scope="row">{barName(bar, today)}</th>
              <td>{bar.created}</td>
              <td>{bar.finished}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>A task that is reopened and finished again counts each time.</p>
    </div>
  );
}
