import { expect, test } from "@playwright/test";
test("supports category discovery without WebGL and keeps menu search accessible", async ({
  page,
}) => {
  test.skip(!process.env.TEST_DATASET);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".plinth .poster, .ember.loaded canvas")).toBeVisible();
  await expect(page.locator(".visual canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Desserts", exact: true }).click();
  await page.getByRole("link", { name: "Explore Desserts" }).click();
  await expect(page.getByRole("searchbox", { name: "Search menu" })).toHaveValue("Desserts");
  await expect(page.locator(".venue").first()).toContainText("Desserts");
  await page.locator(".venue").first().click();
  await page.getByRole("searchbox", { name: "Search this menu" }).fill("unavailable xyz");
  await expect(page.getByText("No eligible dishes match.", { exact: false })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search this menu" }).clear();
  await expect(page.locator(".dishCard").first()).toBeVisible();
});

test("keeps the sticky illustration inside the ingredient story", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const story = page.locator("#journey");
  await expect(story).toHaveCSS("overflow", "clip");
  await page.locator("#journey + section").evaluate((node) =>
    window.scrollTo({
      top: Math.ceil(node.getBoundingClientRect().top + window.scrollY) + 1,
      behavior: "instant",
    }),
  );
  await expect(page.getByRole("button", { name: "Desserts", exact: true })).toBeInViewport();
  await expect(page.locator(".plinth .visual, .ember canvas")).not.toBeInViewport();
});

test("burger film scrubs forward and back without submitting an order", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  test.skip((await page.locator(".ember").count()) === 0, "Optional local film assets absent");
  await expect(page.locator(".ember.loaded canvas")).toBeVisible();
  await page.getByRole("button", { name: "The build", exact: true }).click();
  const label = page.getByText("Double smash", { exact: true });
  await expect(label).toHaveCSS("opacity", "1");
  await expect(page.getByText("Flavour in every layer.")).toBeInViewport();
  await page.getByRole("button", { name: "The line-up" }).click();
  await expect(page.locator(".plate")).toHaveCSS("opacity", "1");
  await expect(page.getByRole("link", { name: "See the menu" })).toHaveAttribute(
    "href",
    "/explore?q=Burger",
  );
  await page.getByRole("button", { name: "The burger", exact: true }).click();
  await expect(page.locator(".introFilm")).toHaveCSS("opacity", "1");
  await expect(page.locator(".plate")).toHaveCSS("opacity", "0");
});
