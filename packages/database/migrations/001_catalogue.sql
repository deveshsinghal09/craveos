CREATE TYPE city AS ENUM ('Bengaluru','Delhi','Chennai','Hyderabad','Pune','Mumbai');
CREATE TYPE diet AS ENUM ('veg','jain','eggetarian','nonveg');
CREATE DOMAIN paise AS integer CHECK (VALUE >= 0);
CREATE DOMAIN latitude AS double precision CHECK (VALUE BETWEEN -90 AND 90);
CREATE DOMAIN longitude AS double precision CHECK (VALUE BETWEEN -180 AND 180);
CREATE TABLE restaurants (
 id text PRIMARY KEY, name text NOT NULL, city city NOT NULL, cuisine text NOT NULL,
 description text NOT NULL, lat latitude NOT NULL, lng longitude NOT NULL,
 rating numeric(2,1) NOT NULL CHECK (rating BETWEEN 0 AND 5),
 opens time NOT NULL, closes time NOT NULL CHECK (closes<>opens),
 is_open boolean NOT NULL, price_band smallint NOT NULL CHECK(price_band BETWEEN 1 AND 4)
);
CREATE INDEX restaurant_city ON restaurants(city,is_open);
CREATE TABLE dishes (
 id text PRIMARY KEY, restaurant_id text NOT NULL REFERENCES restaurants,
 name text NOT NULL, veg_type text NOT NULL CHECK(veg_type IN ('veg','egg','nonveg')),
 jain_friendly boolean NOT NULL CHECK(NOT jain_friendly OR veg_type='veg'),
 spice_level smallint NOT NULL CHECK(spice_level BETWEEN 0 AND 5),
 price_paise paise NOT NULL CHECK(price_paise>0), prep_minutes integer NOT NULL CHECK(prep_minutes>0),
 rating numeric(2,1) NOT NULL CHECK(rating BETWEEN 0 AND 5),
 UNIQUE(restaurant_id,id)
);
CREATE TABLE allergens(name text PRIMARY KEY);
INSERT INTO allergens VALUES ('peanut'),('tree_nut'),('egg'),('soy'),('dairy'),('gluten'),('shellfish');
CREATE TABLE dish_allergens (
 dish_id text REFERENCES dishes ON DELETE CASCADE, allergen text REFERENCES allergens, PRIMARY KEY(dish_id,allergen)
);
