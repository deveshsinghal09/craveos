import { verifiedEmail } from "./verified-email";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("registers, saves preferences and signs out", async ({ page }) => {
  test.skip(!process.env.TEST_DATABASE_URL);
  await page.goto("/account");
  await page.getByText("Create an account").click();
  const email = randomUUID() + "@example.org";
  await verifiedEmail(page, page.url(), email);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(randomUUID());
  await page.getByLabel("Display name").fill("Test diner");
  await page.locator('select[name="diet"]').selectOption("veg");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByLabel("Default budget")).toBeVisible();
  await page.goto("/explore");
  await expect(page.locator(".categoryRail").getByText("Paneer")).toBeVisible();
  const weather = page.getByRole("region", { name: "Weather and meal suggestions" });
  await expect(weather).toContainText(/°C|Weather unavailable/);
  await weather.getByRole("button", { name: /Show .*picks/ }).click();
  await expect(weather).toContainText(/preferences|No matching/);
  await weather.getByRole("button", { name: "Hide picks" }).click();
  await expect(weather).not.toContainText("Open-Meteo");
  await page.goto("/genie");
  await page.getByRole("button", { name: "Suggest a meal for today’s weather" }).click();
  const log = page.getByRole("log", { name: "Conversation" });
  await expect(log).toContainText(/precipitation|Weather unavailable/, { timeout: 20000 });
  await expect(page.getByLabel("Message Genie")).toBeEnabled();
  await expect(log).not.toContainText(/Open-Meteo|Genie’s steps/);
  await page.goto("/explore");
  await expect(page.locator(".categoryRail")).not.toContainText(/Chicken|Mutton|Seafood/);
  await expect(page.locator(".menu-meat")).toHaveCount(0);
  await page.goto("/");
  await expect(page.locator(".g-feed img")).toHaveCount(8);
  await expectUniqueMeals(page);
  await checkCuisinePhotos(page);
  await page.goto("/settings");
  await expect(page.getByLabel("Preferred cuisine")).toBeVisible();
  await expect(page.getByLabel("Usual dish")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/Average (total|order)|No history yet/);
  await page.getByRole("link", { name: /Food preferences/ }).click();
  await page.getByLabel("Default budget").fill("500");
  await page.getByLabel("peanut").check();
  await page.getByText("Save preferences").click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Default budget")).toHaveValue("500");
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: 12.9716, longitude: 77.5946 });
  await page.getByRole("button", { name: "Use my current location" }).click();
  await expect(page.getByLabel("Latitude")).toHaveValue("12.971600");
  await expect(page.getByLabel("Longitude")).toHaveValue("77.594600");
  await page.getByRole("button", { name: "Choose on map" }).click();
  const map = page.getByRole("region", { name: "Choose delivery pin" });
  await expect(map.locator(".leaflet-map-pane")).toHaveCount(1);
  await map.click({ position: { x: 85, y: 105 } });
  const lat = page.getByLabel("Latitude"),
    lng = page.getByLabel("Longitude");
  await expect(lat).not.toHaveValue("12.971600");
  const selected = [await lat.inputValue(), await lng.inputValue()];
  await page.getByLabel("Address label").fill("Home");
  await page.getByLabel("Street address").fill("Sample lane");
  await page.getByRole("button", { name: "Add address" }).click();
  await expect(page.getByText("Address saved.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(lat).toHaveValue(selected[0]!);
  await expect(lng).toHaveValue(selected[1]!);
  await page.getByRole("button", { name: "Choose on map" }).click();
  await expect(map.locator(".leaflet-map-pane")).toHaveCount(1);
  await map.click({ position: { x: 108, y: 140 } });
  await expect(lat).not.toHaveValue(selected[0]!);
  const updated = await lat.inputValue();
  await page.getByRole("button", { name: "Update address" }).click();
  await expect(page.getByText("Address saved.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(lat).toHaveValue(updated);
  const town = page.locator('form:has(input[name="lat"]) select[name="city"]');
  await town.selectOption({
    index: (await town.evaluate((e: HTMLSelectElement) => e.selectedIndex)) === 0 ? 1 : 0,
  });
  await expect(lat).toHaveValue("");
  await expect(lng).toHaveValue("");
  await page.getByText("Sign out").click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("homepage login rejects wrong passwords, restores a session and signs out", async ({
  page,
}) => {
  test.skip(!process.env.TEST_DATABASE_URL);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const email = randomUUID() + "@example.org",
    password = randomUUID();
  await page.goto("/signup");
  await verifiedEmail(page, page.url(), email);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByLabel("Display name").fill("Test diner");
  await page.locator('select[name="diet"]').selectOption("nonveg");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("shellfish").check();
  await page.getByText("Save preferences").click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();
  const logout = page.getByRole("button", { name: "Sign out" });
  await logout.click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(randomUUID());
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await submit.click();
  await expect(page.getByText(/Email or password is incorrect/)).toBeVisible();
  expect((await page.request.get("/api/profile")).status()).toBe(401);
  await page.getByLabel("Password").fill(password);
  await submit.click();
  await expect(page).toHaveURL(/\/genie$/);
  await expect(page.getByRole("button", { name: "Find chicken biryani" })).toBeVisible();
  await page.reload();
  expect((await page.request.get("/api/profile")).status()).toBe(200);
  await page.goto("/");
  await expect(page.locator(".g-recipes").getByText("Chicken", { exact: true })).toBeVisible();
  await expectUniqueMeals(page);
  await checkCuisinePhotos(page);
  if (process.env.TEST_CHICKEN_FILMS)
    await expect(page.locator(".g-hero video")).toHaveAttribute("src", "/food/biryani.mp4");
  await expect(page.locator(".flavours")).not.toContainText("Seafood");
  await expect(page.locator(".menu-meat")).not.toContainText("Seafood");
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await logout.click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect((await page.request.get("/api/profile")).status()).toBe(401);
});

test("account pages ignore stale phone provider flags", async ({ page }) => {
  await page.route("**/api/auth/providers", (route) =>
    route.fulfill({ json: { google: true, email: true, phone: true } }),
  );
  for (const path of ["/login", "/signup"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await expect(page.getByRole("button", { name: /mobile|phone|sms/i })).toHaveCount(0);
    await page.getByRole("button", { name: "Email sign-in" }).click();
    await expect(page.getByRole("button", { name: "Send sign-in email" })).toBeVisible();
    await expect(page.locator('input[type="tel"]')).toHaveCount(0);
  }
});

async function expectUniqueMeals(page: import("@playwright/test").Page) {
  const photos = await page
    .locator(".g-feed img")
    .evaluateAll((images) => images.map((image) => image.getAttribute("src")));
  expect(new Set(photos).size).toBe(photos.length);
}

async function checkCuisinePhotos(page: import("@playwright/test").Page) {
  const panel = page.locator(".g-recipes");
  for (const [name, photo] of [
    ["Paneer", "paneer-tikka.webp"],
    ["Curry", "curry.jpg"],
    ["Chicken", "curry.jpg"],
    ["Biryani", "hero.png"],
  ] as const) {
    const choice = panel.getByRole("button", { name, exact: true });
    if (!(await choice.count())) continue;
    await choice.click();
    const image = panel.locator("img");
    await expect(image).toHaveAttribute("src", "/food/" + photo);
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
}

test("email confirmation gates signup and password recovery requires matching passwords (provider fixture)", async ({
  page,
}) => {
  const email = randomUUID() + "@example.org";
  const password = randomUUID();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.route("**/api/auth/signup", (r) =>
    r.fulfill({ status: 202, json: { verificationRequired: true } }),
  );
  await page.goto("/signup");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByLabel("Display name").fill("Test diner");
  await page.locator('select[name="diet"]').selectOption("veg");
  await button("Create account").click();
  await expect(page.getByLabel("Verification code")).toBeVisible();
  await expect(button("Sign out")).toHaveCount(0);
  await page.route("**/api/auth/forgot-password", (r) => r.fulfill({ status: 204 }));
  await page.route("**/api/auth/verify", (r) => r.fulfill({ json: { reset: true } }));
  let writes = 0;
  await page.route("**/api/auth/reset-password", (r) => {
    writes++;
    return r.fulfill({ status: 204 });
  });
  await page.goto("/login");
  await button("Forgot password?").click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await button("Send reset email").click();
  await page.getByLabel("Verification code").fill("123456");
  await button("Verify code").click();
  await page.getByLabel(/^New password/).fill(password);
  await page.getByLabel("Confirm new password").fill(randomUUID());
  await button("Save new password").click();
  await expect(page.getByText(/Passwords don’t match/)).toBeVisible();
  expect(writes).toBe(0);
  await page.getByLabel("Confirm new password").fill(password);
  await button("Save new password").click();
  await expect(page.getByText(/Password changed/)).toBeVisible();
  expect(writes).toBe(1);
});
