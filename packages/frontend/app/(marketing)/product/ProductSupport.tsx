"use client";

import { useState } from "react";
import { Bars, Status } from "@/components/site/SiteBoard";

const WAITING = ["Change the name on my account", "Do you ship to Sabah?"];

/** A website form, the support inbox and the linked task. Nothing typed here is sent. */
export function ProductSupport() {
  const [subject, setSubject] = useState("I can’t download my invoice");
  const [message, setMessage] = useState("The button does nothing when I click it on my phone.");
  const [ticket, setTicket] = useState<{ id: number; subject: string; message: string } | null>(
    null
  );
  const [linked, setLinked] = useState(false);

  return (
    <div className="site-desk2">
      <form
        className="site-tform"
        onSubmit={(event) => {
          event.preventDefault();
          if (!subject.trim() || !message.trim()) return;
          setTicket({
            id: (ticket?.id ?? 0) + 1,
            subject: subject.trim(),
            message: message.trim(),
          });
          setLinked(false);
        }}
      >
        <div className="site-url">yourwebsite.com/help</div>
        <h3>How can we help?</h3>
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
          Message
          <textarea
            rows={3}
            maxLength={200}
            required
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        </label>
        <button type="submit" className="site-btn site-btn-indigo">
          Send request
        </button>
      </form>
      <div className="site-inbox">
        <div className="site-inbox-h">
          <h3>Support inbox</h3>
          <span>{WAITING.length + (ticket ? 1 : 0)} open</span>
        </div>
        <ul>
          {ticket && (
            <li key={ticket.id} className="site-on">
              <b>{ticket.subject}</b>
              <span>Open</span>
            </li>
          )}
          {WAITING.map((title) => (
            <li key={title}>
              <b>{title}</b>
              <span>Open</span>
            </li>
          ))}
        </ul>
        <div className="site-tk" aria-live="polite">
          {ticket ? (
            <>
              <h4>{ticket.subject}</h4>
              <p>{ticket.message}</p>
              {linked ? (
                <div className="site-row site-made">
                  <Bars priority="medium" />
                  <Status value="todo" />
                  <span className="site-t">{ticket.subject}</span>
                  <span className="site-gh">New task</span>
                </div>
              ) : (
                <button
                  type="button"
                  className="site-btn site-btn-indigo"
                  onClick={() => setLinked(true)}
                >
                  Create linked task
                </button>
              )}
            </>
          ) : (
            <p>Send the request to see it arrive here.</p>
          )}
        </div>
      </div>
    </div>
  );
}
