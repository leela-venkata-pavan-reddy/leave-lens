import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const PASSWORD = process.env.SIGNIN_PASSWORD;
const CHLOE = "chloe.dubois@leavelens.example";
const BEN = "ben.turner@leavelens.example";
const DANIEL = "daniel.okafor@leavelens.example";
const MARCUS = "marcus.lee@leavelens.example";

async function signInAs(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/login", { data: { email, password: PASSWORD } });
  expect(res.ok()).toBeTruthy();
}

/** A date in November of the given year: the Monday of the first full week, plus days. */
function novemberDay(year: number, weeksAfter = 0, daysAfter = 0): string {
  const date = new Date(year, 10, 1);
  while (date.getDay() !== 1) date.setDate(date.getDate() + 1);
  date.setDate(date.getDate() + weeksAfter * 7 + daysAfter);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Requests leave as the member and approves it as the team's manager. */
async function createApprovedLeave(page: Page, member: string, manager: string, note: string, start: string, end: string) {
  await signInAs(page.request, member);
  const createRes = await page.request.post("/api/requests", {
    data: { leaveType: "annual", startDate: start, endDate: end, note },
  });
  expect(createRes.ok()).toBeTruthy();

  await signInAs(page.request, manager);
  await page.goto("/approvals");
  const row = page.getByRole("row").filter({ hasText: note });
  await row.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(row).toHaveCount(0);
}

function monthName(monthIndex: number): string {
  return new Date(2000, monthIndex, 1).toLocaleDateString("en-US", { month: "long" });
}

/** The calendar heading for a month, e.g. "November 2027". */
function monthHeading(monthIndex: number): RegExp {
  return new RegExp(`^${monthName(monthIndex)} \\d{4}$`);
}

/** Moves the calendar from the current month to the given year and month index (0 = January). */
async function goToMonth(page: Page, year: number, monthIndex: number) {
  const now = new Date();
  const steps = year * 12 + monthIndex - (now.getFullYear() * 12 + now.getMonth());
  const button = steps >= 0 ? "Next month" : "Previous month";
  for (let i = 0; i < Math.abs(steps); i++) {
    await page.getByRole("button", { name: button }).click();
  }
  await expect(page.getByRole("heading", { name: monthHeading(monthIndex) })).toBeVisible();
}

test("the calendar shows the current month with approved leave as a bar [R7.1]", async ({ page }) => {
  await page.goto("/");
  const year = await page.evaluate(() => new Date().getFullYear());
  await createApprovedLeave(page, CHLOE, DANIEL, "Calendar bar", novemberDay(year), novemberDay(year, 0, 1));

  await signInAs(page.request, MARCUS);
  await page.goto("/calendar");
  await expect(page.getByRole("heading", { name: monthHeading(new Date().getMonth()) })).toBeVisible();
  await goToMonth(page, year, 10);
  await expect(page.getByRole("button", { name: "Chloe Dubois" })).toBeVisible();
});

test("the previous and next month buttons show that month [R7.2]", async ({ page }) => {
  await signInAs(page.request, MARCUS);
  await page.goto("/calendar");
  const current = new Date().getMonth();
  const next = (current + 1) % 12;
  const previous = (current + 11) % 12;

  await page.getByRole("button", { name: "Next month" }).click();
  await expect(page.getByRole("heading", { name: monthHeading(next) })).toBeVisible();

  await page.getByRole("button", { name: "Previous month" }).click();
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(page.getByRole("heading", { name: monthHeading(previous) })).toBeVisible();
});

test("clicking a leave bar shows the member, type and dates [R7.3]", async ({ page }) => {
  await page.goto("/");
  const year = await page.evaluate(() => new Date().getFullYear());
  await createApprovedLeave(page, BEN, DANIEL, "Dialog bar", novemberDay(year, 2), novemberDay(year, 2, 1));

  await signInAs(page.request, MARCUS);
  await page.goto("/calendar");
  await goToMonth(page, year, 10);

  await page.getByRole("button", { name: "Ben Turner" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Ben Turner", { exact: true })).toBeVisible();
  await expect(dialog).toContainText("Annual leave");
  await expect(dialog).toContainText("Design team");
});

test("a month with no approved leave says so [R7.4]", async ({ page }) => {
  await signInAs(page.request, MARCUS);
  await page.goto("/calendar");
  const year = await page.evaluate(() => new Date().getFullYear());
  await goToMonth(page, year, 8);

  await expect(page.getByText("No leave this month")).toBeVisible();
});
