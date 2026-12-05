import { existsSync, readFileSync } from "node:fs";
import type { ConnectionOptions } from "snowflake-sdk";

/** 2 つの経路を 1 つの関数に混ぜないのは、デプロイ後の経路に代替処理を残さないため */

const SESSION_TOKEN_PATH = "/snowflake/session/token";
/** Snowflake が到着するリクエストごとに付ける、利用者のトークンのヘッダー */
const CALLER_TOKEN_HEADER = "sf-context-current-user-token";

export type CredentialSource = {
  readonly mode: "deployed" | "local";
  connectionOptions(requestHeaders: Headers): ConnectionOptions;
};

function readEnv(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value === "" ? undefined : value;
}

function requireEnv(name: string): string {
  const value = readEnv(name);
  if (value === undefined) {
    throw new Error(`環境変数 ${name} がありません`);
  }
  return value;
}

/** デプロイ後: セッショントークン(ローテーションされるため毎回読む)と利用者のトークンから OAuth で接続する */
const deployedSource: CredentialSource = {
  mode: "deployed",
  connectionOptions(requestHeaders) {
    const callerToken = requestHeaders.get(CALLER_TOKEN_HEADER);
    if (callerToken === null || callerToken === "") {
      throw new Error("利用者のトークンのヘッダーがありません");
    }
    const serviceToken = readFileSync(SESSION_TOKEN_PATH, "utf8").trim();
    return {
      account: requireEnv("SNOWFLAKE_ACCOUNT"),
      host: requireEnv("SNOWFLAKE_HOST"),
      authenticator: "OAUTH",
      // 「.」のないセッショントークンは Serverless のもの。結合したトークンはログインで拒否されるため、利用者のトークンだけを渡す
      token: serviceToken.includes(".")
        ? `${serviceToken}.${callerToken}`
        : callerToken,
    };
  },
};

/**
 * ローカル: CI の E2E テストで使う。GitHub Actions の OIDC トークンをファイルから読む。
 * トークンを環境変数で受けないのは、トークンの期限が短く、ファイルなら接続のたびに新しい値を読めるため。
 * ロールを指定しないのは、サービスユーザーの既定のロールで接続するため
 */
const localSource: CredentialSource = {
  mode: "local",
  connectionOptions() {
    const authenticator = requireEnv("SNOWFLAKE_LOCAL_AUTHENTICATOR");
    if (authenticator !== "WORKLOAD_IDENTITY") {
      throw new Error("SNOWFLAKE_LOCAL_AUTHENTICATOR は WORKLOAD_IDENTITY");
    }
    return {
      account: requireEnv("SNOWFLAKE_LOCAL_ACCOUNT"),
      authenticator,
      workloadIdentityProvider: "OIDC",
      token: readFileSync(
        requireEnv("SNOWFLAKE_LOCAL_WIF_TOKEN_PATH"),
        "utf8",
      ).trim(),
    };
  },
};

/**
 * デプロイ後の環境(Snowflake が SNOWFLAKE_HOST を設定し、トークンのファイルがある)なら deployed。
 * そうでなく SNOWFLAKE_LOCAL_ACCOUNT があれば local。どちらでもなければエラーにし、もう一方の経路に切り替えない
 */
export function selectCredentialSource(): CredentialSource {
  if (
    readEnv("SNOWFLAKE_HOST") !== undefined &&
    existsSync(SESSION_TOKEN_PATH)
  ) {
    return deployedSource;
  }
  if (readEnv("SNOWFLAKE_LOCAL_ACCOUNT") !== undefined) {
    return localSource;
  }
  throw new Error("Snowflake の接続情報がありません");
}
