import { test, expect, type Page } from "@playwright/test";

const PASSWORD = process.env.LEAVE_TEST_PASSWORD ?? "";

async function signInAs(page: Page, email: string) {
  const res = await page.request.post("/api/auth/login", { data: { email, password: PASSWORD } });
  expect(res.ok()).toBeTruthy();
}

/** The first Monday of November this year, as YYYY-MM-DD. Balances exist for this year and no sample request falls then. */
function novemberMonday(): string {
  const date = new Date(new Date().getFullYear(), 10, 1);
  while (date.getDay() !== 1) date.setDate(date.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

test("a member cancels a pending request [R5.1]", async ({ page }) => {
  await signInAs(page, "marcus.lee@leavelens.example");
  await page.goto("/requests");
  const row = page.getByRole("row").filter({ hasText: "Summer trip" });
  await row.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Cancel request" }).click();
  await expect(row.getByText("Cancelled")).toBeVisible();
});

test("a member submits a leave request that shows as pending [R3.1]", async ({ page }) => {
  await signInAs(page, "marcus.lee@leavelens.example");
  await page.goto("/requests");
  await page.getByRole("button", { name: "Request leave" }).first().click();
  const day = novemberMonday();
  await page.getByLabel("Start date").fill(day);
  await page.getByLabel("End date").fill(day);
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Pending" }).first()).toBeVisible();
});

test("a manager approves a pending request from the team [R6.1]", async ({ page }) => {
  await signInAs(page, "priya.shah@leavelens.example");
  await page.goto("/approvals");
  const row = page.getByRole("row").filter({ hasText: "Lena Fischer" });
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(row).toHaveCount(0);
});
