import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { connectDatabase } from "../../packages/database/src";
test("Genie requires a separate high-value check and explicit browser placement", async ({
  page,
}, info) => {
  test.skip(!process.env.TEST_DATABASE_URL);
  const db = connectDatabase(process.env.TEST_DATABASE_URL!, () => {});
  const email = randomUUID() + "@example.org";
  const rid = "test-" + randomUUID();
  const dishId = info.project.name === "mobile" ? "D9998" : "D9999";
  const post = (url: string, data: object) =>
    page.request.post("/api/" + url, {
      headers: { origin: "http://localhost:3000", "x-craveos": "1" },
      data,
    });
  try {
    // Explicitly synthetic test fixture. No change to organizer rows.
    await db.pool.query(
      `INSERT INTO restaurants(id,name,city,cuisine,description,lat,lng,rating,opens,closes,is_open,price_band)
 VALUES($1,'Test kitchen','Delhi','fixture','Test',28,77,4,(now() AT TIME ZONE 'Asia/Kolkata'-interval '1 hour')::time,(now() AT TIME ZONE 'Asia/Kolkata'+interval '1 hour')::time,true,1)`,
      [rid],
    );
    await db.pool.query(
      `INSERT INTO dishes VALUES($1,$2,'Test meal','veg',true,0,110000,15,4,'{}','Test meal')`,
      [dishId, rid],
    );
    expect(
      (
        await post("auth/signup", {
          email,
          password: randomUUID(),
          diet: "veg",
          displayName: "Test",
          city: "Delhi",
        })
      ).status(),
    ).toBe(201);
    expect(
      (
        await post("addresses", {
          label: "Home",
          addressLine: "Test lane",
          city: "Delhi",
          lat: 28,
          lng: 77,
        })
      ).status(),
    ).toBe(201);
    expect((await post("cart/items", { dishId, quantity: 2 })).status()).toBe(200);
    await page.goto("/genie/checkout");
    await page.getByLabel("Deliver to").selectOption({ index: 1 });
    await page.getByRole("button", { name: "Review order" }).click();
    const approve = page.getByRole("button", { name: /Place simulated order/ });
    await expect(approve).toBeDisabled();
    await page.getByRole("checkbox").check();
    await approve.click();
    await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
  } finally {
    await db.pool.query("DELETE FROM users WHERE email=$1", [email]);
    await db.pool.query("DELETE FROM dishes WHERE restaurant_id=$1", [rid]);
    await db.pool.query("DELETE FROM restaurants WHERE id=$1", [rid]);
    await db.close();
  }
});
