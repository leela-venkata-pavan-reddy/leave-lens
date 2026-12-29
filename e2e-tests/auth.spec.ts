import { DatabaseSync } from "node:sqlite";
import { test, expect } from "@playwright/test";

const SAMPLE_EMAIL = "marcus.lee@leavelens.example";
const SAMPLE_PASSWORD = process.env.SIGNIN_PASSWORD;
const TEST_DB = process.env.BOLT_DATABASE_FILE ?? "./data.test.db";

test("a correct sign-in opens the dashboard [R1.1]", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(SAMPLE_EMAIL);
  await page.getByLabel("Password").fill(SAMPLE_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL("/");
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
  const db = new DatabaseSync(TEST_DB);
  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;

  expect(count("SELECT COUNT(*) AS n FROM users")).toBeGreaterThanOrEqual(8);
  expect(count("SELECT COUNT(DISTINCT team_id) AS n FROM users")).toBe(2);
  expect(
    count("SELECT COUNT(*) AS n FROM users u WHERE NOT EXISTS (SELECT 1 FROM balances b WHERE b.user_id = u.id)"),
  ).toBe(0);
  expect(count("SELECT COUNT(DISTINCT user_id) AS n FROM leave_requests")).toBeGreaterThan(0);
  db.close();
});

test("the sample data is loaded once, so people can sign in with it on first run [R8.2]", async ({ page }) => {
  const db = new DatabaseSync(TEST_DB);
  const teams = (db.prepare("SELECT COUNT(*) AS n FROM teams").get() as { n: number }).n;
  const duplicates = (db.prepare("SELECT COUNT(*) - COUNT(DISTINCT email) AS n FROM users").get() as { n: number }).n;
  db.close();
  expect(teams).toBe(2);
  expect(duplicates).toBe(0);

  await page.goto("/login");
  await page.getByLabel("Email").fill(SAMPLE_EMAIL);
  await page.getByLabel("Password").fill(SAMPLE_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Marcus" })).toBeVisible();
});
