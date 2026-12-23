import type { SupportPublicDetail } from "@/lib/support-types";

/** Where the ticket is and whose turn it is, in the customer's words. */
export function ticketProgress({ ticket, messages }: SupportPublicDetail) {
  const answer = messages.findLast((message) => !message.from_customer);
  const last = messages.at(-1);
  const stage = ticket.status === "resolved" ? 3 : ticket.status === "open" && !answer ? 0 : 1;
  if (ticket.status === "resolved")
    return {
      stage,
      icon: "tick",
      title: "This ticket is resolved",
      text: "Still need help? Write below and we’ll open it again.",
    } as const;
  if (ticket.status === "waiting")
    return {
      stage,
      icon: "chat",
      title: "It’s your turn",
      text: answer
        ? `${answer.author} replied. Answer below to keep things moving.`
        : "We need a little more from you. Write below to keep things moving.",
    } as const;
  if (ticket.status === "in_progress")
    return {
      stage,
      icon: "eye",
      title: "We’re working on it",
      text: "We’ll email you when there’s an answer.",
    } as const;
  return last?.from_customer
    ? ({
        stage,
        icon: "tick",
        title: "Your reply was sent",
        text: "We’ll email you when there’s an answer.",
      } as const)
    : ({
        stage,
        icon: "mail",
        title: "We’ve received your ticket",
        text: "We’ll email you when there’s an answer.",
      } as const);
}
