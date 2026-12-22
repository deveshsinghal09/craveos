ALTER TABLE order_confirmations ADD COLUMN approval_digest bytea,
 ADD CONSTRAINT genie_proof_required CHECK ((channel='genie')=(approval_digest IS NOT NULL));
CREATE INDEX pending_owner ON order_confirmations(user_id) WHERE confirmed_at IS NULL AND invalidated_at IS NULL;
CREATE INDEX cart_dishes ON cart_items(dish_id,cart_id);
ALTER TABLE order_confirmations ADD COLUMN needs_form boolean NOT NULL DEFAULT false;
