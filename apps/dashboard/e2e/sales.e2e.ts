import { expect, type Page, test } from "@playwright/test";

/** 期待する値は、dbt の seed(dbt/seeds/e2e_dashboard/daily_sales.csv)の行から計算する */

async function summarize(page: Page, from: string, to: string): Promise<void> {
  await page.goto("/");
  await page.getByLabel("開始日").fill(from);
  await page.getByLabel("終了日").fill(to);
  await page.getByRole("button", { name: "集計" }).click();
}

async function expectAmount(
  page: Page,
  category: string,
  amount: string,
): Promise<void> {
  const row = page.getByRole("row").filter({ hasText: category });
  await expect(row.getByRole("cell").nth(1)).toHaveText(amount);
}

test("期間を指定して、カテゴリ別の売上を集計する", async ({ page }) => {
  await summarize(page, "2025-01-01", "2025-01-02");

  await expectAmount(page, "食品", "300");
  await expectAmount(page, "日用品", "500");
  // 見出しの 1 行と、カテゴリの 2 行
  await expect(page.getByRole("row")).toHaveCount(3);
});

test("期間を 1 日にすると、その日の売上だけを集計する", async ({ page }) => {
  await summarize(page, "2025-01-03", "2025-01-03");

  await expectAmount(page, "食品", "400");
  await expect(page.getByRole("row")).toHaveCount(2);
});

test("期間にデータが無いとき、その旨を表示する", async ({ page }) => {
  await summarize(page, "2024-01-01", "2024-01-31");

  await expect(page.getByText("該当するデータがありません")).toBeVisible();
});
