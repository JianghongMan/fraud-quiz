-- =====================================================================
-- Fraud SQL 练习：10 道题 + BigQuery 参考答案
-- 先跑过 bigquery_setup.sql，建好 fraud 和 fraud_edge 两个 dataset。
--
-- 怎么用：
--   · 一次只跑一题：用鼠标选中（高亮）那一题的 SQL，再点 Run 或按 ⌘+Enter。
--     BigQuery 只跑你选中的部分。
--   · 想自己先写：把「参考答案」那段删掉或注释掉，在 ✏️ 下面写你的答案。
--   · 想跑边界数据：把 fraud. 全部换成 fraud_edge.（Edit → Find and replace）。
--   · 「今天」固定写成 TIMESTAMP '2026-12-06'，结果才和网页一样。
--     真实工作里写 CURRENT_TIMESTAMP()。
-- =====================================================================


-- =====================================================================
-- 第 1 题：每月 fraud rate（按笔数和按金额）（中等）
-- 用到的表：fraud.transactions、fraud.chargebacks
-- =====================================================================
-- 背景：风控负责人想看每个月的 fraud rate 趋势。fraud 的定义：这笔交易收到过至少一次 fraud 类的 chargeback（reason_code 是 '10.4' 或 '4837'）。
-- 要求：
--   · 只算 approved 的交易。
--   · 只算 label 已经成熟的交易：txn_ts 要早于「今天减 90 天」。今天是 2026-12-06，写成 TIMESTAMP '2026-12-06'。
--   · 按月汇总（月份用交易时间截到月）。
-- 输出的列：
--   month：月份，比如 2026-03-01
--   txns：这个月 approved 的交易笔数
--   fraud_txns：其中是 fraud 的笔数
--   fraud_rate_count：fraud_txns / txns（小数，不是百分数）
--   fraud_rate_dollar：fraud 交易的金额 / 全部金额
-- 排序：按 month 从早到晚排序。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
WITH fraud_cb AS (                        -- 第 1 步：去重，一笔交易只算一次
  SELECT DISTINCT txn_id
  FROM fraud.chargebacks
  WHERE reason_code IN ('10.4', '4837')   -- 只算 fraud 类
)
SELECT
  TIMESTAMP_TRUNC(t.txn_ts, MONTH)                      AS month,
  COUNT(*)                                              AS txns,
  COUNTIF(f.txn_id IS NOT NULL)                         AS fraud_txns,
  SAFE_DIVIDE(COUNTIF(f.txn_id IS NOT NULL), COUNT(*))  AS fraud_rate_count,
  SAFE_DIVIDE(SUM(IF(f.txn_id IS NOT NULL, t.amount, 0)),
              SUM(t.amount))                            AS fraud_rate_dollar
FROM fraud.transactions t
LEFT JOIN fraud_cb f ON t.txn_id = f.txn_id
WHERE t.status = 'approved'
  AND t.txn_ts < TIMESTAMP_SUB(TIMESTAMP '2026-12-06', INTERVAL 90 DAY)
GROUP BY month
ORDER BY month;
-- 样例数据（fraud）上的正确结果：
--   month | txns | fraud_txns | fraud_rate_count | fraud_rate_dollar
--   2026-03-01 | 8 | 3 | 0.375 | 0.8766

-- =====================================================================
-- 第 2 题：Velocity：这张卡过去 1 小时刷了几次（中等）
-- 用到的表：fraud.transactions
-- =====================================================================
-- 背景：模型需要一个 velocity feature：每笔交易发生前，同一张卡在过去 1 小时里刷了几次。被盗的卡常常在很短的时间里被连续使用。
-- 要求：
--   · 对 每一笔交易（不管 approved 还是 declined）都算。
--   · 数同一张卡（card_id）在 [txn_ts − 1 小时, txn_ts) 里的其他交易。
--   · 正好 1 小时前的那笔算；同一秒的交易不算（因为分不出谁先谁后）；当前这笔不算。
-- 输出的列：
--   txn_id：交易编号
--   txns_prev_1h：同一张卡在这笔之前 1 小时内的交易笔数
-- 排序：不要求顺序。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
SELECT
  txn_id,
  COUNT(*) OVER (
    PARTITION BY card_id
    ORDER BY UNIX_SECONDS(txn_ts)                    -- 时间变成秒，RANGE 才能按秒算
    RANGE BETWEEN 3600 PRECEDING AND 1 PRECEDING     -- 前 1 小时，不含当前这一秒
  ) AS txns_prev_1h
FROM fraud.transactions

-- 另一种写法：self-join（任何数据库都能用）
-- SELECT t1.txn_id, COUNT(t2.txn_id) AS txns_prev_1h
-- FROM fraud.transactions t1
-- LEFT JOIN fraud.transactions t2
--   ON  t2.card_id = t1.card_id
--   AND t2.txn_ts >= TIMESTAMP_SUB(t1.txn_ts, INTERVAL 1 HOUR)
--   AND t2.txn_ts <  t1.txn_ts
-- GROUP BY t1.txn_id;
-- 样例数据（fraud）上的正确结果：
--   txn_id | txns_prev_1h
--   T001 | 0
--   T002 | 0
--   T003 | 0
--   T004 | 1
--   T005 | 0
--   T006 | 0
--   T007 | 0
--   T008 | 0
--   T009 | 0
--   T010 | 0

-- =====================================================================
-- 第 3 题：Card testing：找出被试卡的商户和小时（简单）
-- 用到的表：fraud.transactions
-- =====================================================================
-- 背景：坏人买了一批被盗的卡号，在某个商户上用很小的金额一张一张试，看哪张能用。特征是：很多张不同的卡、金额很小、大部分被拒。
-- 要求：
--   · 只看金额 小于 $2 的交易（$2.00 不算）。
--   · 按商户和小时（交易时间截到小时）分组。
--   · 保留：不同的卡 ≥ 3 张，并且 decline rate > 0.5（正好 0.5 不算）。
--   · decline rate = 这组里被拒的笔数 / 这组的笔数。
-- 输出的列：
--   merchant_id：商户
--   hr：小时，比如 2026-03-11 03:00:00
--   distinct_cards：不同的卡有几张
--   decline_rate：被拒的比例（小数）
-- 排序：按 distinct_cards 从大到小（不检查顺序）。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
WITH hourly AS (
  SELECT
    merchant_id,
    TIMESTAMP_TRUNC(txn_ts, HOUR)                        AS hr,
    COUNT(DISTINCT card_id)                              AS distinct_cards,
    SAFE_DIVIDE(COUNTIF(status = 'declined'), COUNT(*))  AS decline_rate
  FROM fraud.transactions
  WHERE amount < 2                     -- 试卡通常用很小的金额
  GROUP BY merchant_id, hr
)
SELECT *
FROM hourly
WHERE distinct_cards >= 3
  AND decline_rate > 0.5
ORDER BY distinct_cards DESC;
-- 样例数据（fraud）上的正确结果：
--   merchant_id | hr | distinct_cards | decline_rate
--   M09 | 2026-03-11 03:00:00 | 3 | 0.6667

-- =====================================================================
-- 第 4 题：规则回测：R123 的 precision、recall（中等）
-- 用到的表：fraud.transactions、fraud.rule_hits、fraud.txn_labels
-- =====================================================================
-- 背景：规则 R123（深夜大额）上线一段时间了。老板问：这条规则好不好？用有 label 的交易来评估。
-- 要求：
--   · 只用 txn_labels 里有的交易（有 label 才知道对错）。
--   · flagged = 这笔交易被 R123 命中过（不管命中几次）。
--   · precision = flagged 里真的是 fraud 的比例；recall = 所有 fraud 里被 flagged 的比例。
--   · dollar_recall = 被 flagged 的 fraud 金额 / 所有 fraud 金额。
-- 输出的列：
--   precision：精确率
--   recall：召回率（按笔数）
--   dollar_recall：召回率（按金额）
--   good_txns_flagged：被误伤的好交易有几笔
-- 排序：只有一行。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
WITH hits AS (                             -- 去重：同一笔可能被记两次
  SELECT DISTINCT txn_id
  FROM fraud.rule_hits
  WHERE rule_id = 'R123'
),
base AS (                                  -- 每笔有 label 的交易：有没有被命中
  SELECT
    l.txn_id, l.is_fraud, t.amount,
    IF(h.txn_id IS NOT NULL, 1, 0) AS flagged
  FROM fraud.txn_labels l
  JOIN fraud.transactions t ON t.txn_id = l.txn_id
  LEFT JOIN hits h    ON h.txn_id = l.txn_id
)
SELECT
  SAFE_DIVIDE(SUM(flagged * is_fraud), SUM(flagged))                    AS precision,
  SAFE_DIVIDE(SUM(flagged * is_fraud), SUM(is_fraud))                   AS recall,
  SAFE_DIVIDE(SUM(flagged * is_fraud * amount), SUM(is_fraud * amount)) AS dollar_recall,
  SUM(flagged * (1 - is_fraud))                                         AS good_txns_flagged
FROM base;
-- 样例数据（fraud）上的正确结果：
--   precision | recall | dollar_recall | good_txns_flagged
--   0.6667 | 0.5 | 0.7192 | 1

-- =====================================================================
-- 第 5 题：新设备 + 距离上一笔多久（中等）
-- 用到的表：fraud.transactions
-- =====================================================================
-- 背景：ATO（账户被盗）的经典信号：在一个新设备上下单，而且这个账户已经很久没用了。给每笔交易算两个 feature。
-- 要求：
--   · is_first_txn_on_device：这是不是这个账户第一次用这个设备？是 = 1，不是 = 0。别的账户用过这个设备不影响。
--   · mins_since_prev_txn：距离这个账户的上一笔交易过了几分钟（取整数，向下取整）。第一笔交易是 NULL。
--   · 所有交易都算（不管 approved 还是 declined）。
-- 输出的列：
--   txn_id：交易编号
--   is_first_txn_on_device：1 或 0
--   mins_since_prev_txn：分钟数，第一笔是 NULL
-- 排序：不要求顺序。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
SELECT
  txn_id,
  IF(ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) = 1, 1, 0)
                                                   AS is_first_txn_on_device,
  TIMESTAMP_DIFF(
    txn_ts,
    LAG(txn_ts) OVER (PARTITION BY user_id ORDER BY txn_ts),
    MINUTE
  )                                                AS mins_since_prev_txn
FROM fraud.transactions;
-- 样例数据（fraud）上的正确结果：
--   txn_id | is_first_txn_on_device | mins_since_prev_txn
--   T001 | 1 | NULL
--   T002 | 0 | 4945
--   T003 | 1 | NULL
--   T004 | 0 | 7
--   T005 | 1 | NULL
--   T006 | 1 | NULL
--   T007 | 1 | NULL
--   T008 | 1 | NULL
--   T009 | 1 | 21850
--   T010 | 1 | NULL

-- =====================================================================
-- 第 6 题：Linkage：和很多账户共用设备的账户（中等）
-- 用到的表：fraud.transactions
-- =====================================================================
-- 背景：fraud 团伙常常用同一台设备开很多账户。找出和很多其他账户共用过设备的账户。
-- 要求：
--   · 两个账户在同一个 device_id 上都下过单，就算它们「共用设备」。
--   · 对每个账户，数有多少个不同的其他账户和它共用过至少一个设备（不算自己）。
--   · 只保留这个数 ≥ 2 的账户。
-- 输出的列：
--   user_id：账户
--   other_users：和它共用过设备的其他账户有几个
-- 排序：不要求顺序。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
WITH ud AS (                          -- 每个 (账户, 设备) 只留一行
  SELECT DISTINCT user_id, device_id
  FROM fraud.transactions
)
SELECT
  a.user_id,
  COUNT(DISTINCT b.user_id) AS other_users
FROM ud a
JOIN ud b
  ON  a.device_id = b.device_id
  AND a.user_id <> b.user_id          -- 不跟自己比
GROUP BY a.user_id
HAVING COUNT(DISTINCT b.user_id) >= 2;
-- 样例数据（fraud）上的正确结果：
--   user_id | other_users
--   U03 | 2
--   U04 | 2
--   U05 | 2

-- =====================================================================
-- 第 7 题：Maturity curve：chargeback 要等多久才来齐（困难）
-- 用到的表：fraud.transactions、fraud.chargebacks
-- =====================================================================
-- 背景：label 要等多久才成熟？按交易的月份分组（cohort），看交易后 30 / 60 / 90 天内，分别有多少比例的交易收到了 fraud chargeback。
-- 要求：
--   · 只算 approved 的交易。
--   · 只看 fraud 类的 chargeback（'10.4'、'4837'）。一笔交易有好几次的话，用第一次的时间。
--   · cb_rate_30d = 在交易后 30 天内（含正好 30 天）收到第一次 fraud chargeback 的交易数 / 这个月的交易数。60d、90d 同理。
--   · 不用排除还没成熟的月份（但面试时要提到这个问题）。
-- 输出的列：
--   cohort_month：交易月份
--   txns：这个月 approved 的交易数
--   cb_rate_30d：30 天内的比例
--   cb_rate_60d：60 天内的比例
--   cb_rate_90d：90 天内的比例
-- 排序：按 cohort_month 从早到晚排序。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
WITH cb AS (                                -- 每笔交易只留第一次 fraud chargeback
  SELECT txn_id, MIN(cb_ts) AS first_cb_ts
  FROM fraud.chargebacks
  WHERE reason_code IN ('10.4', '4837')
  GROUP BY txn_id
)
SELECT
  TIMESTAMP_TRUNC(t.txn_ts, MONTH)                                           AS cohort_month,
  COUNT(*)                                                                   AS txns,
  AVG(IF(cb.first_cb_ts <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 30 DAY), 1, 0))  AS cb_rate_30d,
  AVG(IF(cb.first_cb_ts <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 60 DAY), 1, 0))  AS cb_rate_60d,
  AVG(IF(cb.first_cb_ts <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 90 DAY), 1, 0))  AS cb_rate_90d
FROM fraud.transactions t
LEFT JOIN cb ON cb.txn_id = t.txn_id
WHERE t.status = 'approved'
GROUP BY cohort_month
ORDER BY cohort_month;
-- 样例数据（fraud）上的正确结果：
--   cohort_month | txns | cb_rate_30d | cb_rate_60d | cb_rate_90d
--   2026-03-01 | 8 | 0.125 | 0.375 | 0.375

-- =====================================================================
-- 第 8 题：跨境交易的 fraud rate（简单）
-- 用到的表：fraud.transactions、fraud.txn_labels
-- =====================================================================
-- 背景：产品经理问：跨境交易（IP 国家和发卡国家不一样）是不是真的更危险？用 label 来回答。
-- 要求：
--   · 只用有 label 的交易（txn_labels 里有的）。
--   · 分三组：ip_country 是 NULL → 'unknown'；和 card_country 不一样 → 'cross_border'；一样 → 'domestic'。
--   · 每组算交易数和 fraud rate（is_fraud 的平均值）。
-- 输出的列：
--   segment：'cross_border'、'domestic' 或 'unknown'
--   txns：这组有 label 的交易数
--   fraud_rate：这组的 fraud 比例（小数）
-- 排序：不要求顺序。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
SELECT
  CASE
    WHEN t.ip_country IS NULL               THEN 'unknown'      -- NULL 先处理
    WHEN t.ip_country != t.card_country     THEN 'cross_border'
    ELSE 'domestic'
  END                AS segment,
  COUNT(*)           AS txns,
  AVG(l.is_fraud)    AS fraud_rate
FROM fraud.transactions t
JOIN fraud.txn_labels l ON l.txn_id = t.txn_id      -- 只要有 label 的
GROUP BY segment;
-- 样例数据（fraud）上的正确结果：
--   segment | txns | fraud_rate
--   cross_border | 3 | 1
--   domestic | 5 | 0.2

-- =====================================================================
-- 第 9 题：ATO 信号：新设备上的金额突然变大（困难）
-- 用到的表：fraud.transactions
-- =====================================================================
-- 背景：账户被盗后，坏人通常会换一个新设备，然后马上刷一笔大的。找出这样的交易。
-- 要求：
--   · 这笔交易是这个账户第一次用这个设备（和第 5 题的定义一样）。
--   · 这个账户之前至少有一笔交易（不管 approved 还是 declined）。
--   · 金额 ≥ 5 倍这个账户之前所有交易的平均金额（不含这一笔）。
-- 输出的列：
--   txn_id：交易编号
--   user_id：账户
--   amount：这笔的金额
--   prev_avg_amount：这个账户之前所有交易的平均金额
-- 排序：不要求顺序。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
WITH x AS (
  SELECT
    txn_id, user_id, amount,
    ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) AS device_rank,
    AVG(amount) OVER (
      PARTITION BY user_id
      ORDER BY txn_ts
      ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING     -- 之前所有交易，不含这一笔
    ) AS prev_avg_amount
  FROM fraud.transactions
)
SELECT txn_id, user_id, amount, prev_avg_amount
FROM x
WHERE device_rank = 1                   -- 第一次用这个设备
  AND prev_avg_amount IS NOT NULL       -- 之前有交易
  AND amount >= 5 * prev_avg_amount;
-- 样例数据（fraud）上的正确结果：
--   txn_id | user_id | amount | prev_avg_amount
--   T009 | U01 | 850 | 30.25

-- =====================================================================
-- 第 10 题：不同 threshold 下的 precision 和 recall（困难）
-- 用到的表：fraud.model_scores、fraud.txn_labels
-- =====================================================================
-- 背景：模型给每笔交易打了一个分数。我们要决定在哪里画线：分数 ≥ threshold 就报警。对比三个候选的 threshold。
-- 要求：
--   · 只用有 label 的交易。
--   · threshold 分别是 0.5、0.7、0.9。分数 ≥ threshold 就算报警（正好等于也算）。
--   · 对每个 threshold 算：报警了几笔、precision、recall。
-- 输出的列：
--   threshold：0.5 / 0.7 / 0.9
--   alerts：报警的笔数
--   precision：报警里真的是 fraud 的比例
--   recall：所有 fraud 里被报警的比例
-- 排序：按 threshold 从小到大排序。
--
-- ✏️ 你的答案写在这里：



-- ---------- 参考答案（先别看）----------
WITH base AS (                                -- 有 label 的交易 + 分数
  SELECT s.score, l.is_fraud
  FROM fraud.txn_labels l
  JOIN fraud.model_scores s ON s.txn_id = l.txn_id
),
thresholds AS (
  SELECT threshold FROM UNNEST([0.5, 0.7, 0.9]) AS threshold
)
SELECT
  t.threshold,
  COUNTIF(b.score >= t.threshold)                               AS alerts,
  SAFE_DIVIDE(COUNTIF(b.score >= t.threshold AND b.is_fraud = 1),
              COUNTIF(b.score >= t.threshold))                  AS precision,
  SAFE_DIVIDE(COUNTIF(b.score >= t.threshold AND b.is_fraud = 1),
              SUM(b.is_fraud))                                  AS recall
FROM thresholds t
CROSS JOIN base b
GROUP BY t.threshold
ORDER BY t.threshold;
-- 样例数据（fraud）上的正确结果：
--   threshold | alerts | precision | recall
--   0.5 | 4 | 0.75 | 0.75
--   0.7 | 3 | 0.6667 | 0.5
--   0.9 | 1 | 1 | 0.25
