import { verifiedEmail } from "./verified-email";
import { fixtureDishId } from "./fixture-id";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { connectDatabase } from "../../packages/database/src";
test("Genie requires a separate high-value check and explicit browser placement", async ({
  page,
}, info) => {
  test.skip(!process.env.TEST_DATABASE_URL);
  test.setTimeout(60000);
  const db = connectDatabase(process.env.TEST_DATABASE_URL!, () => {});
  const email = randomUUID() + "@example.org";
  const rid = "test-" + randomUUID();
  const dishId = await fixtureDishId(db, "approval", info.project.name === "mobile");
  await verifiedEmail(page, info.project.use.baseURL!, email);
  const post = (url: string, data: object) =>
    page.request.post("/api/" + url, {
      headers: { origin: info.project.use.baseURL!, "x-craveos": "1" },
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
    await page.goto("/menu/" + rid + "?city=Delhi");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByRole("link", { name: "Checkout ↗" })).toBeVisible();
    const second = page.waitForResponse(
      (r) => r.url().endsWith("/api/cart/items") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Add to cart" }).click();
    expect((await second).ok()).toBe(true);
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Account", exact: true })).toBeVisible();
    const cart = page.locator("header .g-cart");
    await expect(cart).toContainText("[2]");
    await cart.click();
    const drawer = page.getByRole("dialog", { name: "Your cart" });
    await expect(drawer).toContainText("Test meal");
    await expect(drawer).not.toContainText(/simulated delivery/i);
    await drawer.getByRole("button", { name: "Decrease Test meal" }).click();
    await expect(cart).toContainText("[1]");
    await drawer.getByRole("button", { name: "Increase Test meal" }).click();
    await expect(cart).toContainText("[2]");
    await drawer.getByRole("link", { name: /Review order/ }).click();
    await expect(page).toHaveURL(/genie\/checkout/);
    await expect(page.locator("main")).not.toContainText(/simulated delivery/i);
    await page.getByLabel("Street address").fill("Test lane");
    const picker = page.getByRole("region", { name: "Choose delivery pin" });
    await expect(picker.locator(".leaflet-map-pane")).toHaveCount(1);
    await picker.click();
    await page.getByRole("button", { name: "Save delivery address" }).click();
    await expect(page.getByLabel("Deliver to")).not.toHaveValue("");
    await page.goto("/explore");
    await page.getByLabel("Distance from saved address").selectOption({ index: 1 });
    await expect(page.getByLabel("Sort", { exact: true })).toHaveValue("distance");
    await expect(page.locator(".venue").first()).toContainText("km");
    await page.goto("/genie/checkout");
    await page.getByRole("button", { name: "Review order" }).click();
    const approve = page.getByRole("button", { name: /Place simulated order/ });
    await expect(approve).toBeDisabled();
    await page.getByRole("checkbox").check();
    await approve.click();
    await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
    await page.getByRole("link", { name: /Track delivery/ }).click();
    await expect(page.locator(".cravePin.rider")).toBeVisible();
    await expect(page.getByText(/Live updates/)).toBeVisible({ timeout: 9000 });
    await expect(page.getByRole("link", { name: /← Order history/ })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/simulated delivery/i);
    await page.getByRole("link", { name: /← Order history/ }).click();
    await expect(page.locator('main a[href^="/orders/"]').first()).toBeVisible();
    if (info.project.name === "desktop") {
      const guest = await page.context().browser()!.newPage({ baseURL: info.project.use.baseURL! });
      const other = randomUUID() + "@example.org";
      try {
        await verifiedEmail(guest, info.project.use.baseURL!, other);
        const signup = await guest.request.post("/api/auth/signup", {
          headers: { origin: info.project.use.baseURL!, "x-craveos": "1" },
          data: {
            email: other,
            password: randomUUID(),
            diet: "veg",
            displayName: "Guest",
            city: "Delhi",
          },
        });
        expect(signup.status()).toBe(201);
        await page.goto("/menu/" + rid + "?city=Delhi");
        await page.getByRole("link", { name: "Order together" }).click();
        await expect(page.getByLabel("Open restaurant")).toHaveValue(rid);
        await expect(page.locator(".tiffin-frame")).toBeVisible();
        await page.getByLabel("Group name").fill("Friday lunch");
        await page.getByRole("button", { name: "Join friends" }).click();
        await expect(page.getByLabel("Private invite")).toBeVisible();
        await page.getByRole("button", { name: "Host a meal" }).click();
        await expect(page.getByLabel("Group name")).toHaveValue("Friday lunch");
        await page.getByLabel("Open restaurant").selectOption(rid);
        const created = page.waitForResponse(
          (r) => r.url().endsWith("/api/groups") && r.request().method() === "POST",
        );
        await page.getByRole("button", { name: "Create group" }).click();
        const group = await (await created).json();
        await guest.goto("/together#" + group.id + "." + group.invite);
        await expect(guest.getByLabel("Private invite")).not.toHaveValue("");
        await guest.getByRole("button", { name: "Join group" }).click();
        await guest.getByRole("button", { name: "Set my quantity" }).click();
        await expect(guest.getByText("2 in this group")).toBeVisible();
        await expect(guest.getByRole("button", { name: "Review group order" })).toHaveCount(0);
        await page.getByRole("button", { name: "Review group order" }).click({ timeout: 12000 });
        await page.getByRole("button", { name: "Place simulated order" }).click();
        await expect(page.locator(".cravePin.rider")).toBeVisible();
        await expect(guest.getByText(/Group order ·/)).toBeVisible({ timeout: 8500 });
        await expect(page.getByRole("link", { name: /← Order history/ })).toBeVisible();
        await expect(page.locator("main")).not.toContainText(/simulated delivery/i);
      } finally {
        await guest.close();
        await db.pool.query("DELETE FROM users WHERE email=$1", [email]);
        await db.pool.query("DELETE FROM users WHERE email=$1", [other]);
      }
    }
  } finally {
    await db.pool.query("DELETE FROM users WHERE email=$1", [email]);
    await db.pool.query("DELETE FROM dishes WHERE restaurant_id=$1", [rid]);
    await db.pool.query("DELETE FROM restaurants WHERE id=$1", [rid]);
    await db.close();
  }
});
