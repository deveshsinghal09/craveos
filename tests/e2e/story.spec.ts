import { expect, test } from "@playwright/test";
test("supports category discovery without WebGL and keeps menu search accessible", async ({
  page,
}) => {
  test.skip(!process.env.TEST_DATASET);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".platter img")).toBeVisible();
  await expect(page.locator(".visual canvas")).toHaveCount(0);
  await page.locator(".flavours").getByRole("button", { name: "Desserts", exact: true }).click();
  await page.getByRole("link", { name: "Explore Desserts", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search menu" })).toHaveValue("Desserts");
  await expect(page.locator(".venue").first()).toContainText("Desserts");
  await page.locator(".venue").first().click();
  await page.getByRole("searchbox", { name: "Search this menu" }).fill("unavailable xyz");
  await expect(page.getByText("No dishes found.", { exact: false })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search this menu" }).clear();
  await expect(page.locator(".dishCard").first()).toBeVisible();
});

test("the retired food story has no page or navigation link", async ({ page }) => {
  expect((await page.goto("/story"))?.status()).toBe(404);
  await page.goto("/");
  await expect(page.locator('a[href="/story"]')).toHaveCount(0);
  await expect(page.getByText("Our food story", { exact: true })).toHaveCount(0);
});

test("storefront links and draggable plate work with motion disabled", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.locator("header.g-top").getByRole("link", { name: "Cart", exact: true }),
  ).toHaveAttribute("href", "/cart");
  const plate = page.locator(".platter");
  await plate.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const image = plate.locator("img");
  await expect(image).toHaveAttribute("src", /hero.png/);
  const rect = await plate.boundingBox();
  if (!rect) throw Error("Missing dish selector");
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 68, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("link", { name: "Explore Paneer", exact: true })).toHaveAttribute(
    "href",
    "/explore?q=Paneer",
  );
  await expect(image).toHaveAttribute("src", "/food/paneer.webp");
  await expect(image).toHaveJSProperty("complete", true);
  await page.getByRole("button", { name: "Previous category" }).click();
  await expect(
    page.locator(".flavours").getByRole("button", { name: "Biryani", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("changing the category wakes the idle 3D plate", async ({ page }) => {
  await page.goto("/");
  const webgl = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
  test.skip(!webgl, "WebGL unavailable, static photo fallback tested separately");
  const wheel = page.locator(".platter .wheel");
  await wheel.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(wheel).toHaveClass(/rendered/, { timeout: 15000 });
  const clip = wheel.locator("canvas");
  const before = await clip.screenshot();
  await page.getByRole("button", { name: "Next category" }).click();
  await expect(page.getByRole("link", { name: "Explore Paneer", exact: true })).toBeVisible();
  await expect
    .poll(async () => (await clip.screenshot()).equals(before), { timeout: 9000 })
    .toBe(false);
});
