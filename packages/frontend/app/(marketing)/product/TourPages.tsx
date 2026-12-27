import { TASK_STATUS_LABELS } from "@mokara/shared/options";
import { AppButton, Avatar, Group, Meter, Segments, SiteAppList } from "@/components/site/SiteApp";
import { SiteIcon } from "@/components/site/SiteIcons";
import { Bars, Status, type SiteStatus } from "@/components/site/SiteMarks";
import { columns } from "./columns";
import { FolderIcon } from "./FolderIcon";
import {
  EXAMPLE_ACTIVITY,
  EXAMPLE_FILES,
  EXAMPLE_PEOPLE,
  EXAMPLE_TESTS,
  EXAMPLE_TICKETS,
} from "./product-data";

/** The first tab is the open one; the others only show what the page has. */
function Tabs({ names, search, note }: { names: string[]; search?: boolean; note?: string }) {
  return (
    <div className="demo-tabs">
      {names.map((name, index) => (
        <span key={name} className={index === 0 ? "is-on" : undefined}>
          {name}
        </span>
      ))}
      {search && (
        <span className="demo-find">
          <SiteIcon name="search" size={15} weight={2} />
          Search
        </span>
      )}
      {note && (
        <em>
          <b>{note}</b>
        </em>
      )}
    </div>
  );
}

function Usage({ used, of, percent }: { used: string; of: string; percent: number }) {
  return (
    <span>
      <span>
        <b>{used}</b> {of}
      </span>
      <Meter percent={percent} />
    </span>
  );
}

export function TourDrive() {
  return (
    <SiteAppList
      title="mDrive"
      action={<AppButton icon="upload">Upload files</AppButton>}
      tabs={<Tabs names={["Files", "Trash"]} search />}
      foot={
        <>
          <span>2 folders, 5 files</span>
          <Usage used="3.4 GB" of="of 10 GB used" percent={34} />
        </>
      }
    >
      <div className="demo-gap" />
      {EXAMPLE_FILES.map((file) => (
        <div key={file.name} className="demo-row is-two is-file" style={columns("150px 74px 60px")}>
          {file.kind ? (
            <i className={`demo-type${file.kind === "IMG" ? " is-img" : ""}`}>{file.kind}</i>
          ) : (
            <FolderIcon />
          )}
          <b>{file.name}</b>
          <span className="demo-wide demo-who">
            <Avatar name={file.by} />
            {file.by}
          </span>
          <span className="is-end">{file.size}</span>
          <span className="is-end demo-wide">{file.date}</span>
        </div>
      ))}
    </SiteAppList>
  );
}

export function TourSupport() {
  return (
    <SiteAppList
      title="Support"
      count="5 open"
      action={<AppButton quiet>Add website</AppButton>}
      tabs={<Tabs names={["Inbox", "Resolved", "Websites"]} search />}
      foot={
        <>
          <span>1 website</span>
          <Usage used="128" of="of 500 tickets this month" percent={26} />
        </>
      }
    >
      {EXAMPLE_TICKETS.map((group) => (
        <Group key={group.title} title={group.title} note={group.tickets.length}>
          {group.tickets.map((ticket) => (
            <div
              key={ticket.title}
              className="demo-row is-two is-person"
              style={columns("24px 13px 70px")}
            >
              <Avatar name={ticket.customer} look="gray" />
              <b>
                {ticket.title}
                <small>{ticket.customer}</small>
              </b>
              <span className="demo-wide">
                {ticket.assignee ? (
                  <Avatar name={ticket.assignee} />
                ) : (
                  <i className="demo-avatar is-empty">+</i>
                )}
              </span>
              <span className="demo-wide">
                <Bars priority={ticket.priority} />
              </span>
              <span className="is-end">{ticket.age}</span>
            </div>
          ))}
        </Group>
      ))}
    </SiteAppList>
  );
}

function Line({ status, title, value }: { status: SiteStatus; title: string; value: string }) {
  return (
    <div className="demo-row" style={columns("auto")}>
      <Status value={status} />
      <b>{title}</b>
      <span className={`is-end${value.endsWith("late") ? " is-late" : ""}`}>{value}</span>
    </div>
  );
}

export function TourAnalytics() {
  return (
    <SiteAppList
      title="Analytics"
      tabs={<Tabs names={["Overview", "Timeline", "KPIs"]} note="Last 30 days" />}
    >
      <div className="demo-stats">
        <div>
          <strong>24</strong>
          <span>tasks finished</span>
          <p>4 more than the 30 days before</p>
        </div>
        <div>
          <small>New tasks</small>
          <b>26</b>
        </div>
        <div>
          <small>Met their deadline</small>
          <b>18 of 21</b>
        </div>
        <div>
          <small>Usual time to finish</small>
          <b>3 days</b>
        </div>
      </div>
      <div className="demo-legend">
        <span>
          <i />
          New
        </span>
        <span>
          <i />
          Finished
        </span>
      </div>
      <div
        className="demo-chart"
        role="img"
        aria-label="Example chart of new and finished tasks over 30 days: 26 new, 24 finished"
      >
        {EXAMPLE_ACTIVITY.map((day, index) => (
          <div key={index}>
            {day.map((count, series) => (
              <i key={series} style={{ height: `${count * 31}%` }} />
            ))}
          </div>
        ))}
      </div>
      <div className="demo-split">
        <div>
          <h4>Needs attention</h4>
          <Line status="todo" title="Fix flaky E2E suite on CI" value="1 day late" />
          <Line status="going" title="Audit design tokens" value="Due today" />
          <Line status="going" title="Review the welcome screen" value="Due tomorrow" />
        </div>
        <div>
          <h4>All tasks today</h4>
          <Line status="done" title={TASK_STATUS_LABELS.done} value="29" />
          <Line status="going" title={TASK_STATUS_LABELS.in_progress} value="7" />
          <Line status="todo" title={TASK_STATUS_LABELS.todo} value="12" />
        </div>
      </div>
    </SiteAppList>
  );
}

export function TourTests() {
  return (
    <SiteAppList
      title="UAT"
      action={<AppButton>New test</AppButton>}
      tabs={<Tabs names={["All", "Failing", "Passing", "Not run"]} search />}
      foot={
        <>
          <span>5 tests on 2 websites</span>
          <span>
            <span>
              <b>Claude Code</b> is ready
            </span>
          </span>
        </>
      }
    >
      {EXAMPLE_TESTS.map((group) => (
        <Group key={group.title} title={group.title} note={group.site}>
          {group.tests.map((test) => (
            <div key={test.title} className="demo-row is-two" style={columns("160px 120px 74px")}>
              <Status value={test.status} />
              <b>
                {test.title}
                <small>{test.steps.length} steps</small>
              </b>
              <span className="demo-wide">
                <Segments states={test.steps} />
              </span>
              <span className={test.status === "failed" ? "is-late" : undefined}>
                {test.result}
              </span>
              <span className="is-end demo-wide">{test.age}</span>
            </div>
          ))}
        </Group>
      ))}
    </SiteAppList>
  );
}

export function TourTeam() {
  return (
    <SiteAppList
      title="Atlas Studio"
      tile="A"
      action={<AppButton>Invite</AppButton>}
      tabs={<Tabs names={["People", "Projects"]} />}
      foot={
        <>
          <span>5 people</span>
          <Usage used="5" of="of 10 places used" percent={50} />
        </>
      }
    >
      <div className="demo-gap" />
      {EXAMPLE_PEOPLE.map((person) => (
        <div
          key={person.handle}
          className="demo-row is-two is-person"
          style={columns("190px 70px")}
        >
          <Avatar name={person.name} />
          <b>
            {person.name}
            {person.you && " (you)"}
            <small>{person.handle}</small>
          </b>
          <span className="demo-wide">
            {person.open}
            {person.late && (
              <>
                , <span className="is-late">{person.late}</span>
              </>
            )}
          </span>
          <span className="is-end">{person.role}</span>
        </div>
      ))}
    </SiteAppList>
  );
}
