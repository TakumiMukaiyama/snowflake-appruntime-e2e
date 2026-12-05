import { martTable } from "@/lib/config";
import { runQuery } from "@/lib/snowflake/client";

export type CategorySales = {
  readonly category: string;
  readonly amount: number;
};

/** from と to は YYYY-MM-DD。日付の文字列を暗黙に変換させないよう、書式を明示する */
export async function fetchSalesByCategory(
  headers: Headers,
  from: string,
  to: string,
): Promise<CategorySales[]> {
  const rows = await runQuery<{ CATEGORY: string; AMOUNT: number }>(
    headers,
    `
    select category, sum(amount) as amount
    from ${martTable("DAILY_SALES")}
    where sales_date between to_date(?, 'YYYY-MM-DD') and to_date(?, 'YYYY-MM-DD')
    group by category
    order by category
    `,
    [from, to],
  );
  return rows.map((row) => ({
    category: row.CATEGORY,
    amount: Number(row.AMOUNT),
  }));
}
