import { Client } from "pg";
import { test, expect } from "@playwright/test";

import { SAMPLE_PASSWORD } from "../server/db/seed";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local here; DATABASE_URL must already be in the environment.
}

const SAMPLE_EMAIL = "marcus.lee@leavelens.example";

test("a correct sign-in opens the dashboard [R1.1]", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(SAMPLE_EMAIL);
  await page.getByLabel("Password").fill(SAMPLE_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByRole("heading", { name: "Welcome, Marcus" })).toBeVisible();
});

test("a wrong password is refused and the person stays on sign-in [R1.2]", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(SAMPLE_EMAIL);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("alert")).toHaveText("Email or password is incorrect");
  await expect(page).toHaveURL("/login");
});

test("signing out ends the session and shows sign-in [R1.3]", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(SAMPLE_EMAIL);
  await page.getByLabel("Password").fill(SAMPLE_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Marcus" })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("heading", { name: "Sign in to LeaveLens" })).toBeVisible();

  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});

test("the sample data has 8 or more members in 2 teams, each with balances and requests [R8.1]", async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const count = async (sql: string) => Number((await client.query(sql)).rows[0].n);

  expect(await count("SELECT COUNT(*) AS n FROM users")).toBeGreaterThanOrEqual(8);
  expect(await count("SELECT COUNT(DISTINCT team_id) AS n FROM users")).toBe(2);
  expect(
    await count("SELECT COUNT(*) AS n FROM users u WHERE NOT EXISTS (SELECT 1 FROM balances b WHERE b.user_id = u.id)"),
  ).toBe(0);
  expect(await count("SELECT COUNT(DISTINCT user_id) AS n FROM leave_requests")).toBeGreaterThan(0);
  await client.end();
});

test("the sample data is loaded once, so people can sign in with it on first run [R8.2]", async ({ page }) => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const teams = Number((await client.query("SELECT COUNT(*) AS n FROM teams")).rows[0].n);
  const duplicates = Number(
    (await client.query("SELECT COUNT(*) - COUNT(DISTINCT email) AS n FROM users")).rows[0].n,
  );
  await client.end();
  expect(teams).toBe(2);
  expect(duplicates).toBe(0);

  await page.goto("/login");
  await page.getByLabel("Email").fill(SAMPLE_EMAIL);
  await page.getByLabel("Password").fill(SAMPLE_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Marcus" })).toBeVisible();
});
