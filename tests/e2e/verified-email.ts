import type { Page } from "@playwright/test";
import { connectDatabase } from "../../packages/database/src";
import { randomBytes, createHash } from "node:crypto";

// Stand in for the inbox only in browser tests that need an existing verified email.
export async function verifiedEmail(page: Page, url: string, email: string) {
  const db = connectDatabase(process.env.TEST_DATABASE_URL!, () => {});
  const value = randomBytes(32).toString("base64url");
  try {
    await db.pool.query("INSERT INTO signup_proofs(digest,email) VALUES($1,$2)", [
      createHash("sha256").update(value).digest(),
      email,
    ]);
    await page
      .context()
      .addCookies([
        { name: "craveos-registration", value, url, httpOnly: true, sameSite: "Strict" },
      ]);
  } finally {
    await db.pool.end();
  }
}
