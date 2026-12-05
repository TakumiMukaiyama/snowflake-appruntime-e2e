# snowflake-appruntime-e2e

Snowflake App Runtime で動かす Next.js のアプリケーションを、Snowflake に接続したまま E2E テストする構成のサンプルです。

アプリケーションは、期間を指定してカテゴリ別の売上を集計する 1 画面だけを持ちます。

## 構成

E2E テストは、デプロイしたアプリケーションを操作しません。GitHub Actions のジョブの中でアプリケーションをビルドして起動し、Playwright で操作します。

1. GitHub Actions のジョブがアプリケーションをビルドして起動し、Playwright がブラウザで操作する
2. アプリケーションは、E2E テスト専用のサービスユーザーに Workload Identity Federation(WIF)で接続する
3. アプリケーションは、E2E テスト専用のデータベースを読む。テーブルの行は dbt の seed で固定する

E2E テストは `main` へのマージの後、STG へのデプロイの前に動きます。E2E テストが失敗したコミットはデプロイされません。

## ディレクトリ

| パス | 内容 |
|---|---|
| `apps/dashboard/` | Next.js のアプリケーションと E2E テスト |
| `apps/dashboard/lib/snowflake/credentials.ts` | Snowflake への接続の 2 つの経路(デプロイ後、ローカル) |
| `apps/dashboard/e2e/` | Playwright のテストケース |
| `apps/dashboard/playwright.e2e.config.ts` | E2E テストの設定 |
| `apps/dashboard/app.yml` | App Runtime のマニフェスト |
| `dbt/` | E2E テスト専用のデータベースに入れる seed |
| `sql/setup.sql` | E2E テスト専用のデータベース、ロール、サービスユーザーを作る SQL |
| `.github/workflows/_app-e2e.yml` | E2E テストのジョブ |
| `.github/workflows/cd_app-stg.yml` | E2E テストの後にデプロイするワークフロー |

## 接続の経路

アプリケーションは、動いている場所で接続の作り方を切り替えます。画面、Server Action、SQL はどちらの経路でも同じコードを通ります。

| 経路 | 認証 | 使う場面 |
|---|---|---|
| デプロイ後 | Snowflake が渡すセッショントークンと、利用者のトークン | App Runtime の上 |
| ローカル | GitHub Actions の OIDC トークン(`WORKLOAD_IDENTITY`) | E2E テスト |

## セットアップ

### 1. Snowflake のリソースを作る

`sql/setup.sql` が次を作ります。

- E2E テスト専用のデータベース `E2E_DASHBOARD` と、スキーマ `MART`
- CI 用の warehouse `WAREHOUSE_CICD`
- E2E テスト用のロール。権限は E2E テスト専用のデータベースと warehouse だけ
- E2E テスト用のサービスユーザー。GitHub Actions の OIDC トークンで接続する

実行の前に、ファイルの中の `repo:<owner>/<repo>:environment:stg-e2e` を、自分のリポジトリと Environment を指す値に書き換えます。

```sh
snow sql -f sql/setup.sql
```

`SYSADMIN`、`SECURITYADMIN`、`ACCOUNTADMIN` を使います。

ネットワークポリシーは、Snowflake が管理するネットワークルール `SNOWFLAKE.NETWORK_SECURITY.GITHUBACTIONS_GLOBAL` を参照します。このルールを使うために、`ACCOUNTADMIN` でアプリケーションロール `SNOWFLAKE.NETWORK_SECURITY_ADMIN` を `SECURITYADMIN` に付与します。

### 2. seed を入れる

```sh
cd dbt
dbt seed --target stg
```

dbt の profile(`e2e_sample`)は用意してください。seed を実行するロールには、スキーマ `MART` にテーブルを作る権限が要ります。

### 3. GitHub を設定する

- Environment `stg-e2e` を作る
- 変数 `SNOWFLAKE_ORGANIZATION_NAME` と `SNOWFLAKE_ACCOUNT_NAME` を設定する

デプロイのジョブ(`deploy`)は Environment `stg-snowcli` と、デプロイ用のサービスユーザーとロールを使います。この 2 つは、`sql/setup.sql` に含めていません。

## E2E テストを動かす

E2E テストは、GitHub Actions のワークフロー `cd_app-stg` の中で動きます。`main` に `apps/dashboard/` の変更を push すると起動します。

アプリケーションの接続先と認証は、ジョブの環境変数(`.github/workflows/_app-e2e.yml` の `env`)で渡しています。

期待する値は、seed(`dbt/seeds/e2e_dashboard/daily_sales.csv`)の行から計算しています。

## この構成で確かめられないこと

ジョブの中で起動したアプリケーションを操作するため、App Runtime の上でだけ通る経路は確かめられません。

- セッショントークンと利用者のトークンで接続する経路
- caller grant による権限の制限
- Snowflake のログインと、アプリケーションの利用権限による制限

