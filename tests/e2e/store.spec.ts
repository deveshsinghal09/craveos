import { expect, test } from "@playwright/test";

test("CraveOS browsing, motion and cart keep the storefront inside the app", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".g-hero h1")).toContainText("Your cravings.");
  await expect(page.locator(".g-hero a").first()).toHaveAttribute("href", "/genie");
  await expect(page.locator("body")).not.toContainText(/graza|olive oil/i);
  await expect(page.locator('a[href*="graza.co"]')).toHaveCount(0);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Play animations").click();
  await expect(page.locator(".storefront")).toHaveAttribute("data-moving", "true");
  await button("Pause animations").click();
  await expect(page.locator(".storefront")).toHaveAttribute("data-moving", "false");
  const dialog = page.getByRole("dialog");
  if (await button("Open navigation").isVisible()) {
    await button("Open navigation").click();
    await expect(dialog.getByText("All restaurants")).toBeVisible();
  } else {
    await button("Explore").hover();
    await expect(page.locator("#g-aisles")).toBeVisible();
    await button("Explore").focus();
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("#g-aisles")).toBeHidden();
  await page.getByRole("link", { name: "Cart", exact: true }).click();
  await expect(dialog.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  await button("Close").click();
  await expect(dialog).toBeHidden();
  await button("Search").click();
  await dialog.getByRole("searchbox").fill("Dosa");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await button("Search").click();
  await dialog.getByRole("searchbox").fill("Dosa");
  await button("Search menus").click();
  await expect(page.getByRole("searchbox", { name: "Search menu" })).toHaveValue("Dosa");
  await expect(page).toHaveURL(/explore\?q=Dosa/);
});
test("feature, food categories and tips respond to navigation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [section, button] of [
    [".g-feature h2", "Next feature"],
    [".g-facts p", "Next fact"],
    [".g-recipes p", "Noodles"],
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

test("food hero keeps a visible poster without CSS animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.addStyleTag({ content: "* { animation: none !important }" });
  const poster = page.locator(".food-reel img").first();
  if (await poster.count()) {
    await poster.evaluate((image: HTMLImageElement) => image.decode());
    await expect(poster).toHaveCSS("opacity", "1");
  } else {
    await expect(page.locator(".g-hero video")).toHaveAttribute("poster", "/food/dosa.jpg");
  }
});
