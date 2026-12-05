"use server";

import { headers } from "next/headers";
import { fetchSalesByCategory } from "@/lib/sales";
import type { SummaryState } from "./summaryState";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function summarize(
  _previous: SummaryState,
  formData: FormData,
): Promise<SummaryState> {
  const from = formData.get("from");
  const to = formData.get("to");
  if (
    typeof from !== "string" ||
    typeof to !== "string" ||
    !DATE.test(from) ||
    !DATE.test(to)
  ) {
    return { status: "error", message: "開始日と終了日を入力してください" };
  }
  if (from > to) {
    return { status: "error", message: "開始日は終了日以前にしてください" };
  }
  const rows = await fetchSalesByCategory(await headers(), from, to);
  return { status: "ok", rows };
}
