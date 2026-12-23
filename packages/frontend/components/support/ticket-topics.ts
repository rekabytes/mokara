/** What a ticket can be about. `type` is the value the API stores. */
export const TICKET_TOPICS = [
  {
    type: "Report a bug",
    name: "Report a bug",
    hint: "Something isn’t working",
    icon: "bug",
    question: "What went wrong?",
    subject: "Checkout button does nothing",
    details: "What did you do, and what happened?",
  },
  {
    type: "Request a feature",
    name: "Request a feature",
    hint: "Something you’d like",
    icon: "idea",
    question: "What would you like to see?",
    subject: "Add gift wrapping",
    details: "How would it help you?",
  },
  {
    type: "Billing",
    name: "Billing",
    hint: "Payments and invoices",
    icon: "receipt",
    question: "What’s the billing question?",
    subject: "Wrong name on my invoice",
    details: "Include the order or invoice number if you have it.",
  },
  {
    type: "Other",
    name: "Something else",
    hint: "Any other question",
    icon: "chat",
    question: "What can we help with?",
    subject: "Change my delivery address",
    details: "Tell us what you need.",
  },
] as const;
export type TicketTopic = (typeof TICKET_TOPICS)[number];
