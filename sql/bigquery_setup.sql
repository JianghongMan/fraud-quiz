-- Fraud SQL 练习：BigQuery 建表脚本（BigQuery Sandbox 免费可用）
-- 用法：BigQuery 控制台 → 新建查询 → 整段粘贴 → Run。大约 10–20 秒跑完。
-- 会建两个 dataset：
--   fraud       = 样例数据（和学习笔记 §5.0、网页「表和样例数据」完全一样，10 笔交易）
--   fraud_edge  = 样例数据 + 边界情况（网页「提交评估」的第 2 套测试，38 笔交易）
-- 注意：Sandbox 里的表 60 天后会自动删除。过期了再跑一次这个脚本就行。
-- 本脚本只用 CREATE TABLE ... AS SELECT，不用 INSERT（Sandbox 不一定支持 INSERT）。

CREATE SCHEMA IF NOT EXISTS fraud OPTIONS (location = 'US');
CREATE SCHEMA IF NOT EXISTS fraud_edge OPTIONS (location = 'US');

-- ===================== fraud（样例数据）=====================
-- transactions：一行 = 一笔支付请求（不管被批准还是被拒）。主键是 txn_id。（10 行）
CREATE OR REPLACE TABLE fraud.transactions AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, user_id STRING, card_id STRING, merchant_id STRING, device_id STRING, amount NUMERIC, txn_ts TIMESTAMP, status STRING, ip_country STRING, card_country STRING>>[
  ('T001', 'U01', 'C01', 'M01', 'D01', NUMERIC '42.5', TIMESTAMP '2026-03-02 09:15:00', 'approved', 'US', 'US'),
  ('T002', 'U01', 'C01', 'M02', 'D01', NUMERIC '18', TIMESTAMP '2026-03-05 19:40:00', 'approved', 'US', 'US'),
  ('T003', 'U02', 'C02', 'M03', 'D02', NUMERIC '1200', TIMESTAMP '2026-03-10 02:05:00', 'approved', 'NG', 'US'),
  ('T004', 'U02', 'C02', 'M03', 'D02', NUMERIC '980', TIMESTAMP '2026-03-10 02:12:00', 'approved', 'NG', 'US'),
  ('T005', 'U03', 'C03', 'M09', 'D07', NUMERIC '1', TIMESTAMP '2026-03-11 03:00:05', 'declined', 'RU', 'US'),
  ('T006', 'U04', 'C04', 'M09', 'D07', NUMERIC '1', TIMESTAMP '2026-03-11 03:00:09', 'declined', 'RU', 'GB'),
  ('T007', 'U05', 'C05', 'M09', 'D07', NUMERIC '1', TIMESTAMP '2026-03-11 03:00:14', 'approved', 'RU', 'US'),
  ('T008', 'U06', 'C06', 'M04', 'D03', NUMERIC '65', TIMESTAMP '2026-03-15 01:30:00', 'approved', 'US', 'US'),
  ('T009', 'U01', 'C01', 'M05', 'D08', NUMERIC '850', TIMESTAMP '2026-03-20 23:50:00', 'approved', 'US', 'US'),
  ('T010', 'U07', 'C07', 'M01', 'D08', NUMERIC '300', TIMESTAMP '2026-03-21 08:10:00', 'approved', 'US', 'US')
]);

-- chargebacks：一行 = 一次拒付事件。一笔交易可能有多行（多轮争议），join 前要去重。（5 行）
CREATE OR REPLACE TABLE fraud.chargebacks AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, cb_ts TIMESTAMP, reason_code STRING, cb_amount NUMERIC>>[
  ('T003', TIMESTAMP '2026-04-02 10:00:00', '10.4', NUMERIC '1200'),
  ('T003', TIMESTAMP '2026-05-15 08:00:00', '10.4', NUMERIC '1200'),
  ('T004', TIMESTAMP '2026-04-20 09:00:00', '10.4', NUMERIC '980'),
  ('T008', TIMESTAMP '2026-04-05 14:00:00', '13.1', NUMERIC '65'),
  ('T009', TIMESTAMP '2026-05-01 16:00:00', '4837', NUMERIC '850')
]);

-- rule_hits：一行 = 一条规则命中一笔交易一次。系统重试时同一条规则可能记两次。（6 行）
CREATE OR REPLACE TABLE fraud.rule_hits AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, rule_id STRING, hit_ts TIMESTAMP>>[
  ('T003', 'R123', TIMESTAMP '2026-03-10 02:05:01'),
  ('T003', 'R123', TIMESTAMP '2026-03-10 02:05:03'),
  ('T004', 'R123', TIMESTAMP '2026-03-10 02:12:01'),
  ('T005', 'R201', TIMESTAMP '2026-03-11 03:00:06'),
  ('T006', 'R201', TIMESTAMP '2026-03-11 03:00:10'),
  ('T008', 'R123', TIMESTAMP '2026-03-15 01:30:01')
]);

-- txn_labels：一行 = 一笔已经成熟的 approved 交易的最终判定。被拒的交易不在这张表里。（8 行）
CREATE OR REPLACE TABLE fraud.txn_labels AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, is_fraud INT64>>[
  ('T001', 0),
  ('T002', 0),
  ('T003', 1),
  ('T004', 1),
  ('T007', 1),
  ('T008', 0),
  ('T009', 1),
  ('T010', 0)
]);

-- model_scores：一行 = 模型给一笔交易打的分。每笔交易（包括被拒的）都有一行。（10 行）
CREATE OR REPLACE TABLE fraud.model_scores AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, score FLOAT64>>[
  ('T001', 0.05),
  ('T002', 0.1),
  ('T003', 0.92),
  ('T004', 0.88),
  ('T005', 0.75),
  ('T006', 0.81),
  ('T007', 0.45),
  ('T008', 0.72),
  ('T009', 0.66),
  ('T010', 0.3)
]);

-- ===================== fraud_edge（样例 + 边界情况）=====================
-- transactions：一行 = 一笔支付请求（不管被批准还是被拒）。主键是 txn_id。（38 行）
CREATE OR REPLACE TABLE fraud_edge.transactions AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, user_id STRING, card_id STRING, merchant_id STRING, device_id STRING, amount NUMERIC, txn_ts TIMESTAMP, status STRING, ip_country STRING, card_country STRING>>[
  ('T001', 'U01', 'C01', 'M01', 'D01', NUMERIC '42.5', TIMESTAMP '2026-03-02 09:15:00', 'approved', 'US', 'US'),
  ('T002', 'U01', 'C01', 'M02', 'D01', NUMERIC '18', TIMESTAMP '2026-03-05 19:40:00', 'approved', 'US', 'US'),
  ('T003', 'U02', 'C02', 'M03', 'D02', NUMERIC '1200', TIMESTAMP '2026-03-10 02:05:00', 'approved', 'NG', 'US'),
  ('T004', 'U02', 'C02', 'M03', 'D02', NUMERIC '980', TIMESTAMP '2026-03-10 02:12:00', 'approved', 'NG', 'US'),
  ('T005', 'U03', 'C03', 'M09', 'D07', NUMERIC '1', TIMESTAMP '2026-03-11 03:00:05', 'declined', 'RU', 'US'),
  ('T006', 'U04', 'C04', 'M09', 'D07', NUMERIC '1', TIMESTAMP '2026-03-11 03:00:09', 'declined', 'RU', 'GB'),
  ('T007', 'U05', 'C05', 'M09', 'D07', NUMERIC '1', TIMESTAMP '2026-03-11 03:00:14', 'approved', 'RU', 'US'),
  ('T008', 'U06', 'C06', 'M04', 'D03', NUMERIC '65', TIMESTAMP '2026-03-15 01:30:00', 'approved', 'US', 'US'),
  ('T009', 'U01', 'C01', 'M05', 'D08', NUMERIC '850', TIMESTAMP '2026-03-20 23:50:00', 'approved', 'US', 'US'),
  ('T010', 'U07', 'C07', 'M01', 'D08', NUMERIC '300', TIMESTAMP '2026-03-21 08:10:00', 'approved', 'US', 'US'),
  ('T011', 'U08', 'C08', 'M06', 'D09', NUMERIC '500', TIMESTAMP '2026-04-01 10:00:00', 'approved', 'US', 'US'),
  ('T012', 'U08', 'C08', 'M06', 'D09', NUMERIC '20', TIMESTAMP '2026-04-01 11:00:00', 'approved', 'US', 'US'),
  ('T013', 'U08', 'C08', 'M06', 'D09', NUMERIC '30', TIMESTAMP '2026-04-01 12:00:01', 'declined', 'US', 'US'),
  ('T014', 'U17', 'C08', 'M06', 'D19', NUMERIC '25', TIMESTAMP '2026-04-01 12:00:01', 'approved', 'US', 'US'),
  ('T034', 'U17', 'C08', 'M06', 'D19', NUMERIC '300', TIMESTAMP '2026-04-01 10:30:00', 'approved', 'US', 'US'),
  ('T015', 'U09', 'C09', 'M07', 'D10', NUMERIC '400', TIMESTAMP '2026-10-15 09:00:00', 'approved', 'US', 'US'),
  ('T016', 'U10', 'C10', 'M07', 'D11', NUMERIC '100', TIMESTAMP '2026-04-10 12:00:00', 'approved', 'US', 'US'),
  ('T018', 'U11', 'C11', 'M10', 'D12', NUMERIC '1.5', TIMESTAMP '2026-04-02 05:10:00', 'declined', 'RU', 'US'),
  ('T019', 'U11', 'C12', 'M10', 'D12', NUMERIC '1.5', TIMESTAMP '2026-04-02 05:12:00', 'declined', 'RU', 'US'),
  ('T020', 'U11', 'C13', 'M10', 'D12', NUMERIC '1.5', TIMESTAMP '2026-04-02 05:15:00', 'approved', 'RU', 'US'),
  ('T021', 'U11', 'C13', 'M10', 'D12', NUMERIC '1.5', TIMESTAMP '2026-04-02 05:20:00', 'approved', 'RU', 'US'),
  ('T022', 'U12', 'C14', 'M11', 'D13', NUMERIC '1', TIMESTAMP '2026-04-03 06:01:00', 'declined', 'RU', 'US'),
  ('T023', 'U12', 'C14', 'M11', 'D13', NUMERIC '1', TIMESTAMP '2026-04-03 06:02:00', 'declined', 'RU', 'US'),
  ('T024', 'U12', 'C15', 'M11', 'D13', NUMERIC '1', TIMESTAMP '2026-04-03 06:03:00', 'declined', 'RU', 'US'),
  ('T025', 'U12', 'C16', 'M11', 'D13', NUMERIC '2', TIMESTAMP '2026-04-03 06:04:00', 'declined', 'RU', 'US'),
  ('T026', 'U01', 'C01', 'M01', 'D01', NUMERIC '30', TIMESTAMP '2026-04-05 10:00:00', 'approved', 'US', 'US'),
  ('T027', 'U13', 'C17', 'M01', 'D14', NUMERIC '40', TIMESTAMP '2026-04-06 10:00:00', 'approved', 'US', 'US'),
  ('T028', 'U14', 'C18', 'M01', 'D14', NUMERIC '40', TIMESTAMP '2026-04-06 11:00:00', 'approved', 'US', 'US'),
  ('T029', 'U13', 'C17', 'M01', 'D15', NUMERIC '40', TIMESTAMP '2026-04-06 12:00:00', 'approved', 'US', 'US'),
  ('T030', 'U14', 'C18', 'M01', 'D15', NUMERIC '40', TIMESTAMP '2026-04-06 13:00:00', 'approved', 'US', 'US'),
  ('T031', 'U15', 'C19', 'M02', 'D16', NUMERIC '60', TIMESTAMP '2026-04-07 10:00:00', 'approved', NULL, 'US'),
  ('T032', 'U16', 'C20', 'M02', 'D17', NUMERIC '100', TIMESTAMP '2026-04-08 10:00:00', 'approved', 'US', 'US'),
  ('T033', 'U16', 'C20', 'M02', 'D18', NUMERIC '500', TIMESTAMP '2026-04-09 10:00:00', 'approved', 'US', 'US'),
  ('T039', 'U16', 'C20', 'M02', 'D17', NUMERIC '2000', TIMESTAMP '2026-04-10 10:00:00', 'approved', 'US', 'US'),
  ('T035', 'U18', 'C21', 'M12', 'D20', NUMERIC '0.5', TIMESTAMP '2026-04-04 07:01:00', 'declined', 'RU', 'US'),
  ('T036', 'U18', 'C21', 'M12', 'D20', NUMERIC '0.5', TIMESTAMP '2026-04-04 07:02:00', 'declined', 'RU', 'US'),
  ('T037', 'U18', 'C22', 'M12', 'D20', NUMERIC '0.5', TIMESTAMP '2026-04-04 07:03:00', 'declined', 'RU', 'US'),
  ('T038', 'U18', 'C23', 'M12', 'D20', NUMERIC '0.5', TIMESTAMP '2026-04-04 07:04:00', 'approved', 'RU', 'US')
]);

-- chargebacks：一行 = 一次拒付事件。一笔交易可能有多行（多轮争议），join 前要去重。（9 行）
CREATE OR REPLACE TABLE fraud_edge.chargebacks AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, cb_ts TIMESTAMP, reason_code STRING, cb_amount NUMERIC>>[
  ('T003', TIMESTAMP '2026-04-02 10:00:00', '10.4', NUMERIC '1200'),
  ('T003', TIMESTAMP '2026-05-15 08:00:00', '10.4', NUMERIC '1200'),
  ('T004', TIMESTAMP '2026-04-20 09:00:00', '10.4', NUMERIC '980'),
  ('T008', TIMESTAMP '2026-04-05 14:00:00', '13.1', NUMERIC '65'),
  ('T009', TIMESTAMP '2026-05-01 16:00:00', '4837', NUMERIC '850'),
  ('T015', TIMESTAMP '2026-11-20 10:00:00', '10.4', NUMERIC '400'),
  ('T016', TIMESTAMP '2026-04-15 10:00:00', '13.1', NUMERIC '100'),
  ('T016', TIMESTAMP '2026-05-20 10:00:00', '10.4', NUMERIC '100'),
  ('T020', TIMESTAMP '2026-05-01 10:00:00', '10.4', NUMERIC '1.5')
]);

-- rule_hits：一行 = 一条规则命中一笔交易一次。系统重试时同一条规则可能记两次。（13 行）
CREATE OR REPLACE TABLE fraud_edge.rule_hits AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, rule_id STRING, hit_ts TIMESTAMP>>[
  ('T003', 'R123', TIMESTAMP '2026-03-10 02:05:01'),
  ('T003', 'R123', TIMESTAMP '2026-03-10 02:05:03'),
  ('T004', 'R123', TIMESTAMP '2026-03-10 02:12:01'),
  ('T005', 'R201', TIMESTAMP '2026-03-11 03:00:06'),
  ('T006', 'R201', TIMESTAMP '2026-03-11 03:00:10'),
  ('T008', 'R123', TIMESTAMP '2026-03-15 01:30:01'),
  ('T011', 'R123', TIMESTAMP '2026-04-01 10:00:01'),
  ('T011', 'R123', TIMESTAMP '2026-04-01 10:00:02'),
  ('T013', 'R123', TIMESTAMP '2026-04-01 12:00:02'),
  ('T016', 'R123', TIMESTAMP '2026-04-10 12:00:01'),
  ('T018', 'R201', TIMESTAMP '2026-04-02 05:10:01'),
  ('T019', 'R201', TIMESTAMP '2026-04-02 05:12:01'),
  ('T020', 'R201', TIMESTAMP '2026-04-02 05:15:01')
]);

-- txn_labels：一行 = 一笔已经成熟的 approved 交易的最终判定。被拒的交易不在这张表里。（25 行）
CREATE OR REPLACE TABLE fraud_edge.txn_labels AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, is_fraud INT64>>[
  ('T001', 0),
  ('T002', 0),
  ('T003', 1),
  ('T004', 1),
  ('T007', 1),
  ('T008', 0),
  ('T009', 1),
  ('T010', 0),
  ('T011', 0),
  ('T012', 0),
  ('T014', 0),
  ('T016', 1),
  ('T020', 1),
  ('T021', 1),
  ('T026', 0),
  ('T027', 0),
  ('T028', 0),
  ('T029', 0),
  ('T030', 0),
  ('T031', 1),
  ('T032', 0),
  ('T033', 1),
  ('T034', 1),
  ('T038', 1),
  ('T039', 0)
]);

-- model_scores：一行 = 模型给一笔交易打的分。每笔交易（包括被拒的）都有一行。（38 行）
CREATE OR REPLACE TABLE fraud_edge.model_scores AS
SELECT * FROM UNNEST(ARRAY<STRUCT<txn_id STRING, score FLOAT64>>[
  ('T001', 0.05),
  ('T002', 0.1),
  ('T003', 0.92),
  ('T004', 0.88),
  ('T005', 0.75),
  ('T006', 0.81),
  ('T007', 0.45),
  ('T008', 0.72),
  ('T009', 0.66),
  ('T010', 0.3),
  ('T011', 0.7),
  ('T012', 0.2),
  ('T013', 0.6),
  ('T014', 0.15),
  ('T015', 0.8),
  ('T016', 0.95),
  ('T018', 0.85),
  ('T019', 0.86),
  ('T020', 0.55),
  ('T021', 0.52),
  ('T022', 0.9),
  ('T023', 0.91),
  ('T024', 0.92),
  ('T025', 0.4),
  ('T026', 0.08),
  ('T027', 0.1),
  ('T028', 0.12),
  ('T029', 0.11),
  ('T030', 0.13),
  ('T031', 0.65),
  ('T032', 0.2),
  ('T033', 0.9),
  ('T034', 0.5),
  ('T035', 0.88),
  ('T036', 0.89),
  ('T037', 0.87),
  ('T038', 0.6),
  ('T039', 0.3)
]);

-- ===================== 检查：每张表多少行 =====================
SELECT 'fraud' AS dataset, 'transactions' AS tbl, COUNT(*) AS n FROM fraud.transactions
UNION ALL SELECT 'fraud', 'chargebacks', COUNT(*) FROM fraud.chargebacks
UNION ALL SELECT 'fraud', 'rule_hits', COUNT(*) FROM fraud.rule_hits
UNION ALL SELECT 'fraud', 'txn_labels', COUNT(*) FROM fraud.txn_labels
UNION ALL SELECT 'fraud', 'model_scores', COUNT(*) FROM fraud.model_scores
UNION ALL SELECT 'fraud_edge', 'transactions', COUNT(*) FROM fraud_edge.transactions
ORDER BY dataset, tbl;
