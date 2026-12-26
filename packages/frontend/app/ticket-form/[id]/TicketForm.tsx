"use client";
import { bytesText } from "@mokara/shared/format";
import { TEXT } from "@mokara/shared/limits";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { SupportVerification } from "@/components/support/SupportVerification";
import { TicketBand, TicketCard, TicketStart, TicketSteps } from "@/components/support/TicketCard";
import type { TicketTopic } from "@/components/support/ticket-topics";
import { useAsyncError } from "@/hooks/useAsyncError";
import { api } from "@/lib/api";
import { manualError } from "@/lib/errors";
import type { SupportConfig } from "@/lib/support-types";
import { AttachmentPicker, type PendingFile } from "./AttachmentPicker";
import { TicketField } from "./TicketField";
import { UPLOAD_TYPES } from "@mokara/shared/options";
import { TicketSent, type CreatedTicket } from "./TicketSent";

const EMPTY = { subject: "", details: "", area: "", name: "", email: "" };
type Values = typeof EMPTY;
type Errors = Partial<Record<keyof Values, string>>;
type Step = "topic" | "details" | "contact";
const FILE_TYPES: readonly string[] = UPLOAD_TYPES;

export function TicketForm({ config }: { config: SupportConfig }) {
  const { run, error, setError, clearError } = useAsyncError();
  const [step, setStep] = useState<Step>("topic");
  const [topic, setTopic] = useState<TicketTopic | null>(null);
  const [values, setValues] = useState(EMPTY),
    [errors, setErrors] = useState<Errors>({});
  const [files, setFiles] = useState<PendingFile[]>([]),
    [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string>(),
    [verification, setVerification] = useState(0);
  const [created, setCreated] = useState<CreatedTicket | null>(null);
  // One id per version of the ticket: a retry after a lost answer finds the
  // ticket it already made, and any edit starts a new one.
  const requestId = useRef<string | null>(null),
    pending = useRef(false),
    moved = useRef(false);

  // Focus follows the customer to the new step. The first page load keeps it
  // where it was, so an embedded form never takes over the website.
  const arrive = useCallback((node: HTMLElement | null) => {
    if (!node || !moved.current) return;
    node.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);
  const go = (next: Step) => {
    moved.current = true;
    clearError();
    setErrors({});
    setToken(undefined);
    setStep(next);
  };
  const edit = (key: keyof Values, value: string) => {
    requestId.current = null;
    setValues((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
  };
  function check(form: HTMLFormElement, rules: Errors) {
    const found: Errors = {};
    for (const [key, message] of Object.entries(rules) as [keyof Values, string][]) {
      const value = values[key].trim();
      if (key === "email" ? !/^\S+@\S+\.\S+$/.test(value) : !value) found[key] = message;
    }
    setErrors(found);
    const first = Object.keys(found)[0];
    if (!first) return true;
    form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    return false;
  }
  const addFiles = (selected: File[]) => {
    clearError();
    if (
      files.length + selected.length > config.max_files ||
      selected.some((file) => file.size > config.max_file_bytes || !FILE_TYPES.includes(file.type))
    ) {
      setError(
        manualError(
          `Choose up to ${config.max_files} images or PDFs, no larger than ${bytesText(config.max_file_bytes)} each.`
        )
      );
      return;
    }
    setFiles((old) => [
      ...old,
      ...selected.map((file) => ({ file, id: crypto.randomUUID(), done: false })),
    ]);
  };
  async function once(work: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    clearError();
    try {
      await work();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function uploadRemaining(ticket: CreatedTicket) {
    const capability = new URL(ticket.url).hash.slice(1);
    for (const item of files.filter((f) => !f.done)) {
      const uploaded = await run(() =>
        api.uploadSupportFile(ticket.id, capability, item.id, item.file)
      );
      if (!uploaded) return;
      setFiles((old) => old.map((f) => (f.id === item.id ? { ...f, done: true } : f)));
    }
  }
  const submit = (form: HTMLFormElement, about: TicketTopic) =>
    once(async () => {
      requestId.current ??= crypto.randomUUID();
      const id = requestId.current;
      const result = await run(() =>
        api.submitSupportTicket(config.site.id, {
          request_id: id,
          subject: values.subject.trim(),
          details: values.details.trim(),
          request_type: about.type,
          area: values.area.trim(),
          customer_name: values.name.trim(),
          customer_email: values.email.trim(),
          website: String(new FormData(form).get("website") ?? ""),
          turnstile_token: token,
        })
      );
      if (!result) {
        // A verification answer works once.
        setToken(undefined);
        setVerification((n) => n + 1);
        return;
      }
      const ticket = {
        id: result.ticket.id,
        reference: result.ticket.reference,
        url: result.ticket_url,
        email: result.ticket.customer_email,
      };
      moved.current = true;
      setCreated(ticket);
      window.scrollTo(0, 0);
      await uploadRemaining(ticket);
    });
  const restart = () => {
    setCreated(null);
    setFiles([]);
    setTopic(null);
    setValues((old) => ({ ...EMPTY, name: old.name, email: old.email }));
    requestId.current = null;
    go("topic");
  };
  const brand = config.site;
  const field = (key: keyof Values) => ({
    name: key,
    value: values[key],
    error: errors[key],
    disabled: busy,
    onChange: (value: string) => edit(key, value),
  });

  if (created)
    return (
      <TicketCard brand={brand}>
        <TicketSent
          brand={brand}
          ticket={created}
          remaining={files.filter((f) => !f.done).length}
          busy={busy}
          error={error?.message}
          onRetry={() => void once(() => uploadRemaining(created))}
          onAnother={restart}
        />
      </TicketCard>
    );
  if (step === "topic" || !topic || !config.available)
    return (
      <TicketCard brand={brand}>
        <div key="topic" ref={arrive}>
          <TicketStart
            brand={brand}
            greeting={brand.greeting}
            available={config.available}
            selected={topic?.type}
            onPick={(next) => {
              if (next !== topic) requestId.current = null;
              setTopic(next);
              go("details");
            }}
          />
        </div>
      </TicketCard>
    );
  if (step === "details")
    return (
      <TicketCard brand={brand}>
        <TicketBand brand={brand} title={topic.question} />
        <form
          key="details"
          className="ct-body"
          noValidate
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            if (
              check(event.currentTarget, {
                subject: "Add a few words so we know what this is.",
                details: "Tell us a little more.",
                area: "Tell us where to look.",
              })
            )
              go("contact");
          }}
        >
          <TicketSteps step={2} onBack={() => go("topic")} />
          <div ref={arrive}>
            <TicketField
              {...field("subject")}
              label="In a few words"
              placeholder={topic.subject}
              maxLength={TEXT.ticketSubject}
            />
            <TicketField
              {...field("details")}
              label="The details"
              placeholder={topic.details}
              note="Never include passwords or card details."
              maxLength={TEXT.ticketDetails}
              long
            />
            <TicketField
              {...field("area")}
              label="Which part of our site?"
              placeholder="Checkout, orders, my account"
              maxLength={TEXT.ticketArea}
            />
          </div>
          <AttachmentPicker
            files={files}
            maxFiles={config.max_files}
            maxBytes={config.max_file_bytes}
            accept={FILE_TYPES.join(",")}
            onAdd={addFiles}
            onRemove={(id) => {
              clearError();
              setFiles((old) => old.filter((item) => item.id !== id));
            }}
          />
          <ErrorBanner className="mt-3" message={error?.message} />
          <div className="ct-end">
            <button className="ct-button">Continue</button>
          </div>
        </form>
      </TicketCard>
    );
  return (
    <TicketCard brand={brand}>
      <TicketBand brand={brand} title="Where should we reply?" />
      <form
        key="contact"
        className="ct-body"
        noValidate
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          if (
            check(event.currentTarget, {
              name: "Add your name.",
              email: "Enter an email we can reply to.",
            })
          )
            void submit(event.currentTarget, topic);
        }}
      >
        <TicketSteps step={3} onBack={busy ? undefined : () => go("details")} />
        <div className="ct-pair" ref={arrive}>
          <TicketField
            {...field("name")}
            label="Your name"
            autoComplete="name"
            maxLength={TEXT.customerName}
          />
          <TicketField
            {...field("email")}
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            maxLength={TEXT.email}
          />
        </div>
        <p className="ct-hint">We only use your email for this ticket.</p>
        <div className="ct-review">
          <div>
            <b>{values.subject}</b>
            <p>{values.details}</p>
          </div>
          <button type="button" disabled={busy} onClick={() => go("details")}>
            Edit
          </button>
        </div>
        <label className="ct-trap" aria-hidden="true">
          Leave empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
        {config.protection.required && (
          <div className="ct-verify">
            <SupportVerification
              key={verification}
              siteKey={config.protection.site_key}
              onToken={setToken}
            />
          </div>
        )}
        <ErrorBanner className="mt-3" message={error?.message} />
        <div className="ct-end">
          <button className="ct-button" disabled={busy || (config.protection.required && !token)}>
            {busy ? "Submitting…" : "Submit ticket"}
          </button>
        </div>
      </form>
    </TicketCard>
  );
}
