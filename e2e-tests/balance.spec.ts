import { test, expect, type Page } from "@playwright/test";

const SAMPLE_EMAIL = "marcus.lee@leavelens.example";
const SAMPLE_PASSWORD = process.env.SIGNIN_PASSWORD;

async function signInAsMarcus(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(SAMPLE_EMAIL);
  await page.getByLabel("Password").fill(SAMPLE_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Marcus" })).toBeVisible();
}

test("the dashboard shows remaining days for annual, sick and personal leave [R2.1]", async ({ page }) => {
  await signInAsMarcus(page);

  await expect(page.getByText("Annual leave", { exact: true })).toBeVisible();
  await expect(page.getByText("Sick leave", { exact: true })).toBeVisible();
  await expect(page.getByText("Personal days", { exact: true })).toBeVisible();

  const res = await page.request.get("/api/balances");
  const { balances } = (await res.json()) as { balances: { leaveType: string; remaining: number }[] };
  const labels: Record<string, string> = { annual: "Annual leave", sick: "Sick leave", personal: "Personal days" };
  for (const balance of balances) {
    const card = page.getByText(labels[balance.leaveType], { exact: true }).locator("..");
    await expect(card.getByText(`${balance.remaining} ${balance.remaining === 1 ? "day" : "days"}`, { exact: true })).toBeVisible();
  }
});

test("a zero balance is shown as 0 days remaining [R2.2]", async ({ page }) => {
  await page.context().route("**/api/balances", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        year: new Date().getFullYear(),
        balances: [
          { leaveType: "annual", entitlement: 20, used: 20, remaining: 0 },
          { leaveType: "sick", entitlement: 10, used: 0, remaining: 10 },
          { leaveType: "personal", entitlement: 3, used: 0, remaining: 3 },
        ],
      }),
    }),
  );
  await signInAsMarcus(page);

  const annualCard = page.getByText("Annual leave", { exact: true }).locator("..");
  await expect(annualCard.getByText("0 days", { exact: true })).toBeVisible();
});
