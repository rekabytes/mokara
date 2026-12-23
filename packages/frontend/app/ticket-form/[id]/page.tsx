import type { Metadata } from "next";
import { headers } from "next/headers";
import { getSupportConfiguration } from "@/lib/support.server";
import { TicketCard } from "@/components/support/TicketCard";
import { TicketForm } from "./TicketForm";
import "@/components/support/ticket-card.css";
export const metadata: Metadata = {
  title: "Submit a support ticket",
  robots: { index: false, follow: false },
};
export default async function TicketFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Inside a website's iframe the card is the whole page: no backdrop, no gutter.
  const framed = (await headers()).get("sec-fetch-dest") === "iframe";
  const config = await getSupportConfiguration(id);
  return (
    <main className="ct-page" data-framed={framed || undefined}>
      {config ? (
        <TicketForm config={config} />
      ) : (
        <TicketCard>
          <div className="ct-body is-notice">
            <h1>This form isn’t available</h1>
            <p className="ct-muted">
              Please contact the business directly, or try again in a few minutes.
            </p>
          </div>
        </TicketCard>
      )}
    </main>
  );
}
