-- Say who wrote each message. The author name alone can't: a customer and a
-- teammate can share one, as they do when an owner sends a test ticket.
BEGIN;
ALTER TABLE support_messages ADD COLUMN from_customer BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE support_messages AS message SET from_customer = TRUE
 FROM support_tickets AS ticket
 WHERE ticket.id = message.ticket_id AND NOT message.internal AND message.author = ticket.customer_name;
COMMIT;
