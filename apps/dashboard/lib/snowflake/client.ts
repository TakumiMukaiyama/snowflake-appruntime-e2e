import snowflake, { type Bind, type Connection } from "snowflake-sdk";
import { getAppConfig } from "@/lib/config";
import { selectCredentialSource } from "./credentials";

snowflake.configure({ logLevel: "WARN" });

function connect(headers: Headers): Promise<Connection> {
  const source = selectCredentialSource();
  const connection = snowflake.createConnection({
    ...source.connectionOptions(headers),
    warehouse: getAppConfig().queryWarehouse,
    clientSessionKeepAlive: false,
  });
  return new Promise((resolve, reject) => {
    const done = (err: Error | undefined, conn: Connection) =>
      err ? reject(err) : resolve(conn);
    if (source.mode === "local") {
      connection.connectAsync(done).catch(reject);
    } else {
      connection.connect(done);
    }
  });
}

function execute(
  connection: Connection,
  sqlText: string,
  binds: readonly Bind[],
): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    connection.execute({
      sqlText,
      binds: [...binds],
      complete: (err, _stmt, rows) => (err ? reject(err) : resolve(rows ?? [])),
    });
  });
}

/** 接続をリクエストをまたいで使い回さないのは、デプロイ後は接続が利用者ごとのトークンで開かれるため */
export async function runQuery<Row extends Record<string, unknown>>(
  headers: Headers,
  sqlText: string,
  binds: readonly Bind[] = [],
): Promise<Row[]> {
  const connection = await connect(headers);
  try {
    return (await execute(connection, sqlText, binds)) as Row[];
  } finally {
    await new Promise<void>((resolve) => connection.destroy(() => resolve()));
  }
}
