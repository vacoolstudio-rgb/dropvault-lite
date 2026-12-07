-- CreateIndex
CREATE INDEX "payments_player_id_created_at_id_idx" ON "payments"("player_id", "created_at" DESC, "id" DESC);

-- ---------------------------------------------------------------------------
-- Hand-written part (docs/PLAN.md §3). Prisma cannot express these.
-- ---------------------------------------------------------------------------
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_non_negative" CHECK ("amount_minor" >= 0);
ALTER TABLE "orders" ADD CONSTRAINT "orders_qty_positive" CHECK ("qty" >= 1);
ALTER TABLE "orders" ADD CONSTRAINT "orders_amount_non_negative" CHECK ("amount_minor" >= 0);
-- The hot counters row is updated in place often; leave room on the page for HOT updates.
ALTER TABLE "offer_inventory" SET (fillfactor = 70);
