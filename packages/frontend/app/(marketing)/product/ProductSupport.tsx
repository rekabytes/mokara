"use client";

import { useState } from "react";
import { Avatar, Message } from "@/components/site/SiteApp";
import { Status } from "@/components/site/SiteMarks";

const TOPICS = ["Report a bug", "Request a feature", "Billing", "Something else"];
const REPLY = "Thanks for telling us. We’re looking into it now.";

type Ticket = { id: number; topic: string; subject: string; message: string };

/** The customer's form and the ticket the team gets. Nothing typed here is sent. */
export function ProductSupport() {
  const [topic, setTopic] = useState(TOPICS[0]);
  const [subject, setSubject] = useState("I can’t download my invoice");
  const [message, setMessage] = useState("The button does nothing when I press it on my phone.");
  const [ticket, setTicket] = useState<Ticket | null>(null);

  return (
    <div className="demo-support">
      <div className="demo-form">
        <header>
          <div>
            <i>A</i>Atlas Studio
          </div>
          <h3>How can we help?</h3>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!subject.trim() || !message.trim()) return;
            setTicket({
              id: (ticket?.id ?? 0) + 1,
              topic,
              subject: subject.trim(),
              message: message.trim(),
            });
          }}
        >
          <div className="demo-topics" role="group" aria-label="What is it about?">
            {TOPICS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={item === topic}
                onClick={() => setTopic(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <label>
            Subject
            <input
              maxLength={60}
              required
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />
          </label>
          <label>
            What happened?
            <textarea
              rows={3}
              maxLength={200}
              required
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          <button type="submit" className="site-btn">
            Send request
          </button>
        </form>
      </div>
      <div className="demo-panel" aria-live="polite">
        {ticket ? (
          <TicketPanel key={ticket.id} ticket={ticket} />
        ) : (
          <p className="demo-empty">
            <b>Your inbox</b>
            Send the request to see it arrive here.
          </p>
        )}
      </div>
    </div>
  );
}

function TicketPanel({ ticket }: { ticket: Ticket }) {
  const [linked, setLinked] = useState(false);
  const [replied, setReplied] = useState(false);

  return (
    <>
      <div className="demo-enter">
        <span className="demo-id">AT-4F82A1</span>
        <h3>{ticket.subject}</h3>
        <dl className="demo-props">
          <dt>From</dt>
          <dd>
            <Avatar name="Nurul Aina" look="gray" />
            Nurul Aina
          </dd>
          <dt>Status</dt>
          <dd>
            <Status value="todo" />
            {replied ? "Waiting for customer" : "Open"}
          </dd>
          <dt>About</dt>
          <dd>{ticket.topic}</dd>
          <dt>Task</dt>
          <dd>
            {linked ? (
              <>
                <Status value="todo" />
                <span>{ticket.subject}</span>
              </>
            ) : (
              <button type="button" onClick={() => setLinked(true)}>
                Create a task
              </button>
            )}
          </dd>
        </dl>
        <div className="demo-section">
          <h4>Conversation</h4>
          <Message name="Nurul Aina" time="Just now" look="gray">
            <p className="demo-bubble">{ticket.message}</p>
          </Message>
          {replied && (
            <Message name="Mira Tan" time="Just now">
              <p className="demo-bubble is-us">{REPLY}</p>
            </Message>
          )}
        </div>
      </div>
      {!replied && (
        <div className="demo-reply">
          <p>{REPLY}</p>
          <button type="button" className="demo-button" onClick={() => setReplied(true)}>
            Send reply
          </button>
        </div>
      )}
    </>
  );
}
