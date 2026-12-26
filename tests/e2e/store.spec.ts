import { expect, test } from "@playwright/test";
test.skip(!process.env.GRAZA_LOCAL_TEST, "Needs local Graza media and preview build");

test("local storefront keeps browsing separate from accounts and payments", async ({ page }) => {
  const unexpected: string[] = [];
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (
      (url.origin !== new URL(page.url()).origin && !req.isNavigationRequest()) ||
      url.pathname.startsWith("/api/") ||
      req.method() !== "GET"
    )
      unexpected.push(url.pathname);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("Extra Virgin Olive Oil makes everything better.");
  await expect(page.locator(".g-hero a").first()).toHaveAttribute(
    "href",
    "https://www.graza.co/collections/all",
  );
  await expect(page.locator("form")).toHaveCount(0);
  const hero = page.locator("video").first();
  await expect.poll(() => hero.evaluate((e: HTMLVideoElement) => e.paused)).toBe(true);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Play animations").click();
  await expect.poll(() => hero.evaluate((e: HTMLVideoElement) => e.currentTime)).toBeGreaterThan(0);
  await button("Pause animations").click();
  await expect.poll(() => hero.evaluate((e: HTMLVideoElement) => e.paused)).toBe(true);
  const dialog = page.getByRole("dialog");
  if (await button("Menu").isVisible()) {
    await button("Menu").click();
    await expect(dialog.getByText("Shop All")).toBeVisible();
  } else {
    await button("Shop").hover();
    await expect(page.locator("#g-aisles a")).toHaveCount(13);
    await expect(page.locator("#g-aisles")).toBeVisible();
    await button("Shop").focus();
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("#g-aisles")).toBeHidden();
  await button("Search").click();
  await dialog.getByRole("searchbox").fill("Drizzle");
  await expect(dialog.locator("a")).toHaveAttribute(
    "href",
    "https://www.graza.co/products/drizzle",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await button("Cart").click();
  await expect(dialog.getByText("View cart on Graza")).toHaveAttribute(
    "href",
    "https://www.graza.co/cart",
  );
  await button("Close").click();
  await expect(dialog).toBeHidden();
  expect(unexpected).toEqual([]);
});

test("feature, recipe, and facts controls change the rendered content", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [section, button] of [
    [".g-feature h2", "Next feature"],
    [".g-facts p", "Next fact"],
    [".g-recipes p", "Fry"],
  ] as const) {
    const target = page.locator(section);
    const original = await target.innerText();
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(target).not.toHaveText(original);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await page.locator("footer").scrollIntoViewIfNeeded();
  await expect(page.locator("footer .g-logo")).toBeVisible();
});
