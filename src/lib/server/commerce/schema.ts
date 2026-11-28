// A common occupancy count keeps public availability and both registration paths in sync.
export const commerceMigration =
  `
ALTER TABLE members ADD COLUMN churchMember INTEGER NOT NULL DEFAULT 0 CHECK(churchMember IN (0,1));
ALTER TABLE members ADD COLUMN entrepreneurVerified INTEGER NOT NULL DEFAULT 0 CHECK(entrepreneurVerified IN (0,1));
ALTER TABLE act_events ADD COLUMN admission TEXT NOT NULL DEFAULT 'free' CHECK(admission IN ('free','paid_public','paid_members'));
ALTER TABLE act_events ADD COLUMN priceCents INTEGER NOT NULL DEFAULT 0 CHECK(priceCents>=0);

CREATE TABLE store_products (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL,
  priceCents INTEGER NOT NULL CHECK(priceCents>=0), stock INTEGER NOT NULL CHECK(stock>=0),
  archived INTEGER NOT NULL DEFAULT 0, preorderEnabled INTEGER NOT NULL, preorderRules TEXT NOT NULL,
  preorderDeadline TEXT, preorderCapacity INTEGER NOT NULL, preorderReserved INTEGER NOT NULL DEFAULT 0
  CHECK(preorderReserved BETWEEN 0 AND preorderCapacity), preorderLeadDays INTEGER NOT NULL,
  preorderMinQty INTEGER NOT NULL, preorderMaxQty INTEGER NOT NULL, rulesVersion INTEGER NOT NULL
);
CREATE TABLE store_orders (
  id TEXT PRIMARY KEY, requestId TEXT NOT NULL UNIQUE, receiptHash TEXT NOT NULL UNIQUE, code TEXT NOT NULL UNIQUE,
  memberId TEXT REFERENCES members(id), customerName TEXT NOT NULL, customerEmail TEXT NOT NULL,
  customerPhone TEXT NOT NULL, notes TEXT NOT NULL, totalCents INTEGER NOT NULL, status TEXT NOT NULL,
  createdAt TEXT NOT NULL, pickupInstructions TEXT NOT NULL, pickupCode TEXT NOT NULL UNIQUE
);
CREATE INDEX orders_member ON store_orders(memberId,createdAt);
CREATE TABLE store_items (
  id TEXT PRIMARY KEY, orderId TEXT NOT NULL REFERENCES store_orders(id), kind TEXT NOT NULL,
  productId TEXT REFERENCES store_products(id), eventId TEXT REFERENCES act_events(id), name TEXT NOT NULL,
  mode TEXT NOT NULL, quantity INTEGER NOT NULL, unitPriceCents INTEGER NOT NULL, rulesSnapshot TEXT NOT NULL,
  acceptedRulesVersion INTEGER, estimatedPickupAt TEXT
);
CREATE INDEX items_order ON store_items(orderId);
CREATE TABLE commerce_tickets (
  id TEXT PRIMARY KEY, orderId TEXT NOT NULL REFERENCES store_orders(id), eventId TEXT NOT NULL REFERENCES act_events(id),
  eventTitle TEXT NOT NULL, participantName TEXT NOT NULL, memberId TEXT REFERENCES members(id), email TEXT NOT NULL COLLATE NOCASE,
  status TEXT NOT NULL, confirmationCode TEXT NOT NULL UNIQUE, checkedInAt TEXT
);
CREATE INDEX tickets_order ON commerce_tickets(orderId);
CREATE UNIQUE INDEX active_ticket_email ON commerce_tickets(eventId,email) WHERE status<>'cancelled';
CREATE UNIQUE INDEX active_ticket_member ON commerce_tickets(eventId,memberId) WHERE status<>'cancelled';
CREATE TABLE enterprises (
  id TEXT PRIMARY KEY, ownerId TEXT NOT NULL REFERENCES members(id), name TEXT NOT NULL, category TEXT NOT NULL,
  description TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, website TEXT NOT NULL, instagram TEXT NOT NULL,
  neighborhood TEXT NOT NULL, status TEXT NOT NULL, updatedAt TEXT NOT NULL
);
CREATE INDEX enterprises_owner ON enterprises(ownerId,status);
CREATE VIEW event_occupancy AS SELECT e.id,
  (SELECT count(*) FROM event_registrations r WHERE r.eventId=e.id AND r.status='confirmed') +
  (SELECT count(*) FROM commerce_tickets t WHERE t.eventId=e.id AND t.status<>'cancelled') occupied
  FROM act_events e;
DROP TRIGGER event_vacancy;
` +
  vacancyTrigger("event_registrations", "event_vacancy", "OLD.status='confirmed'") +
  vacancyTrigger("commerce_tickets", "ticket_vacancy", "OLD.status<>'cancelled'") +
  `
CREATE TRIGGER commerce_archive_member AFTER UPDATE OF archived ON members WHEN NEW.archived=1 AND OLD.archived=0
BEGIN
 UPDATE commerce_tickets SET status='cancelled' WHERE memberId=NEW.id AND status<>'cancelled' AND checkedInAt IS NULL
 AND eventId IN (SELECT id FROM act_events WHERE endAt>strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;`;

function vacancyTrigger(table: string, name: string, previous: string) {
  return `CREATE TRIGGER ${name} AFTER UPDATE OF status ON ${table}
    WHEN ${previous} AND NEW.status='cancelled' AND EXISTS (
      SELECT 1 FROM act_events e JOIN event_occupancy v ON v.id=e.id WHERE e.id=NEW.eventId AND e.status='published'
      AND e.admission='free' AND e.endAt>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND v.occupied<e.capacity)
    BEGIN
      UPDATE event_registrations SET status='confirmed' WHERE id=(
        SELECT r.id FROM event_registrations r JOIN members m ON m.id=r.memberId WHERE r.eventId=NEW.eventId
        AND r.status='waiting' AND m.archived=0 AND m.approved=1 ORDER BY r.rowid LIMIT 1);
    END;`;
}
