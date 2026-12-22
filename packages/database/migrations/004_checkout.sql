ALTER TABLE order_confirmations ADD COLUMN snapshot jsonb;
ALTER TABLE orders ADD COLUMN simulation_rate double precision NOT NULL DEFAULT 1 CHECK (simulation_rate BETWEEN 1 AND 600);
ALTER TABLE orders ADD COLUMN next_event_at timestamptz;
CREATE INDEX due_events ON orders(next_event_at) WHERE next_event_at IS NOT NULL;
CREATE INDEX confirmations_expiring ON order_confirmations(expires_at) WHERE confirmed_at IS NULL;
CREATE UNIQUE INDEX once_per_status ON order_status_events(order_id,status);

CREATE FUNCTION validate_order_transition() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE previous order_status_events%ROWTYPE;
BEGIN
 PERFORM 1 FROM orders WHERE id=NEW.order_id FOR UPDATE;
 SELECT * INTO previous FROM order_status_events WHERE order_id=NEW.order_id ORDER BY id DESC LIMIT 1;
 IF NEW.occurred_at < previous.occurred_at OR NOT (
   CASE COALESCE(previous.status,'')
     WHEN '' THEN NEW.status='PLACED'
     WHEN 'PLACED' THEN NEW.status IN ('ACCEPTED','CANCELLED')
     WHEN 'ACCEPTED' THEN NEW.status IN ('PREPARING','CANCELLED')
     WHEN 'PREPARING' THEN NEW.status='OUT_FOR_DELIVERY'
     WHEN 'OUT_FOR_DELIVERY' THEN NEW.status='DELIVERED'
     ELSE false
   END
 ) THEN
   RAISE EXCEPTION 'Invalid order transition' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER order_transition BEFORE INSERT ON order_status_events
 FOR EACH ROW EXECUTE FUNCTION validate_order_transition();
INSERT INTO order_status_events(order_id,status,occurred_at,simulated)
 SELECT id,'PLACED',created_at,true FROM orders o WHERE NOT EXISTS
 (SELECT 1 FROM order_status_events WHERE order_id=o.id);
