import { expect, test } from "@playwright/test";

test("the group invitation page keeps the tiffin accessible with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const images: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/food/tiffin")) images.push(new URL(req.url()).pathname);
  });
  await page.goto("/together");
  await expect(page.getByRole("heading", { name: "Crave Together" })).toBeVisible();
  const frame = page.locator(".tiffin-frame");
  await expect(frame).toBeVisible();
  if (!process.env.TEST_TIFFIN && !(await frame.locator("img").count())) {
    await expect(frame.locator("svg.inkDrawing")).toBeVisible();
    return;
  }
  const image = frame.locator("img");
  await expect(image).toHaveJSProperty("src", new URL("/food/tiffin-open.jpg", page.url()).href);
  expect(images).not.toContain("/food/tiffin.gif");
  await frame.getByRole("button", { name: "Play tiffin animation" }).click();
  await expect(image).toHaveJSProperty("src", new URL("/food/tiffin.gif", page.url()).href);
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await frame.getByRole("button", { name: "Stop tiffin animation" }).click();
  await expect(image).toHaveJSProperty("src", new URL("/food/tiffin-open.jpg", page.url()).href);
  await expect(page.getByRole("link", { name: "Sign in to order" })).toHaveAttribute(
    "href",
    "/login",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
test("tiffin starts with motion enabled and honours a preference change", async ({ page }) => {
  test.skip(!process.env.TEST_TIFFIN, "Requires local tiffin media");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/together");
  await expect(page.locator(".tiffin-frame img")).toHaveJSProperty(
    "src",
    new URL("/food/tiffin.gif", page.url()).href,
  );
  const gif = page.locator(".tiffin-frame img");
  await gif.evaluate((el: HTMLImageElement) => el.decode());
  const first = await gif.screenshot();
  await expect.poll(async () => !(await gif.screenshot()).equals(first)).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".tiffin-frame img")).toHaveJSProperty(
    "src",
    new URL("/food/tiffin-open.jpg", page.url()).href,
  );
});
