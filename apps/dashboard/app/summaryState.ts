import type { CategorySales } from "@/lib/sales";

export type SummaryState =
  | { readonly status: "idle" }
  | { readonly status: "ok"; readonly rows: readonly CategorySales[] }
  | { readonly status: "error"; readonly message: string };

export const INITIAL_SUMMARY_STATE: SummaryState = { status: "idle" };
