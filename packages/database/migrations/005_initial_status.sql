-- Establish a durable first event for every insert, including non-HTTP import paths.
CREATE FUNCTION record_placement() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO order_status_events(order_id,status,occurred_at,simulated)
 VALUES(NEW.id,'PLACED',NEW.created_at,true);
 RETURN NEW;
END $$;
CREATE TRIGGER order_placement AFTER INSERT ON orders
 FOR EACH ROW EXECUTE FUNCTION record_placement();
INSERT INTO order_status_events(order_id,status,occurred_at,simulated)
 SELECT id,'PLACED',created_at,true FROM orders o WHERE NOT EXISTS
 (SELECT 1 FROM order_status_events WHERE order_id=o.id);
