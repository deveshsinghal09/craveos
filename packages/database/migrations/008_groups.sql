ALTER TABLE group_orders ADD COLUMN cart_id uuid UNIQUE REFERENCES carts ON DELETE CASCADE,
 ADD COLUMN invite_digest bytea, ADD COLUMN completed_at timestamptz;
CREATE FUNCTION invalidate_member_preview() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE order_confirmations f SET invalidated_at=clock_timestamp()
 FROM group_orders g JOIN group_members m ON g.id=m.group_id
 WHERE m.user_id=OLD.user_id AND g.cart_id=f.cart_id AND f.confirmed_at IS NULL AND f.invalidated_at IS NULL;
 RETURN OLD;
END $$;
CREATE TRIGGER member_change AFTER UPDATE OR DELETE ON profiles FOR EACH ROW EXECUTE FUNCTION invalidate_member_preview();
