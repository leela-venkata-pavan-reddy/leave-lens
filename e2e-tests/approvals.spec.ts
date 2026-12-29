import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const PASSWORD = process.env.SIGNIN_PASSWORD;
const PRIYA = "priya.shah@leavelens.example";
const MARCUS = "marcus.lee@leavelens.example";
const OMAR = "omar.haddad@leavelens.example";
const LENA = "lena.fischer@leavelens.example";
const HANNAH = "hannah.brooks@leavelens.example";

async function signInAs(request: APIRequestContext, email: string) {
  const res = await request.post("/api/auth/login", { data: { email, password: PASSWORD } });
  expect(res.ok()).toBeTruthy();
}

/** A date in November this year: the Monday of the first full week, plus weeks and days. No sample request falls then. */
function novemberDay(weeksAfter = 0, daysAfter = 0): string {
  const date = new Date(new Date().getFullYear(), 10, 1);
  while (date.getDay() !== 1) date.setDate(date.getDate() + 1);
  date.setDate(date.getDate() + weeksAfter * 7 + daysAfter);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function createRequest(request: APIRequestContext, start: string, end: string, note: string) {
  const res = await request.post("/api/requests", {
    data: { leaveType: "annual", startDate: start, endDate: end, note },
  });
  expect(res.ok()).toBeTruthy();
}

async function balancesJson(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/balances");
  return JSON.stringify(await res.json());
}

async function annualRemaining(request: APIRequestContext): Promise<number> {
  const res = await request.get("/api/balances");
  const { balances } = (await res.json()) as { balances: { leaveType: string; remaining: number }[] };
  return balances.find((b) => b.leaveType === "annual")!.remaining;
}

async function openApprovals(page: Page) {
  await page.goto("/approvals");
  await expect(page.getByRole("heading", { name: "Approvals" })).toBeVisible();
}

test("a manager approves a pending request and its days are deducted [R6.1]", async ({ page }) => {
  await signInAs(page.request, OMAR);
  const note = "Approve me omar";
  await createRequest(page.request, novemberDay(6), novemberDay(6, 1), note);
  const before = await annualRemaining(page.request);

  await signInAs(page.request, PRIYA);
  await openApprovals(page);
  const row = page.getByRole("row").filter({ hasText: note });
  await row.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(row).toHaveCount(0);

  await signInAs(page.request, OMAR);
  expect(await annualRemaining(page.request)).toBe(before - 2);
});

test("a manager declines a request with a reason and the balance is unchanged [R6.2]", async ({ page }) => {
  await signInAs(page.request, LENA);
  const note = "Decline me lena";
  await createRequest(page.request, novemberDay(8), novemberDay(8, 1), note);
  const balancesBefore = await balancesJson(page.request);

  await signInAs(page.request, PRIYA);
  await openApprovals(page);
  const row = page.getByRole("row").filter({ hasText: note });
  await row.getByRole("button", { name: "Decline", exact: true }).click();
  await page.getByLabel("Reason (optional)").fill("Team is short that week");
  await page.getByRole("button", { name: "Decline request" }).click();
  await expect(row).toHaveCount(0);

  await signInAs(page.request, LENA);
  expect(await balancesJson(page.request)).toBe(balancesBefore);
  await page.goto("/requests");
  const memberRow = page.getByRole("row").filter({ hasText: note });
  await expect(memberRow.getByText("Declined", { exact: true })).toBeVisible();
});

test("a member is refused the approval queue and approval requests [R6.3]", async ({ page }) => {
  await signInAs(page.request, MARCUS);
  await page.goto("/approvals");

  await expect(page.getByText("Only managers can review leave requests.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Approvals" })).toHaveCount(0);
  await expect(page.getByRole("row")).toHaveCount(0);

  const approve = await page.request.post("/api/approvals/1/decide", {
    data: { action: "approve" },
  });
  expect(approve.status()).toBe(403);
  const list = await page.request.get("/api/approvals");
  expect(list.status()).toBe(403);
});

test("approval is refused when the balance would go negative [R6.4]", async ({ page }) => {
  await signInAs(page.request, HANNAH);
  const first = "Too big first";
  const second = "Too big second";
  await createRequest(page.request, novemberDay(0), novemberDay(1, 4), first);
  await createRequest(page.request, novemberDay(2), novemberDay(3, 4), second);

  await signInAs(page.request, PRIYA);
  await openApprovals(page);
  await page.getByRole("row").filter({ hasText: first }).getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: first })).toHaveCount(0);

  const secondRow = page.getByRole("row").filter({ hasText: second });
  await secondRow.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Balance too low to approve");
  await expect(secondRow).toBeVisible();
});
