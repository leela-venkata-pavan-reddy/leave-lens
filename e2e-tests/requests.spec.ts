import { test, expect, type Page } from "@playwright/test";

const MARCUS_EMAIL = "marcus.lee@leavelens.example";
const PRIYA_EMAIL = "priya.shah@leavelens.example";
const SAMPLE_PASSWORD = process.env.SIGNIN_PASSWORD;
const YEAR = new Date().getFullYear();

async function signIn(page: Page, email: string, welcome: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(SAMPLE_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: `Welcome, ${welcome}` })).toBeVisible();
}

async function openMyRequests(page: Page) {
  await page.getByRole("link", { name: "My requests" }).click();
  await expect(page.getByRole("heading", { name: "My requests" })).toBeVisible();
}

async function submitRequest(page: Page, start: string, end: string, note: string) {
  await page.getByRole("button", { name: "Request leave" }).first().click();
  await page.getByLabel("Start date").fill(start);
  await page.getByLabel("End date").fill(end);
  await page.getByLabel("Note (optional)").fill(note);
  await page.getByRole("button", { name: "Submit request" }).click();
}

async function annualRemaining(page: Page): Promise<number> {
  const res = await page.request.get("/api/balances");
  const { balances } = (await res.json()) as { balances: { leaveType: string; remaining: number }[] };
  return balances.find((b) => b.leaveType === "annual")!.remaining;
}

test("a valid leave request is added to My Requests as Pending [R3.1]", async ({ page }) => {
  await signIn(page, MARCUS_EMAIL, "Marcus");
  await openMyRequests(page);

  await submitRequest(page, `${YEAR}-11-10`, `${YEAR}-11-14`, "Autumn break");

  const row = page.getByRole("row").filter({ hasText: "Autumn break" });
  await expect(row).toBeVisible();
  await expect(row.getByText("Pending", { exact: true })).toBeVisible();
});

test("an end date before the start date is refused [R3.2]", async ({ page }) => {
  await signIn(page, MARCUS_EMAIL, "Marcus");
  await openMyRequests(page);

  await submitRequest(page, `${YEAR}-11-14`, `${YEAR}-11-10`, "Backwards");

  await expect(page.getByRole("alert")).toHaveText("End date must be on or after start date");
});

test("a request larger than the remaining balance is refused [R3.3]", async ({ page }) => {
  await signIn(page, MARCUS_EMAIL, "Marcus");
  await openMyRequests(page);

  await submitRequest(page, `${YEAR}-12-01`, `${YEAR}-12-31`, "Too long");

  await expect(page.getByRole("alert")).toHaveText("Not enough leave balance");
});

test("a request overlapping a pending request is refused [R3.4]", async ({ page }) => {
  await signIn(page, MARCUS_EMAIL, "Marcus");
  await openMyRequests(page);

  // Marcus already has a pending annual request from 18 to 29 August.
  await submitRequest(page, `${YEAR}-08-20`, `${YEAR}-08-21`, "Clashing");

  await expect(page.getByRole("alert")).toContainText("overlap");
});

test("My Requests lists type, dates, days and status, newest first [R4.1]", async ({ page }) => {
  await signIn(page, MARCUS_EMAIL, "Marcus");
  await openMyRequests(page);

  await submitRequest(page, `${YEAR}-10-05`, `${YEAR}-10-09`, "Newest entry");
  const rows = page.getByRole("row");
  await expect(rows.nth(1)).toContainText("Newest entry");
  await expect(rows.nth(1)).toContainText("Annual leave");
  await expect(rows.nth(1)).toContainText("5 days");
  await expect(rows.nth(1)).toContainText("Pending");
});

test("a status filter shows only requests with that status [R4.2]", async ({ page }) => {
  await signIn(page, MARCUS_EMAIL, "Marcus");
  await openMyRequests(page);

  await page.getByLabel("Filter by status").click();
  await page.getByRole("option", { name: "Approved" }).click();

  await expect(page.getByRole("row").filter({ hasText: "Family visit" })).toBeVisible();
  await expect(page.getByText("Pending", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Cancelled", { exact: true })).toHaveCount(0);
});

test("a member with no requests sees an empty state with a request button [R4.3]", async ({ page }) => {
  await signIn(page, PRIYA_EMAIL, "Priya");
  await openMyRequests(page);

  await expect(page.getByText("No leave requests yet")).toBeVisible();
  // The empty state's button comes after the header's "Request leave" button.
  await expect(page.getByRole("button", { name: "Request leave" }).last()).toBeVisible();
});

test("cancelling a pending request sets it to Cancelled [R5.1]", async ({ page }) => {
  await signIn(page, MARCUS_EMAIL, "Marcus");
  await openMyRequests(page);

  const row = page.getByRole("row").filter({ hasText: "Summer trip" });
  await row.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Cancel request" }).click();

  await expect(row.getByText("Cancelled", { exact: true })).toBeVisible();
});

test("a request that is not pending has no Cancel button [R5.2]", async ({ page }) => {
  await signIn(page, MARCUS_EMAIL, "Marcus");
  await openMyRequests(page);

  const approvedRow = page.getByRole("row").filter({ hasText: "Family visit" });
  await expect(approvedRow.getByText("Approved", { exact: true })).toBeVisible();
  await expect(approvedRow.getByRole("button", { name: "Cancel", exact: true })).toHaveCount(0);
});

test("cancelling a request leaves the balance unchanged [R5.3]", async ({ page }) => {
  await signIn(page, MARCUS_EMAIL, "Marcus");
  await openMyRequests(page);
  await submitRequest(page, `${YEAR}-10-19`, `${YEAR}-10-23`, "Balance check");
  const row = page.getByRole("row").filter({ hasText: "Balance check" });
  await expect(row.getByText("Pending", { exact: true })).toBeVisible();
  const before = await annualRemaining(page);

  await row.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Cancel request" }).click();
  await expect(row.getByText("Cancelled", { exact: true })).toBeVisible();

  expect(await annualRemaining(page)).toBe(before);
});
