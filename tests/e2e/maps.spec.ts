import { test, expect } from "@playwright/test";
test("Explore uses catalogue pins, distance sorting and directions", async ({ page, context }) => {
  test.skip(!process.env.TEST_DATASET);
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 13.04221, longitude: 77.61355 });
  await page.goto("/explore");
  await page.getByLabel("City", { exact: true }).selectOption("Bengaluru");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByLabel("Sort", { exact: true })).toHaveValue("distance");
  await expect(page.locator(".venue").first()).toContainText("Chaat Hub 1");
  await expect(page.locator(".venue").first()).toContainText("0.0 km");
  await page.getByLabel("Nearby radius").selectOption("2");
  await page.getByRole("button", { name: "Show map" }).click();
  const map = page.getByRole("region", { name: "Restaurant map" });
  await expect(map.locator(".leaflet-control-attribution")).toContainText("OpenStreetMap");
  const pin = map.locator('[title="Chaat Hub 1"]');
  await expect(pin).toBeVisible();
  await pin.click();
  await expect(map.getByRole("link", { name: /Directions/ })).toHaveAttribute(
    "href",
    /13.04221%2C77.61355/,
  );
  await map.getByRole("link", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chaat Hub 1" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Directions/ })).toHaveAttribute(
    "href",
    /13.04221%2C77.61355/,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
