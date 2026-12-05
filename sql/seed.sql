-- E2E テストでアプリケーションが読むテーブルに、固定の行を入れる。
-- sql/setup.sql の後に実行する。行を変えたときは、このファイルを流し直す。
-- E2E テストの期待する値(apps/dashboard/e2e/)は、ここの行から計算する。

USE ROLE SYSADMIN;

-- INSERT だけにしないのは、流し直したときに行が重ならないようにするため。
-- 作り直したテーブルの SELECT は、sql/setup.sql の FUTURE TABLES への付与で E2E テスト用のロールに付く
CREATE OR REPLACE TABLE E2E_DASHBOARD.MART.DAILY_SALES (
  SALES_DATE DATE NOT NULL COMMENT '売上日',
  CATEGORY VARCHAR NOT NULL COMMENT '商品のカテゴリ',
  AMOUNT NUMBER NOT NULL COMMENT '売上金額'
)
COMMENT = '日別・カテゴリ別の売上。本来のテーブルと同じ列を持つ固定の行';

INSERT INTO E2E_DASHBOARD.MART.DAILY_SALES (SALES_DATE, CATEGORY, AMOUNT)
VALUES
  (TO_DATE('2025-01-01', 'YYYY-MM-DD'), '食品', 100),
  (TO_DATE('2025-01-01', 'YYYY-MM-DD'), '日用品', 200),
  (TO_DATE('2025-01-02', 'YYYY-MM-DD'), '食品', 200),
  (TO_DATE('2025-01-02', 'YYYY-MM-DD'), '日用品', 300),
  (TO_DATE('2025-01-03', 'YYYY-MM-DD'), '食品', 400);
