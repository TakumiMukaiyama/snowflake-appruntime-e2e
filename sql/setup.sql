-- E2E テスト専用のデータベース、warehouse、ロール、サービスユーザーを作る。
-- 実行の前に、次の 1 か所を自分の環境の値に書き換える。
--   repo:<owner>/<repo>:environment:stg-e2e: GitHub Actions の OIDC トークンの sub

--------------------------------------------------------------------------------
-- E2E テスト専用のデータベース
--
-- GitHub Actions で起動したアプリケーションが、本来のデータベースの代わりに読む。
-- テーブルは MART スキーマに dbt の seed で作る(ここではスキーマだけを作る)。
--------------------------------------------------------------------------------
USE ROLE SYSADMIN;

CREATE DATABASE IF NOT EXISTS E2E_DASHBOARD
  COMMENT = 'E2E テストが読む固定のデータを置く';

CREATE SCHEMA IF NOT EXISTS E2E_DASHBOARD.MART
  COMMENT = '本来のテーブルと同じ列を持つ、固定の行を入れたテーブルを置く';

-- 画面用の warehouse を使わないのは、その稼働時間に E2E テストの分を混ぜないため
CREATE WAREHOUSE IF NOT EXISTS WAREHOUSE_CICD
  WAREHOUSE_SIZE = XSMALL
  AUTO_SUSPEND = 60
  AUTO_RESUME = TRUE
  INITIALLY_SUSPENDED = TRUE
  COMMENT = 'CI から動かすクエリに使う';

--------------------------------------------------------------------------------
-- E2E テスト用のロール
--
-- 利用者のロールが本来のデータベースに持つ権限と同じ種類の権限を、E2E テスト専用のデータベースにだけ持つ。
-- 本来のデータベースの権限は付与しない。接続先の指定を誤っても、クエリは権限のエラーになる。
--------------------------------------------------------------------------------
USE ROLE SECURITYADMIN;

CREATE ROLE IF NOT EXISTS SERVICE_E2E_DASHBOARD
  COMMENT = 'E2E テストで起動したアプリケーションがクエリに使う';

GRANT USAGE ON DATABASE E2E_DASHBOARD TO ROLE SERVICE_E2E_DASHBOARD;
GRANT USAGE ON SCHEMA E2E_DASHBOARD.MART TO ROLE SERVICE_E2E_DASHBOARD;
GRANT SELECT ON ALL TABLES IN SCHEMA E2E_DASHBOARD.MART TO ROLE SERVICE_E2E_DASHBOARD;
-- ALL だけにしないのは、dbt の seed がテーブルを作り直すと、付与が新しいテーブルに引き継がれないため
GRANT SELECT ON FUTURE TABLES IN SCHEMA E2E_DASHBOARD.MART TO ROLE SERVICE_E2E_DASHBOARD;

-- SECURITYADMIN のまま付与しないのは、warehouse に権限を持たないロールからは warehouse が見えず、エラーになるため
USE ROLE SYSADMIN;
GRANT USAGE ON WAREHOUSE WAREHOUSE_CICD TO ROLE SERVICE_E2E_DASHBOARD;
USE ROLE SECURITYADMIN;

--------------------------------------------------------------------------------
-- E2E テスト用のサービスユーザー
--
-- GitHub Actions の OIDC トークンで接続する(Workload Identity Federation)。
-- デプロイ用のサービスユーザーと分けるのは、デプロイ用のロールで画面のクエリを動かさないため。
--------------------------------------------------------------------------------

-- GITHUBACTIONS_GLOBAL は Snowflake が管理するネットワークルール。
-- アプリケーションロールを付与しないと、SECURITYADMIN からスキーマ SNOWFLAKE.NETWORK_SECURITY が見えず、ポリシーを作れない
USE ROLE ACCOUNTADMIN;
GRANT APPLICATION ROLE SNOWFLAKE.NETWORK_SECURITY_ADMIN TO ROLE SECURITYADMIN;
USE ROLE SECURITYADMIN;

CREATE NETWORK POLICY IF NOT EXISTS NETWORK_POLICY_GITHUB_ACTIONS
  ALLOWED_NETWORK_RULE_LIST = ('SNOWFLAKE.NETWORK_SECURITY.GITHUBACTIONS_GLOBAL')
  COMMENT = 'CI 用のサービスユーザーに適用する';

-- OIDC_AUDIENCE_LIST を省略すると、audience は snowflakecomputing.com になる。
-- SUBJECT を Environment の単位にするのは、E2E テスト用の Environment のジョブだけがこのユーザーで接続できるようにするため
CREATE USER IF NOT EXISTS SERVICE_E2E
  TYPE = SERVICE
  WORKLOAD_IDENTITY = (
    TYPE = OIDC
    ISSUER = 'https://token.actions.githubusercontent.com'
    SUBJECT = 'repo:<owner>/<repo>:environment:stg-e2e'
  )
  DEFAULT_ROLE = SERVICE_E2E_DASHBOARD
  DEFAULT_WAREHOUSE = WAREHOUSE_CICD
  DEFAULT_SECONDARY_ROLES = ()
  NETWORK_POLICY = NETWORK_POLICY_GITHUB_ACTIONS
  COMMENT = 'E2E テストで起動したアプリケーションが接続に使う';

GRANT ROLE SERVICE_E2E_DASHBOARD TO USER SERVICE_E2E;
