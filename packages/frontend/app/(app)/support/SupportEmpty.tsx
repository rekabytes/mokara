import { PLANS } from "@mokara/shared/plans";
import Link from "next/link";
import { LineIcon } from "@/components/LineIcon";

const FIRST_WITH_FORMS = PLANS.find(({ limits }) => limits.supportSites > 0) ?? PLANS[0];

/** A workspace with no website and no tickets. */
export function SupportEmpty({
  owner,
  free,
  ownerName,
  canAdd,
  full,
  onAdd,
}: {
  owner: boolean;
  free: boolean;
  ownerName?: string;
  canAdd: boolean;
  /** The owner's websites are all used in other workspaces. */
  full: boolean;
  onAdd: () => void;
}) {
  if (!owner)
    return (
      <div className="work-none">
        <h2>No ticket form yet</h2>
        <p>
          Ask {ownerName ? `${ownerName}, who owns this workspace,` : "the workspace owner"} to add
          a website. Tickets then show up here for everyone.
        </p>
      </div>
    );
  if (free)
    return (
      <div className="work-none">
        <h2>Ticket forms start on {FIRST_WITH_FORMS.name}</h2>
        <p>Put a form on your website and answer customers here.</p>
        <Link href="/pricing" className="app-button">
          See plans
        </Link>
      </div>
    );
  return (
    <div className="work-none support-start">
      <h2>Answer your customers from here</h2>
      <p>
        Put a ticket form on your website. What people send lands in this inbox, and your replies go
        to them by email.
      </p>
      <ol>
        <li>
          <strong>Add your website</strong>
          <span>Its name, address and color.</span>
        </li>
        <li>
          <strong>Paste the form into your Help page</strong>
          <span>One line of code, no API key.</span>
        </li>
        <li>
          <strong>Send yourself a test ticket</strong>
          <span>It shows up here a moment later.</span>
        </li>
      </ol>
      {full && <p>Your plan’s websites are all in use in your other workspaces.</p>}
      <button type="button" className="app-button" disabled={!canAdd} onClick={onAdd}>
        <LineIcon name="plus" weight={2.4} />
        Add website
      </button>
      <Link href="/docs/support#setup" className="app-button is-quiet">
        Read the setup guide
      </Link>
    </div>
  );
}
