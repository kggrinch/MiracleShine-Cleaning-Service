ALTER TABLE "quote_requests"
ADD COLUMN "archived_at" TIMESTAMPTZ(6);

ALTER TABLE "contact_messages"
ADD COLUMN "archived_at" TIMESTAMPTZ(6);

ALTER TABLE "reviews"
ADD COLUMN "archived_at" TIMESTAMPTZ(6);

CREATE INDEX "idx_quotes_archived_at"
ON "quote_requests"("archived_at");

CREATE INDEX "idx_contact_messages_archived_at"
ON "contact_messages"("archived_at");

CREATE INDEX "idx_reviews_archived_at"
ON "reviews"("archived_at");
