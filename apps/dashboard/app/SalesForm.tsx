"use client";

import { useActionState } from "react";
import { summarize } from "./actions";
import { INITIAL_SUMMARY_STATE } from "./summaryState";

export function SalesForm() {
  const [state, formAction, pending] = useActionState(
    summarize,
    INITIAL_SUMMARY_STATE,
  );
  return (
    <>
      <form action={formAction}>
        <label>
          開始日
          <input type="date" name="from" required />
        </label>
        <label>
          終了日
          <input type="date" name="to" required />
        </label>
        <button type="submit" disabled={pending}>
          集計
        </button>
      </form>
      {state.status === "error" && <p role="alert">{state.message}</p>}
      {state.status === "ok" && state.rows.length === 0 && (
        <p>該当するデータがありません</p>
      )}
      {state.status === "ok" && state.rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>カテゴリ</th>
              <th>売上金額</th>
            </tr>
          </thead>
          <tbody>
            {state.rows.map((row) => (
              <tr key={row.category}>
                <td>{row.category}</td>
                <td>{row.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
