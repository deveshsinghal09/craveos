-- A missing declaration and a verified empty array are different states.
ALTER TABLE dishes ADD COLUMN declared_allergens text[], ADD COLUMN imported_name text;
ALTER TABLE restaurants ADD COLUMN imported_name text;
ALTER TABLE carts ADD COLUMN budget_paise paise CHECK (budget_paise>0);
ALTER TABLE order_confirmations ADD COLUMN invalidated_at timestamptz,
 ADD COLUMN channel text NOT NULL DEFAULT 'session' CHECK (channel IN ('session','external','genie'));
UPDATE order_confirmations SET invalidated_at=now() WHERE confirmed_at IS NULL;
CREATE INDEX pending_by_cart ON order_confirmations(cart_id) WHERE confirmed_at IS NULL AND invalidated_at IS NULL;
ALTER TABLE audit_events ADD COLUMN outcome text NOT NULL DEFAULT 'allowed',
 ADD COLUMN reason text, ADD COLUMN resource_id uuid;

CREATE FUNCTION invalidate_pending() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME='dishes' THEN
  UPDATE order_confirmations f SET invalidated_at=clock_timestamp()
  FROM cart_items i WHERE i.cart_id=f.cart_id AND i.dish_id=OLD.id
    AND f.confirmed_at IS NULL AND f.invalidated_at IS NULL;
 ELSIF TG_TABLE_NAME='addresses' THEN
  UPDATE order_confirmations SET invalidated_at=clock_timestamp()
    WHERE user_id=OLD.user_id AND snapshot->'delivery'->>'addressId'=OLD.id::text
    AND confirmed_at IS NULL AND invalidated_at IS NULL;
 ELSE
  UPDATE order_confirmations SET invalidated_at=clock_timestamp()
   WHERE user_id=OLD.user_id AND confirmed_at IS NULL AND invalidated_at IS NULL;
 END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER price_change AFTER UPDATE ON dishes FOR EACH ROW
 WHEN (OLD IS DISTINCT FROM NEW) EXECUTE FUNCTION invalidate_pending();
CREATE TRIGGER address_change AFTER UPDATE OR DELETE ON addresses FOR EACH ROW EXECUTE FUNCTION invalidate_pending();
CREATE TRIGGER cart_change AFTER UPDATE ON carts FOR EACH ROW EXECUTE FUNCTION invalidate_pending();
CREATE TRIGGER profile_change AFTER UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION invalidate_pending();
