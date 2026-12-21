import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("registers, saves preferences and signs out", async ({ page }) => {
  test.skip(!process.env.TEST_DATABASE_URL);
  await page.goto("/account");
  await page.getByText("Create an account").click();
  await page.getByLabel("Email").fill(randomUUID() + "@example.org");
  await page.getByLabel("Password").fill(randomUUID());
  await page.getByLabel("Display name").fill("Test diner");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Default budget").fill("500");
  await page.getByLabel("peanut").check();
  await page.getByText("Save preferences").click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Default budget")).toHaveValue("500");
  await page.getByText("Sign out").click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
