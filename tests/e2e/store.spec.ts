import { expect, test, type Locator } from "@playwright/test";

test("CraveOS browsing, motion and cart keep the storefront inside the app", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".g-hero h1")).toContainText("Your cravings.");
  await expect(page.locator(".g-hero a").first()).toHaveAttribute("href", "/genie");
  await expect(page.locator("body")).not.toContainText(/graza|olive oil/i);
  await expect(page.locator('a[href*="graza.co"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: /play animations|pause animations/i })).toHaveCount(
    0,
  );
  await expect(page.locator(".storefront")).not.toContainText(
    /simulated delivery|illustrative photography/i,
  );
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator(".storefront")).toHaveAttribute("data-moving", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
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
    await expect(page.locator(".g-hero > video")).toHaveAttribute(
      "poster",
      /^\/food\/(craveos-poster|burger-poster|biryani-poster|dosa-plate-poster|tikka-poster|dosa)\.jpg$/,
    );
  }
});

test("local food film plays silently, pauses offscreen and respects motion controls", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const film = page.locator(".g-hero > video");
  test.skip(!(await film.count()) && !process.env.TEST_FOOD_FILM, "Optional local film absent");
  const state = () =>
    film.evaluate((el: HTMLVideoElement) => ({
      paused: el.paused,
      muted: el.muted,
      loop: el.loop,
      time: el.currentTime,
    }));
  await expect(film).toHaveAttribute("src", "/food/craveos.mp4");
  await expect(film).toHaveJSProperty("loop", true);
  await expect.poll(state).toMatchObject({ paused: true, muted: true, time: 0 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(async () => (await state()).time).toBeGreaterThan(0.2);
  await page.locator(".g-story").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await expect.poll(async () => (await state()).paused).toBe(true);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(async () => (await state()).paused).toBe(false);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await state()).paused).toBe(true);
});

async function expectLoop(clip: Locator) {
  await expect(clip).toHaveJSProperty("loop", true);
  await clip.evaluate((video: HTMLVideoElement) => {
    video.currentTime = video.duration - 0.4;
  });
  await expect
    .poll(() =>
      clip.evaluate(
        (video: HTMLVideoElement) =>
          !video.paused && video.currentTime > 0.05 && video.currentTime < video.duration / 2,
      ),
    )
    .toBe(true);
}

test("featured burger respects motion preferences and links to the live paneer search", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#featured");
  const film = page.locator('.g-feature video[src="/food/burger.mp4"]');
  test.skip(!(await film.count()) && !process.env.TEST_BURGER_FILM, "Optional burger film absent");
  await expect(film).toHaveAttribute("src", "/food/burger.mp4");
  await expect(film).toHaveAttribute("poster", "/food/burger-poster.jpg");
  await expect(page.getByText("Illustrative burger")).toHaveCount(0);
  const state = () =>
    film.evaluate((el: HTMLVideoElement) => ({
      paused: el.paused,
      muted: el.muted,
      time: el.currentTime,
    }));
  await expect.poll(state).toMatchObject({ paused: true, muted: true, time: 0 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(async () => (await state()).time).toBeGreaterThan(0.2);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(async () => (await state()).paused).toBe(true);
  await film.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await state()).paused).toBe(false);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await state()).paused).toBe(true);
  await page.getByRole("link", { name: "Explore paneer dishes" }).click();
  await expect(page.getByRole("searchbox", { name: "Search menu" })).toHaveValue("Paneer");
});

test("dosa plate transitions from a still to a full turn and opens South Indian menus", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#featured");
  if (await page.getByRole("heading", { name: "Paneer, stacked high" }).count()) {
    await page.getByRole("button", { name: "Next feature" }).click();
  }
  if (await page.locator('video[src="/food/biryani.mp4"]').count())
    await page.getByRole("button", { name: "Next feature" }).click();
  await expect(page.getByRole("heading", { name: "The dosa spread" })).toBeVisible();
  const plate = page.locator('.g-feature video[src="/food/dosa-plate.mp4"]');
  if (!process.env.TEST_DOSA_PLATE && !(await plate.count())) {
    await expect(page.locator(".g-feature img")).toHaveAttribute("src", "/food/dosa.jpg");
    return;
  }
  await expect(plate).toHaveAttribute("poster", "/food/dosa-plate-poster.jpg");
  await expect
    .poll(() => plate.evaluate((el: HTMLVideoElement) => [el.paused, el.muted, el.currentTime]))
    .toEqual([true, true, 0]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => plate.evaluate((el: HTMLVideoElement) => el.currentTime))
    .toBeGreaterThan(0.2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => plate.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
  await expect(page.getByText("Illustrative dosa")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await page.getByRole("button", { name: "Next feature" }).click();
  const tikka = await page.locator('video[src="/food/tikka.mp4"]').count();
  if (tikka) await page.getByRole("button", { name: "Next feature" }).click();
  await expect(page.getByRole("heading", { name: "One table, one cart" })).toBeVisible();
  if (tikka) await page.getByRole("button", { name: "Previous feature" }).click();
  await page.getByRole("button", { name: "Previous feature" }).click();
  await page.getByRole("link", { name: "Explore South Indian" }).click();
  await expect(page.getByRole("searchbox", { name: "Search menu" })).toHaveValue("South Indian");
});

test("group order panel loops silently without controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const panel = page.locator(".g-trees aside");
  await panel.scrollIntoViewIfNeeded();
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS("border-top-style", "none");
  expect((await panel.boundingBox())!.width).toBeGreaterThan(page.viewportSize()!.width * 0.48);
  const clip = panel.locator("video");
  if (!process.env.TEST_TOGETHER_FILM && !(await clip.count())) {
    await expect(panel.locator("img")).toBeVisible();
    return;
  }
  await expect(clip).toHaveJSProperty("controls", false);
  await expect(clip).toHaveJSProperty("muted", true);
  await expect(clip).toHaveJSProperty("paused", true);
  await expect(panel.getByRole("button")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => clip.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0.1);
  await expectLoop(clip);
  await expect(
    page.locator(".g-trees").getByRole("link", { name: "Start a group order", exact: true }),
  ).toHaveAttribute("href", "/together");
});

test("guests can browse meat and seafood alongside vegetarian dishes", async ({ page }) => {
  test.skip(!process.env.TEST_DATASET);
  await page.goto("/explore");
  const rail = page.locator(".categoryRail");
  await expect(rail.getByText("Paneer")).toBeVisible();
  for (const name of ["Chicken", "Mutton Biryani", "Seafood"]) {
    const response = page.waitForResponse(
      (r) =>
        r.url().includes("/api/restaurants?") &&
        decodeURIComponent(r.url().replaceAll("+", " ")).includes(name),
    );
    await rail.getByRole("button", { name, exact: true }).click();
    expect((await (await response).json()).items.length).toBeGreaterThan(0);
    await expect(page.locator(".venue").first()).toBeVisible();
  }
  await page.getByLabel("Diet", { exact: true }).selectOption("veg");
  await expect(rail.getByText("Chicken")).toHaveCount(0);
  await expect(rail.getByText("Seafood")).toHaveCount(0);
});

for (const [film, term] of [
  ["biryani", "Chicken Biryani"],
  ["tikka", "Chicken"],
] as const) {
  test(film + " plays silently with no caption or controls", async ({ page }) => {
    test.skip(!process.env.TEST_CHICKEN_FILMS, "Requires both local chicken clips");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#featured");
    await expect(page.locator(".g-recipes").getByText("Chicken", { exact: true })).toBeVisible();
    const clip = page.locator('.g-feature video[src="/food/' + film + '.mp4"]');
    for (let i = 0; i < 4 && !(await clip.count()); i++)
      await page.getByRole("button", { name: "Next feature" }).click();
    await expect(clip).toBeVisible();
    await expect(page.locator('.g-feed [aria-label="Find Prawns"] img')).toHaveAttribute(
      "src",
      "/food/seafood.jpg",
    );
    const frame = await clip.boundingBox();
    expect(frame?.width).toBeCloseTo(frame!.height, 0);
    await expect(clip).toHaveJSProperty("controls", false);
    await expect(clip).toHaveJSProperty("muted", true);
    await expect(clip).toHaveJSProperty("paused", true);
    await expect(page.locator(".g-feature-art")).toHaveText("");
    await expect(page.locator(".g-feature")).not.toContainText(/illustrative/i);
    await clip.scrollIntoViewIfNeeded();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect
      .poll(() => clip.evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeGreaterThan(0.1);

    await page.locator(".g-feature .g-btn").click();
    await expect(page.getByRole("searchbox", { name: "Search menu" })).toHaveValue(term);
  });
}

{
  const selector = ".g-feature video";
  test(selector + " advances on each actual video end and returns to burger", async ({ page }) => {
    test.skip(
      !process.env.TEST_CHICKEN_FILMS ||
        !process.env.TEST_BURGER_FILM ||
        !process.env.TEST_DOSA_PLATE,
      "Requires local meal videos",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#featured");
    await expect(page.locator(".g-recipes").getByText("Chicken", { exact: true })).toBeVisible();
    const video = page.locator(selector);
    await expect(video).toHaveAttribute("src", "/food/burger.mp4");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const next of ["biryani", "dosa-plate", "tikka", "burger"]) {
      await video.scrollIntoViewIfNeeded();
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
        .toBeGreaterThan(0.05);
      await expect(video).toHaveJSProperty("loop", false);
      await expect(video).toHaveJSProperty("controls", false);
      await video.evaluate((v: HTMLVideoElement) => {
        v.currentTime = v.duration - 0.3;
      });
      await expect(video).toHaveAttribute("src", "/food/" + next + ".mp4");
    }
    await expect(video).toHaveJSProperty("paused", false);
  });
}

test("chicken specials, cuisines and flavour wheel open catalogue searches", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [dish, query] of [
    ["Chicken biryani", "Chicken Biryani"],
    ["Chicken tikka", "Chicken"],
  ] as const) {
    const href = "/explore?q=" + encodeURIComponent(query);
    await expect(page.locator(".chicken-specials a[href='" + href + "']")).toBeVisible();
    await page.locator(".g-recipes").getByRole("button", { name: dish, exact: true }).click();
    await expect(page.locator(".g-recipes > a")).toHaveAttribute("href", href);
    await page.locator(".flavours").getByRole("button", { name: dish, exact: true }).click();
    await expect(page.locator(".specials a.btn")).toHaveAttribute("href", href);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("Browse the menu shows non-veg searches on desktop and mobile", async ({ page }) => {
  await page.goto("/");
  const mobile = page.getByRole("button", { name: "Open navigation" });
  if (await mobile.isVisible()) await mobile.click();
  else await page.getByRole("button", { name: "Explore", exact: true }).click();
  const section = page.locator(".menu-meat:visible");
  await expect(section.getByText("Non-veg", { exact: true })).toBeVisible();
  for (const [label, term] of [
    ["Chicken biryani", "Chicken Biryani"],
    ["Tikka & more chicken", "Chicken"],
    ["Mutton biryani", "Mutton Biryani"],
    ["Seafood", "Seafood"],
  ] as const) {
    await expect(section.getByRole("link", { name: label })).toHaveAttribute(
      "href",
      "/explore?q=" + encodeURIComponent(term),
    );
  }
  await section.getByRole("link", { name: "Chicken biryani" }).click();
  await expect(page.getByRole("searchbox", { name: "Search menu" })).toHaveValue("Chicken Biryani");
});

test("restaurant photos follow the menu cuisine from Explore to the restaurant", async ({
  page,
}) => {
  test.skip(!process.env.TEST_DATASET);
  const seen = new Set<string>();
  for (const cuisine of [
    "Biryani",
    "Chinese",
    "Desserts",
    "Healthy",
    "North Indian",
    "Seafood",
    "South Indian",
    "Street Food",
  ]) {
    await page.goto("/explore?q=" + encodeURIComponent(cuisine));
    const card = page
      .locator(".venue")
      .filter({ has: page.getByText(cuisine, { exact: true }) })
      .first();
    await expect(card.locator(".dishPhoto small")).toHaveText(cuisine);
    const img = card.locator("img");
    const dish = await img.getAttribute("alt");
    const src = await img.getAttribute("src");
    expect(src).toMatch(/^\/food\/menu\/[a-z-]+\.jpg$/);
    await expect
      .poll(() => img.evaluate((node: HTMLImageElement) => node.naturalWidth))
      .toBeGreaterThan(0);
    for (const url of await page
      .locator(".venue img")
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("src")!)))
      seen.add(url);
    const title = await card.locator("h3").innerText();
    await card.click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(page.locator(".venueHero img")).toHaveAttribute("src", src!);
    await expect(page.locator(".dishCard h3").filter({ hasText: dish! }).first()).toBeVisible();
    await expect(page.locator(".venueHero small")).toHaveText(cuisine);
  }
  expect(seen.size).toBeGreaterThan(8);
});

test("guest weather follows city selection and handles unavailable conditions", async ({
  page,
}) => {
  await page.goto("/explore");
  const city = page.getByLabel("City", { exact: true });
  await city.selectOption("Delhi");
  const panel = page.getByRole("region", { name: "Weather and meal suggestions" });
  await expect(panel).toContainText(/Delhi · (.*°C|Weather unavailable)/);
  await expect(panel.getByRole("link", { name: "Sign in for meal picks" })).toHaveAttribute(
    "href",
    "/login",
  );
  await page.route("**/api/weather?city=Pune", (route) =>
    route.fulfill({ json: { city: "Pune", period: "lunch", weather: null } }),
  );
  await city.selectOption("Pune");
  await expect(panel).toContainText("Pune · Weather unavailable");
  await expect(panel).not.toContainText("°C");
});
