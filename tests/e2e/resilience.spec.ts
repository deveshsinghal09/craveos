import { verifiedEmail } from "./verified-email";
import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("narrow search, preference fields and case filters fit without collisions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/explore");
  const input = page.getByRole("searchbox", { name: "Search menu", exact: true });
  const button = page.locator(".searchBar button[type=submit],.searchBar form button").first();
  const a = (await input.boundingBox())!,
    b = (await button.boundingBox())!;
  expect(a.x + a.width <= b.x + 1 || a.y + a.height <= b.y + 1).toBe(true);
  await input.fill("dosa");
  await button.click();
  await expect(input).toHaveValue("dosa");
  await expect(page).toHaveURL(/explore\?q=dosa/);
  await page.reload();
  await expect(input).toHaveValue("dosa");
  await page.goto("/signup");
  for (const name of ["diet", "city"]) {
    const field = page.locator("select[name=" + name + "]");
    await expect(field).toBeVisible();
    expect((await field.boundingBox())!.width).toBeGreaterThan(190);
  }
  if (process.env.TEST_CUSTOMER_BUILD !== "1") {
    await page.goto("/evaluations");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  }
});

test("search closes on backdrop or Escape and restores keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/login");
  const trigger = page.getByRole("button", { name: "Search", exact: true });
  const dialog = page.getByRole("dialog", { name: "Search" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await dialog.locator("input").first().click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("a failed catalogue request can be retried without losing search", async ({ page }) => {
  test.skip(!process.env.TEST_DATASET);
  await page.route("**/api/restaurants?*", (route) => route.abort(), { times: 1 });
  await page.goto("/explore");
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.locator(".venue").first()).toBeVisible();
  await expect(page.locator("main [role=alert]")).toHaveCount(0);
});

test("short screens retain a readable Genie log and accessible composer", async ({
  page,
  baseURL,
}) => {
  test.skip(!process.env.TEST_DATABASE_URL);
  const email = randomUUID() + "@example.org";
  await verifiedEmail(page, baseURL!, email);
  const res = await page.request.post("/api/auth/signup", {
    headers: { origin: baseURL!, "x-craveos": "1" },
    data: {
      email,
      password: randomUUID(),
      displayName: "Test diner",
      city: "Bengaluru",
      diet: "veg",
    },
  });
  expect(res.status()).toBe(201);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/genie");
  const composer = page.getByLabel("Message Genie");
  await expect(composer).toBeEnabled();
  await expect(composer).toBeInViewport();
  expect(
    (await page.getByRole("log", { name: "Conversation" }).boundingBox())!.height,
  ).toBeGreaterThanOrEqual(160);
  await composer.fill("Show my cart");
  await composer.press("Enter");
  await expect(page.getByRole("log")).toContainText("Show my cart");
  await expect(composer).toBeEnabled();
});

test("a missing restaurant photo keeps a named fallback and a working menu link", async ({
  page,
}) => {
  test.skip(!process.env.TEST_DATASET);
  await page.route("**/food/menu/*.jpg", (route) => route.abort());
  await page.goto("/explore");
  const first = page.locator(".venue").first();
  await expect(first.locator('.dishPhoto [role="img"]')).toHaveAccessibleName(/menu$/);
  const name = await first.locator("h3").innerText();
  await first.click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
});

test("a failed checkout read offers a safe retry and never submits an approval", async ({
  page,
}) => {
  test.skip(!process.env.TEST_DATABASE_URL);
  let failures = true;
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && /\/(approve|orders)$/.test(r.url())) writes.push(r.url());
  });
  await page.route("**/api/cart", (route) => (failures ? route.abort() : route.continue()));
  await page.goto("/genie/checkout");
  const retry = page.getByRole("button", { name: "Retry loading cart" });
  await expect(retry).toBeVisible();
  failures = false;
  await retry.click();
  await expect(
    page.locator("main").getByRole("link", { name: "Sign in", exact: true }),
  ).toBeVisible();
  expect(writes).toEqual([]);
});

test("theme choice survives refresh and a missing hero film leaves a visible fallback", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  // WebKit's media loader may bypass request interception. Exercise a real decode error.
  await page.locator(".g-hero video").evaluate((el: HTMLVideoElement) => {
    el.src = "data:video/mp4;base64,AA==";
    el.load();
  });
  await expect(page.locator(".g-hero .food-reel img").first()).toBeVisible();
  await page.getByRole("button", { name: "Dark theme", exact: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Light theme", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
