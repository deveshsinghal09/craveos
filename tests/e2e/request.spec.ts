import { test, expect } from "@playwright/test";
test("edits and copies a draft without placing an order", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByLabel("Dish or cuisine").fill("masala dosa");
  await page.getByRole("button", { name: "Vegan" }).click();
  await page.getByRole("button", { name: "₹200" }).click();
  await page.getByRole("button", { name: "Copy request" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "Find me masala dosa. It must be Vegan. Spice level: Medium. Keep the total within ₹200, including fees. Ask me before placing any order.",
  );
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByLabel("Dish or cuisine")).toHaveValue("");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
