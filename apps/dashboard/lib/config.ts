const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_$]*$/;

/** SQL に埋め込む値なので、バインドできない識別子はパターンで検証する */
function identifierEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || !IDENTIFIER.test(value)) {
    throw new Error(`環境変数 ${name} が識別子ではありません`);
  }
  return value;
}

export type AppConfig = {
  readonly martDatabase: string;
  readonly martSchema: string;
  readonly queryWarehouse: string;
};

/**
 * 読む先を環境変数で受けるのは、デプロイ後は本来のデータベース、E2E テストでは専用のデータベースに向けるため。
 * 起動時に読まないのは、ビルドの時点では環境変数が無いため
 */
export function getAppConfig(): AppConfig {
  return {
    martDatabase: identifierEnv("APP_MART_DATABASE"),
    martSchema: identifierEnv("APP_MART_SCHEMA"),
    queryWarehouse: identifierEnv("APP_QUERY_WAREHOUSE"),
  };
}

export function martTable(table: string): string {
  if (!IDENTIFIER.test(table)) {
    throw new Error(`テーブル名が識別子ではありません: ${table}`);
  }
  const config = getAppConfig();
  return `${config.martDatabase}.${config.martSchema}.${table}`;
}
