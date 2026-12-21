CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text UNIQUE CHECK(email=lower(email)),
 evaluation boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(evaluation=(email IS NULL))
);
CREATE TABLE accounts (
 user_id uuid REFERENCES users ON DELETE CASCADE,
 provider text NOT NULL, password_hash text NOT NULL,
 PRIMARY KEY(user_id,provider)
);
CREATE TABLE sessions (
 digest bytea PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_owner ON sessions(user_id);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE mcp_tokens (
 digest bytea PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 revoked_at timestamptz
);
CREATE INDEX tokens_owner ON mcp_tokens(user_id);
CREATE INDEX tokens_expiry ON mcp_tokens(expires_at);
CREATE TABLE profiles (
 user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
 display_name text NOT NULL, city city NOT NULL
);
CREATE TABLE preferences (
 user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
 diet diet NOT NULL, budget_paise paise CHECK(budget_paise>0)
);
CREATE TABLE user_allergens (
 user_id uuid REFERENCES users ON DELETE CASCADE, allergen text REFERENCES allergens,
 PRIMARY KEY(user_id,allergen)
);
CREATE TABLE addresses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 label text NOT NULL, address_line text NOT NULL, city city NOT NULL,
 lat latitude NOT NULL, lng longitude NOT NULL, UNIQUE(user_id,id)
);
CREATE TABLE carts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 restaurant_id text NOT NULL REFERENCES restaurants, version int NOT NULL DEFAULT 1 CHECK(version>0),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,id), UNIQUE(id,restaurant_id)
);
CREATE TABLE cart_items (
 cart_id uuid, restaurant_id text NOT NULL, dish_id text, quantity integer NOT NULL CHECK(quantity>0),
 PRIMARY KEY(cart_id,dish_id),
 FOREIGN KEY(cart_id,restaurant_id) REFERENCES carts(id,restaurant_id) ON DELETE CASCADE,
 FOREIGN KEY(restaurant_id,dish_id) REFERENCES dishes(restaurant_id,id)
);
CREATE TABLE order_confirmations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, cart_id uuid NOT NULL,
 cart_version int NOT NULL CHECK(cart_version>0), total_paise paise NOT NULL,
 expires_at timestamptz NOT NULL, confirmed_at timestamptz,
 FOREIGN KEY(user_id,cart_id) REFERENCES carts(user_id,id) ON DELETE CASCADE,
 UNIQUE(user_id,id)
);
CREATE TABLE orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 restaurant_id text NOT NULL REFERENCES restaurants, confirmation_id uuid UNIQUE NOT NULL,
 delivery_address text NOT NULL, total_paise paise NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(user_id,confirmation_id) REFERENCES order_confirmations(user_id,id),
 UNIQUE(id,restaurant_id)
);
CREATE INDEX orders_owner ON orders(user_id,created_at);
CREATE TABLE order_items (
 order_id uuid, restaurant_id text NOT NULL, dish_id text, unit_paise paise NOT NULL,
 quantity integer NOT NULL CHECK(quantity>0), PRIMARY KEY(order_id,dish_id),
 FOREIGN KEY(order_id,restaurant_id) REFERENCES orders(id,restaurant_id) ON DELETE CASCADE,
 FOREIGN KEY(restaurant_id,dish_id) REFERENCES dishes(restaurant_id,id)
);
CREATE TABLE order_status_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders ON DELETE CASCADE,
 status text NOT NULL, simulated boolean NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_timeline ON order_status_events(order_id,id);
CREATE TABLE conversation_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conversation_owner ON conversation_sessions(user_id,created_at);
CREATE TABLE conversation_messages (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 session_id uuid NOT NULL REFERENCES conversation_sessions ON DELETE CASCADE,
 role text NOT NULL CHECK(role IN ('user','assistant','tool','system')), content text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conversation_history ON conversation_messages(session_id,id);
CREATE TABLE group_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 restaurant_id text NOT NULL REFERENCES restaurants, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,restaurant_id)
);
CREATE TABLE group_members (
 group_id uuid REFERENCES group_orders ON DELETE CASCADE, user_id uuid REFERENCES users ON DELETE CASCADE,
 joined_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(group_id,user_id)
);
CREATE INDEX memberships ON group_members(user_id);
CREATE TABLE group_cart_items (
 group_id uuid, user_id uuid, dish_id text, restaurant_id text NOT NULL,
 quantity integer NOT NULL CHECK(quantity>0), PRIMARY KEY(group_id,user_id,dish_id),
 FOREIGN KEY(group_id,user_id) REFERENCES group_members ON DELETE CASCADE,
 FOREIGN KEY(group_id,restaurant_id) REFERENCES group_orders(id,restaurant_id) ON DELETE CASCADE,
 FOREIGN KEY(restaurant_id,dish_id) REFERENCES dishes(restaurant_id,id)
);
CREATE TABLE audit_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid REFERENCES users ON DELETE SET NULL,
 action text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_owner ON audit_events(user_id,occurred_at);
CREATE TABLE evaluation_runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), started_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz, dataset_version text NOT NULL, results jsonb
);
