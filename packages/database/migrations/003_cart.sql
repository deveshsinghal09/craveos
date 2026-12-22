ALTER TABLE carts ADD COLUMN archived_at timestamptz;
WITH numbered AS (
  SELECT id,row_number() OVER (PARTITION BY user_id ORDER BY created_at DESC,id) AS position FROM carts
)
UPDATE carts SET archived_at=now() FROM numbered WHERE carts.id=numbered.id AND position>1;
CREATE UNIQUE INDEX active_cart_owner ON carts(user_id) WHERE archived_at IS NULL;
ALTER TABLE cart_items ADD COLUMN unit_paise paise;
UPDATE cart_items SET unit_paise=d.price_paise FROM dishes d WHERE d.id=dish_id;
ALTER TABLE cart_items ALTER COLUMN unit_paise SET NOT NULL;
ALTER TABLE cart_items ADD CONSTRAINT cart_price_positive CHECK(unit_paise>0);
