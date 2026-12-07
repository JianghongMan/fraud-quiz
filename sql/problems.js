// 10 道 fraud SQL 题
// 每题：题目、输出要求、参考答案（BigQuery）、思路、提示、常见错误（mistakes 里的 SQL 用来"认出"你犯了哪种错）
(function (G) {
  const P = [];

  P.push({
    id: 1, title: "每月 fraud rate（按笔数和按金额）", level: "中等", tables: ["transactions", "chargebacks"],
    story: "风控负责人想看每个月的 fraud rate 趋势。fraud 的定义：这笔交易收到过至少一次 fraud 类的 chargeback（reason_code 是 '10.4' 或 '4837'）。",
    ask: [
      "只算 <b>approved</b> 的交易。",
      "只算 <b>label 已经成熟</b>的交易：<code>txn_ts</code> 要早于「今天减 90 天」。今天是 2026-12-06，用 <code>CURRENT_TIMESTAMP()</code>。",
      "按月汇总（月份用交易时间截到月）。"
    ],
    output: [
      ["month", "月份，比如 2026-03-01"],
      ["txns", "这个月 approved 的交易笔数"],
      ["fraud_txns", "其中是 fraud 的笔数"],
      ["fraud_rate_count", "fraud_txns / txns（小数，不是百分数）"],
      ["fraud_rate_dollar", "fraud 交易的金额 / 全部金额"]
    ],
    orderNote: "按 month 从早到晚排序。", orderMatters: true,
    hints: [
      "chargebacks 里一笔交易可能有好几行。先用一个 CTE 把 fraud 类 chargeback 的 txn_id 去重。",
      "用 transactions LEFT JOIN 这个 CTE。join 上了就是 fraud，没 join 上（NULL）就不是。",
      "BigQuery 里条件计数用 COUNTIF(...)，安全除法用 SAFE_DIVIDE(a, b)，截到月用 TIMESTAMP_TRUNC(txn_ts, MONTH)。",
      "成熟的条件：txn_ts < TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)。"
    ],
    answer: `WITH fraud_cb AS (                        -- 第 1 步：去重，一笔交易只算一次
  SELECT DISTINCT txn_id
  FROM chargebacks
  WHERE reason_code IN ('10.4', '4837')   -- 只算 fraud 类
)
SELECT
  TIMESTAMP_TRUNC(t.txn_ts, MONTH)                      AS month,
  COUNT(*)                                              AS txns,
  COUNTIF(f.txn_id IS NOT NULL)                         AS fraud_txns,
  SAFE_DIVIDE(COUNTIF(f.txn_id IS NOT NULL), COUNT(*))  AS fraud_rate_count,
  SAFE_DIVIDE(SUM(IF(f.txn_id IS NOT NULL, t.amount, 0)),
              SUM(t.amount))                            AS fraud_rate_dollar
FROM transactions t
LEFT JOIN fraud_cb f ON t.txn_id = f.txn_id
WHERE t.status = 'approved'
  AND t.txn_ts < TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)
GROUP BY month
ORDER BY month`,
    approach: [
      "<b>先定义分子和分母。</b>分母是成熟的 approved 交易；分子是其中有 fraud chargeback 的。",
      "<b>先去重再 join。</b>chargebacks 是一对多，不去重的话，T003 会被算两次，分子和分母都会变大。",
      "<b>用 LEFT JOIN。</b>没有 chargeback 的交易也要留在分母里。",
      "<b>过滤条件放对地方。</b>reason_code 的过滤放在 CTE 里。如果放在 LEFT JOIN 之后的 WHERE 里，没 join 上的行（NULL）会被丢掉，LEFT JOIN 就变成了 INNER JOIN。",
      "<b>按笔数和按金额都算。</b>两个数字可能讲不同的故事：少数几笔大额 fraud 会让金额 rate 很高。"
    ],
    talk: "First, I dedupe chargebacks, because one transaction can have several chargeback rows. I only keep fraud reason codes. Then I left join to approved transactions that are at least 90 days old, so the labels have time to mature. I report the rate by count and by dollars, because they can tell different stories.",
    mistakes: [
      { id: "no_dedupe", title: "chargebacks 没去重", why: "一笔交易可能有好几行 chargeback（比如 T003 有两行）。直接 join 会把这笔交易复制成两行，txns 和 fraud_txns 都多算了。先 SELECT DISTINCT txn_id 再 join。",
        sql: `SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS month, COUNT(*) AS txns, COUNTIF(c.txn_id IS NOT NULL) AS fraud_txns,
  SAFE_DIVIDE(COUNTIF(c.txn_id IS NOT NULL), COUNT(*)) AS a, SAFE_DIVIDE(SUM(IF(c.txn_id IS NOT NULL, t.amount, 0)), SUM(t.amount)) AS b
FROM transactions t LEFT JOIN chargebacks c ON t.txn_id = c.txn_id AND c.reason_code IN ('10.4', '4837')
WHERE t.status = 'approved' AND t.txn_ts < TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)
GROUP BY month ORDER BY month` },
      { id: "where_kills_left_join", title: "reason_code 的过滤写在了 WHERE 里，LEFT JOIN 变成了 INNER JOIN", why: "LEFT JOIN 之后，没有 chargeback 的交易 reason_code 是 NULL。WHERE reason_code IN (...) 会把这些行全部丢掉，结果只剩下 fraud 交易，fraud rate 变成 100%。过滤要放在 CTE 里，或者写在 ON 后面。",
        sql: `SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS month, COUNT(DISTINCT t.txn_id) AS txns, COUNT(DISTINCT c.txn_id) AS fraud_txns,
  SAFE_DIVIDE(COUNT(DISTINCT c.txn_id), COUNT(DISTINCT t.txn_id)) AS a, 1.0 AS b
FROM transactions t LEFT JOIN chargebacks c ON t.txn_id = c.txn_id
WHERE c.reason_code IN ('10.4', '4837') AND t.status = 'approved' AND t.txn_ts < TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)
GROUP BY month ORDER BY month` },
      { id: "no_reason", title: "没有只算 fraud 类的 reason code", why: "不是所有 chargeback 都是 fraud。T008 的 reason code 是 13.1（没收到货），是服务纠纷。要加 WHERE reason_code IN ('10.4', '4837')。",
        sql: `WITH f AS (SELECT DISTINCT txn_id FROM chargebacks)
SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS month, COUNT(*), COUNTIF(f.txn_id IS NOT NULL), SAFE_DIVIDE(COUNTIF(f.txn_id IS NOT NULL), COUNT(*)), SAFE_DIVIDE(SUM(IF(f.txn_id IS NOT NULL, t.amount, 0)), SUM(t.amount))
FROM transactions t LEFT JOIN f ON t.txn_id = f.txn_id
WHERE t.status = 'approved' AND t.txn_ts < TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY) GROUP BY month ORDER BY month` },
      { id: "include_declined", title: "分母里算进了被拒的交易", why: "被拒的交易钱没出去，不可能有 chargeback。把它们放进分母会让 fraud rate 看起来变低。加 WHERE status = 'approved'。",
        sql: `WITH f AS (SELECT DISTINCT txn_id FROM chargebacks WHERE reason_code IN ('10.4', '4837'))
SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS month, COUNT(*), COUNTIF(f.txn_id IS NOT NULL), SAFE_DIVIDE(COUNTIF(f.txn_id IS NOT NULL), COUNT(*)), SAFE_DIVIDE(SUM(IF(f.txn_id IS NOT NULL, t.amount, 0)), SUM(t.amount))
FROM transactions t LEFT JOIN f ON t.txn_id = f.txn_id
WHERE t.txn_ts < TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY) GROUP BY month ORDER BY month` },
      { id: "no_maturity", title: "没有排除还没成熟的交易", why: "最近 90 天的交易，chargeback 可能还没来。算进去会让最近几个月的 fraud rate 偏低。加 txn_ts < TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)。",
        sql: `WITH f AS (SELECT DISTINCT txn_id FROM chargebacks WHERE reason_code IN ('10.4', '4837'))
SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS month, COUNT(*), COUNTIF(f.txn_id IS NOT NULL), SAFE_DIVIDE(COUNTIF(f.txn_id IS NOT NULL), COUNT(*)), SAFE_DIVIDE(SUM(IF(f.txn_id IS NOT NULL, t.amount, 0)), SUM(t.amount))
FROM transactions t LEFT JOIN f ON t.txn_id = f.txn_id
WHERE t.status = 'approved' GROUP BY month ORDER BY month` }
    ],
    lint: [
      { re: /approved/i, absent: true, msg: "没看到 'approved'。分母应该只算批准的交易。" },
      { re: /10\.4|4837/, absent: true, msg: "没看到 '10.4' / '4837'。要只算 fraud 类的 chargeback。" },
      { re: /INTERVAL/i, absent: true, msg: "没看到 INTERVAL。要排除最近 90 天还没成熟的交易。" }
    ]
  });

  P.push({
    id: 2, title: "Velocity：这张卡过去 1 小时刷了几次", level: "中等", tables: ["transactions"],
    story: "模型需要一个 velocity feature：每笔交易发生前，同一张卡在过去 1 小时里刷了几次。被盗的卡常常在很短的时间里被连续使用。",
    ask: [
      "对 <b>每一笔</b>交易（不管 approved 还是 declined）都算。",
      "数同一张卡（<code>card_id</code>）在 <code>[txn_ts − 1 小时, txn_ts)</code> 里的其他交易。",
      "正好 1 小时前的那笔<b>算</b>；同一秒的交易<b>不算</b>（因为分不出谁先谁后）；当前这笔<b>不算</b>。"
    ],
    output: [["txn_id", "交易编号"], ["txns_prev_1h", "同一张卡在这笔之前 1 小时内的交易笔数"]],
    orderNote: "不要求顺序。", orderMatters: false,
    hints: [
      "这是一个「按时间」的窗口，不是「按行数」的窗口。ROWS BETWEEN 5 PRECEDING 是前 5 行，不是前 5 分钟。",
      "BigQuery 的 RANGE 窗口要求 ORDER BY 是数字。用 UNIX_SECONDS(txn_ts) 把时间变成秒。",
      "窗口写成 RANGE BETWEEN 3600 PRECEDING AND 1 PRECEDING，就自动不含当前这笔和同一秒的交易。",
      "另一种写法：self-join，条件是 t2.txn_ts >= TIMESTAMP_SUB(t1.txn_ts, INTERVAL 1 HOUR) AND t2.txn_ts < t1.txn_ts。记得用 LEFT JOIN。"
    ],
    answer: `SELECT
  txn_id,
  COUNT(*) OVER (
    PARTITION BY card_id
    ORDER BY UNIX_SECONDS(txn_ts)                    -- 时间变成秒，RANGE 才能按秒算
    RANGE BETWEEN 3600 PRECEDING AND 1 PRECEDING     -- 前 1 小时，不含当前这一秒
  ) AS txns_prev_1h
FROM transactions

-- 另一种写法：self-join（任何数据库都能用）
-- SELECT t1.txn_id, COUNT(t2.txn_id) AS txns_prev_1h
-- FROM transactions t1
-- LEFT JOIN transactions t2
--   ON  t2.card_id = t1.card_id
--   AND t2.txn_ts >= TIMESTAMP_SUB(t1.txn_ts, INTERVAL 1 HOUR)
--   AND t2.txn_ts <  t1.txn_ts
-- GROUP BY t1.txn_id`,
    approach: [
      "<b>按卡分组（PARTITION BY card_id）。</b>被盗的卡可能在好几个账户上用，所以按卡而不是按账户。",
      "<b>用时间窗口，不用行数窗口。</b>RANGE 配上 UNIX_SECONDS，就是「前 3600 秒」。",
      "<b>不含当前这笔。</b>模型上线时，这个 feature 要在交易发生之前算出来。含了当前这笔或未来的交易，就是 leakage。",
      "<b>self-join 写法要用 LEFT JOIN 和 COUNT(t2.txn_id)。</b>INNER JOIN 会把「过去 1 小时没有交易」的行丢掉；COUNT(t2.txn_id) 不算 NULL，所以没匹配到就是 0。"
    ],
    talk: "I partition by card and order by the timestamp in seconds. Then I count rows in the previous 3,600 seconds. I stop one second before the current row, because the feature must only use data from before the transaction. Otherwise I would leak future information into the model.",
    mistakes: [
      { id: "includes_current", title: "把当前这笔也算进去了", why: "窗口写到了 CURRENT ROW，所以每个数字都多了 1。改成 ... AND 1 PRECEDING。",
        sql: `SELECT txn_id, COUNT(*) OVER (PARTITION BY card_id ORDER BY UNIX_SECONDS(txn_ts) RANGE BETWEEN 3600 PRECEDING AND CURRENT ROW) FROM transactions` },
      { id: "minus_one", title: "用 CURRENT ROW 再减 1，同一秒的交易被算进去了", why: "RANGE ... AND CURRENT ROW 会把同一秒的其他交易也包括进来（T013 和 T014 同一秒）。减 1 只减掉了自己，没减掉同一秒的另一笔。直接用 AND 1 PRECEDING。self-join 写 t2.txn_ts <= t1.txn_ts AND t2.txn_id <> t1.txn_id 也是同一个问题。",
        sql: `SELECT txn_id, COUNT(*) OVER (PARTITION BY card_id ORDER BY UNIX_SECONDS(txn_ts) RANGE BETWEEN 3600 PRECEDING AND CURRENT ROW) - 1 FROM transactions` },
      { id: "rows_not_range", title: "用了 ROWS（行数）而不是 RANGE（时间）", why: "ROWS BETWEEN 3600 PRECEDING 是「前 3600 行」，不管时间隔了多久。要用 RANGE，并且 ORDER BY UNIX_SECONDS(txn_ts)。",
        sql: `SELECT txn_id, COUNT(*) OVER (PARTITION BY card_id ORDER BY txn_ts ROWS BETWEEN 3600 PRECEDING AND 1 PRECEDING) FROM transactions` },
      { id: "by_user", title: "按账户分组，而不是按卡", why: "题目问的是同一张卡。被盗的卡会在好几个账户上用（测试数据里 C08 被 U08 和 U17 用了）。PARTITION BY card_id。",
        sql: `SELECT txn_id, COUNT(*) OVER (PARTITION BY user_id ORDER BY UNIX_SECONDS(txn_ts) RANGE BETWEEN 3600 PRECEDING AND 1 PRECEDING) FROM transactions` },
      { id: "inner_self_join", title: "self-join 用了 INNER JOIN，0 次的交易不见了", why: "过去 1 小时没有交易的那些行，INNER JOIN 匹配不到，就被丢掉了。改成 LEFT JOIN，并且用 COUNT(t2.txn_id)。",
        sql: `SELECT t1.txn_id, COUNT(*) FROM transactions t1 JOIN transactions t2 ON t2.card_id = t1.card_id AND t2.txn_ts >= TIMESTAMP_SUB(t1.txn_ts, INTERVAL 1 HOUR) AND t2.txn_ts < t1.txn_ts GROUP BY t1.txn_id` },
      { id: "strict_boundary", title: "正好 1 小时前的那笔没算进去", why: "题目说正好 1 小时前的要算（T011 在 T012 前正好 1 小时）。self-join 要写 >=，不是 >；窗口写 3600 PRECEDING，不是 3599。",
        sql: `SELECT t1.txn_id, COUNT(t2.txn_id) FROM transactions t1 LEFT JOIN transactions t2 ON t2.card_id = t1.card_id AND t2.txn_ts > TIMESTAMP_SUB(t1.txn_ts, INTERVAL 1 HOUR) AND t2.txn_ts < t1.txn_ts GROUP BY t1.txn_id` }
    ],
    lint: [
      { re: /\bROWS\s+BETWEEN/i, msg: "你用了 ROWS BETWEEN。ROWS 是按行数，不是按时间。这道题要的是「过去 1 小时」。" },
      { re: /PARTITION\s+BY\s+user_id/i, msg: "你按 user_id 分组了。题目问的是同一张卡（card_id）。" }
    ]
  });

  P.push({
    id: 3, title: "Card testing：找出被试卡的商户和小时", level: "简单", tables: ["transactions"],
    story: "坏人买了一批被盗的卡号，在某个商户上用很小的金额一张一张试，看哪张能用。特征是：很多张不同的卡、金额很小、大部分被拒。",
    ask: [
      "只看金额 <b>小于 $2</b> 的交易（$2.00 不算）。",
      "按商户和小时（交易时间截到小时）分组。",
      "保留：不同的卡 <b>≥ 3 张</b>，并且 decline rate <b>&gt; 0.5</b>（正好 0.5 不算）。",
      "decline rate = 这组里被拒的笔数 / 这组的笔数。"
    ],
    output: [["merchant_id", "商户"], ["hr", "小时，比如 2026-03-11 03:00:00"], ["distinct_cards", "不同的卡有几张"], ["decline_rate", "被拒的比例（小数）"]],
    orderNote: "按 distinct_cards 从大到小（不检查顺序）。", orderMatters: false,
    hints: [
      "截到小时：TIMESTAMP_TRUNC(txn_ts, HOUR)。",
      "「不同的卡」要用 COUNT(DISTINCT card_id)。同一张卡刷两次只算一张。",
      "先在一个 CTE 里算好每组的指标，外面再用 WHERE 过滤。这样比在 HAVING 里重复写公式好读。"
    ],
    answer: `WITH hourly AS (
  SELECT
    merchant_id,
    TIMESTAMP_TRUNC(txn_ts, HOUR)                        AS hr,
    COUNT(DISTINCT card_id)                              AS distinct_cards,
    SAFE_DIVIDE(COUNTIF(status = 'declined'), COUNT(*))  AS decline_rate
  FROM transactions
  WHERE amount < 2                     -- 试卡通常用很小的金额
  GROUP BY merchant_id, hr
)
SELECT *
FROM hourly
WHERE distinct_cards >= 3
  AND decline_rate > 0.5
ORDER BY distinct_cards DESC`,
    approach: [
      "<b>先缩小范围：</b>只看小额交易。",
      "<b>再分组：</b>商户 × 小时。",
      "<b>数「不同的卡」：</b>COUNT(DISTINCT card_id)。坏人试的是很多张卡，不是一张卡刷很多次。",
      "<b>阈值从历史分布来。</b>面试时说：3 张和 0.5 只是例子，真实工作中我会看历史上正常商户的分布，再定阈值。"
    ],
    talk: "I filter to small transactions, then group by merchant and hour. For each group, I count distinct cards and the decline rate. Many distinct cards with mostly declines is the classic card testing pattern. In practice, I would set the thresholds from the historical distribution, not pick them by hand.",
    mistakes: [
      { id: "count_rows", title: "数的是交易笔数，不是不同的卡", why: "同一张卡刷了两次，COUNT(*) 会算 2。题目要的是不同的卡，用 COUNT(DISTINCT card_id)。",
        sql: `WITH h AS (SELECT merchant_id, TIMESTAMP_TRUNC(txn_ts, HOUR) AS hr, COUNT(*) AS n, COUNT(DISTINCT card_id) AS c, SAFE_DIVIDE(COUNTIF(status = 'declined'), COUNT(*)) AS d FROM transactions WHERE amount < 2 GROUP BY 1, 2)
SELECT merchant_id, hr, c, d FROM h WHERE n >= 3 AND d > 0.5` },
      { id: "count_rows_out", title: "distinct_cards 这一列输出的是笔数", why: "这一列要的是 COUNT(DISTINCT card_id)，不是 COUNT(*)。",
        sql: `WITH h AS (SELECT merchant_id, TIMESTAMP_TRUNC(txn_ts, HOUR) AS hr, COUNT(*) AS n, COUNT(DISTINCT card_id) AS c, SAFE_DIVIDE(COUNTIF(status = 'declined'), COUNT(*)) AS d FROM transactions WHERE amount < 2 GROUP BY 1, 2)
SELECT merchant_id, hr, n, d FROM h WHERE c >= 3 AND d > 0.5` },
      { id: "amount_lte", title: "金额写成了 <= 2", why: "题目说小于 $2，$2.00 不算。用 amount < 2。",
        sql: `WITH h AS (SELECT merchant_id, TIMESTAMP_TRUNC(txn_ts, HOUR) AS hr, COUNT(DISTINCT card_id) AS c, SAFE_DIVIDE(COUNTIF(status = 'declined'), COUNT(*)) AS d FROM transactions WHERE amount <= 2 GROUP BY 1, 2)
SELECT * FROM h WHERE c >= 3 AND d > 0.5` },
      { id: "decline_gte", title: "decline rate 写成了 >= 0.5", why: "题目说大于 0.5，正好 0.5 的不算（测试数据里 M10 正好是 0.5）。",
        sql: `WITH h AS (SELECT merchant_id, TIMESTAMP_TRUNC(txn_ts, HOUR) AS hr, COUNT(DISTINCT card_id) AS c, SAFE_DIVIDE(COUNTIF(status = 'declined'), COUNT(*)) AS d FROM transactions WHERE amount < 2 GROUP BY 1, 2)
SELECT * FROM h WHERE c >= 3 AND d >= 0.5` },
      { id: "no_amount", title: "没有只看小额交易", why: "试卡的特征是小金额。要加 WHERE amount < 2。",
        sql: `WITH h AS (SELECT merchant_id, TIMESTAMP_TRUNC(txn_ts, HOUR) AS hr, COUNT(DISTINCT card_id) AS c, SAFE_DIVIDE(COUNTIF(status = 'declined'), COUNT(*)) AS d FROM transactions GROUP BY 1, 2)
SELECT * FROM h WHERE c >= 3 AND d > 0.5` }
    ],
    lint: [
      { re: /COUNT\s*\(\s*DISTINCT\s+card_id/i, absent: true, msg: "没看到 COUNT(DISTINCT card_id)。题目要的是「不同的卡」有几张。" },
      { re: /amount\s*<=\s*2/i, msg: "你写了 amount <= 2。题目说小于 $2。" }
    ]
  });

  P.push({
    id: 4, title: "规则回测：R123 的 precision、recall", level: "中等", tables: ["transactions", "rule_hits", "txn_labels"],
    story: "规则 R123（深夜大额）上线一段时间了。老板问：这条规则好不好？用有 label 的交易来评估。",
    ask: [
      "只用 <code>txn_labels</code> 里有的交易（有 label 才知道对错）。",
      "flagged = 这笔交易被 <b>R123</b> 命中过（不管命中几次）。",
      "precision = flagged 里真的是 fraud 的比例；recall = 所有 fraud 里被 flagged 的比例。",
      "dollar_recall = 被 flagged 的 fraud 金额 / 所有 fraud 金额。"
    ],
    output: [["precision", "精确率"], ["recall", "召回率（按笔数）"], ["dollar_recall", "召回率（按金额）"], ["good_txns_flagged", "被误伤的好交易有几笔"]],
    orderNote: "只有一行。", orderMatters: false,
    hints: [
      "rule_hits 里同一笔交易可能被记了两次（系统重试）。先 SELECT DISTINCT txn_id ... WHERE rule_id = 'R123'。",
      "从 txn_labels 出发，LEFT JOIN 这个 hits CTE，算一个 flagged = 0/1 的列。",
      "有了 flagged 和 is_fraud 两个 0/1 的列，SUM(flagged * is_fraud) 就是 TP。"
    ],
    answer: `WITH hits AS (                             -- 去重：同一笔可能被记两次
  SELECT DISTINCT txn_id
  FROM rule_hits
  WHERE rule_id = 'R123'
),
base AS (                                  -- 每笔有 label 的交易：有没有被命中
  SELECT
    l.txn_id, l.is_fraud, t.amount,
    IF(h.txn_id IS NOT NULL, 1, 0) AS flagged
  FROM txn_labels l
  JOIN transactions t ON t.txn_id = l.txn_id
  LEFT JOIN hits h    ON h.txn_id = l.txn_id
)
SELECT
  SAFE_DIVIDE(SUM(flagged * is_fraud), SUM(flagged))                    AS precision,
  SAFE_DIVIDE(SUM(flagged * is_fraud), SUM(is_fraud))                   AS recall,
  SAFE_DIVIDE(SUM(flagged * is_fraud * amount), SUM(is_fraud * amount)) AS dollar_recall,
  SUM(flagged * (1 - is_fraud))                                         AS good_txns_flagged
FROM base`,
    approach: [
      "<b>从 label 表出发。</b>只有有 label 的交易才能判断对错。",
      "<b>先给 rule_hits 去重，并且只留 R123。</b>",
      "<b>做成两个 0/1 列：</b>flagged 和 is_fraud。然后 TP = SUM(flagged × is_fraud)，FP = SUM(flagged × (1 − is_fraud))。",
      "<b>面试追问：</b>如果这条规则在线上已经 decline 了交易，那些交易没有 label，precision 就算不准。应该用 shadow mode 或 holdout 的数据来回测。"
    ],
    talk: "I start from the label table, because I can only judge transactions that have a label. I dedupe the rule hits and make a flagged column. Then precision is true positives over flagged, and recall is true positives over all fraud. One caveat: if the rule already blocked transactions, those have no labels. So I would backtest on shadow mode or holdout data.",
    mistakes: [
      { id: "no_dedupe_hits", title: "rule_hits 没去重", why: "T003 被 R123 记了两次（系统重试）。直接 join 会把 T003 算两次，precision 和 recall 都被拉高。先 SELECT DISTINCT txn_id。",
        sql: `WITH b AS (SELECT l.is_fraud, t.amount, IF(h.txn_id IS NOT NULL, 1, 0) AS f FROM txn_labels l JOIN transactions t ON t.txn_id = l.txn_id LEFT JOIN rule_hits h ON h.txn_id = l.txn_id AND h.rule_id = 'R123')
SELECT SAFE_DIVIDE(SUM(f * is_fraud), SUM(f)), SAFE_DIVIDE(SUM(f * is_fraud), SUM(is_fraud)), SAFE_DIVIDE(SUM(f * is_fraud * amount), SUM(is_fraud * amount)), SUM(f * (1 - is_fraud)) FROM b` },
      { id: "all_rules", title: "没有只看 R123", why: "rule_hits 里还有 R201 的命中。要加 WHERE rule_id = 'R123'。",
        sql: `WITH h AS (SELECT DISTINCT txn_id FROM rule_hits), b AS (SELECT l.is_fraud, t.amount, IF(h.txn_id IS NOT NULL, 1, 0) AS f FROM txn_labels l JOIN transactions t ON t.txn_id = l.txn_id LEFT JOIN h ON h.txn_id = l.txn_id)
SELECT SAFE_DIVIDE(SUM(f * is_fraud), SUM(f)), SAFE_DIVIDE(SUM(f * is_fraud), SUM(is_fraud)), SAFE_DIVIDE(SUM(f * is_fraud * amount), SUM(is_fraud * amount)), SUM(f * (1 - is_fraud)) FROM b` },
      { id: "unlabeled_as_good", title: "把没有 label 的交易当成了好交易", why: "被拒的交易（比如 T013）也被 R123 命中了，但它没有 label。不能把 NULL 当成 0（好人），否则 precision 会偏低。从 txn_labels 出发，只用有 label 的交易。",
        sql: `WITH h AS (SELECT DISTINCT txn_id FROM rule_hits WHERE rule_id = 'R123'), b AS (SELECT COALESCE(l.is_fraud, 0) AS is_fraud, t.amount, IF(h.txn_id IS NOT NULL, 1, 0) AS f FROM transactions t LEFT JOIN txn_labels l ON t.txn_id = l.txn_id LEFT JOIN h ON h.txn_id = t.txn_id)
SELECT SAFE_DIVIDE(SUM(f * is_fraud), SUM(f)), SAFE_DIVIDE(SUM(f * is_fraud), SUM(is_fraud)), SAFE_DIVIDE(SUM(f * is_fraud * amount), SUM(is_fraud * amount)), SUM(f * (1 - is_fraud)) FROM b` },
      { id: "swap_pr", title: "precision 和 recall 写反了", why: "precision 的分母是「被 flagged 的」，recall 的分母是「真的是 fraud 的」。",
        sql: `WITH h AS (SELECT DISTINCT txn_id FROM rule_hits WHERE rule_id = 'R123'), b AS (SELECT l.is_fraud, t.amount, IF(h.txn_id IS NOT NULL, 1, 0) AS f FROM txn_labels l JOIN transactions t ON t.txn_id = l.txn_id LEFT JOIN h ON h.txn_id = l.txn_id)
SELECT SAFE_DIVIDE(SUM(f * is_fraud), SUM(is_fraud)), SAFE_DIVIDE(SUM(f * is_fraud), SUM(f)), SAFE_DIVIDE(SUM(f * is_fraud * amount), SUM(is_fraud * amount)), SUM(f * (1 - is_fraud)) FROM b` }
    ],
    lint: [
      { re: /R123/, absent: true, msg: "没看到 'R123'。要只看这一条规则。" },
      { re: /txn_labels/i, absent: true, msg: "没用到 txn_labels。没有 label 就不知道规则判断得对不对。" }
    ]
  });

  P.push({
    id: 5, title: "新设备 + 距离上一笔多久", level: "中等", tables: ["transactions"],
    story: "ATO（账户被盗）的经典信号：在一个新设备上下单，而且这个账户已经很久没用了。给每笔交易算两个 feature。",
    ask: [
      "<code>is_first_txn_on_device</code>：这是不是<b>这个账户</b>第一次用<b>这个设备</b>？是 = 1，不是 = 0。别的账户用过这个设备不影响。",
      "<code>mins_since_prev_txn</code>：距离<b>这个账户</b>的上一笔交易过了几分钟（取整数，向下取整）。第一笔交易是 NULL。",
      "所有交易都算（不管 approved 还是 declined）。"
    ],
    output: [["txn_id", "交易编号"], ["is_first_txn_on_device", "1 或 0"], ["mins_since_prev_txn", "分钟数，第一笔是 NULL"]],
    orderNote: "不要求顺序。", orderMatters: false,
    hints: [
      "「第一次用这个设备」= 在 (user_id, device_id) 这个组合里按时间排第 1。用 ROW_NUMBER()。",
      "「上一笔」用 LAG(txn_ts) OVER (PARTITION BY user_id ORDER BY txn_ts)。",
      "两个时间差几分钟：TIMESTAMP_DIFF(later, earlier, MINUTE)。注意参数顺序：晚的在前。"
    ],
    answer: `SELECT
  txn_id,
  IF(ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) = 1, 1, 0)
                                                   AS is_first_txn_on_device,
  TIMESTAMP_DIFF(
    txn_ts,
    LAG(txn_ts) OVER (PARTITION BY user_id ORDER BY txn_ts),
    MINUTE
  )                                                AS mins_since_prev_txn
FROM transactions`,
    approach: [
      "<b>新设备：</b>按 (账户, 设备) 分组，按时间排，排第 1 的就是第一次。必须同时按账户和设备分组，因为「U07 第一次用 D08」和「U01 有没有用过 D08」没关系。",
      "<b>距离上一笔：</b>按账户分组，LAG 拿到上一笔的时间，再用 TIMESTAMP_DIFF 算差。",
      "<b>第一笔没有上一笔：</b>LAG 返回 NULL，TIMESTAMP_DIFF 也是 NULL，这是对的，不要填 0。",
      "<b>为什么不用「设备和上一笔不一样」：</b>用户换回以前用过的旧设备（测试数据里的 T026），不能算新设备。"
    ],
    talk: "For the new-device flag, I use ROW_NUMBER partitioned by user and device. The first row in each group is the first time that user used that device. For the gap, I use LAG on the timestamp, partitioned by user. A new device plus a long gap plus a big amount is a classic account takeover signal.",
    mistakes: [
      { id: "device_only", title: "只按设备分组，没按账户", why: "U07 是第一次用 D08，但 U01 之前用过。只按 device_id 分组，U07 的 T010 就不算新设备了。要 PARTITION BY user_id, device_id。",
        sql: `SELECT txn_id, IF(ROW_NUMBER() OVER (PARTITION BY device_id ORDER BY txn_ts) = 1, 1, 0), TIMESTAMP_DIFF(txn_ts, LAG(txn_ts) OVER (PARTITION BY user_id ORDER BY txn_ts), MINUTE) FROM transactions` },
      { id: "lag_device", title: "用「设备和上一笔不一样」来判断新设备", why: "用户换回以前用过的设备（比如 U01 的 T026 回到 D01），不是新设备。要看这个设备以前有没有用过，不是看上一笔用的是什么。",
        sql: `SELECT txn_id, IF(LAG(device_id) OVER (PARTITION BY user_id ORDER BY txn_ts) IS NULL OR LAG(device_id) OVER (PARTITION BY user_id ORDER BY txn_ts) != device_id, 1, 0), TIMESTAMP_DIFF(txn_ts, LAG(txn_ts) OVER (PARTITION BY user_id ORDER BY txn_ts), MINUTE) FROM transactions` },
      { id: "diff_reversed", title: "TIMESTAMP_DIFF 的参数顺序反了", why: "TIMESTAMP_DIFF(a, b, MINUTE) 是 a − b。要写 TIMESTAMP_DIFF(txn_ts, 上一笔的时间, MINUTE)，不然得到负数。",
        sql: `SELECT txn_id, IF(ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) = 1, 1, 0), TIMESTAMP_DIFF(LAG(txn_ts) OVER (PARTITION BY user_id ORDER BY txn_ts), txn_ts, MINUTE) FROM transactions` },
      { id: "null_to_zero", title: "第一笔交易填了 0，应该是 NULL", why: "第一笔没有上一笔，「距离上一笔多久」是未知的，不是 0 分钟。0 分钟意思是「刚刚还刷过一笔」，会让模型以为这是高频交易。",
        sql: `SELECT txn_id, IF(ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) = 1, 1, 0), IFNULL(TIMESTAMP_DIFF(txn_ts, LAG(txn_ts) OVER (PARTITION BY user_id ORDER BY txn_ts), MINUTE), 0) FROM transactions` },
      { id: "lag_by_card", title: "上一笔是按卡找的，不是按账户", why: "题目问的是同一个账户的上一笔。PARTITION BY user_id。",
        sql: `SELECT txn_id, IF(ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) = 1, 1, 0), TIMESTAMP_DIFF(txn_ts, LAG(txn_ts) OVER (PARTITION BY card_id ORDER BY txn_ts), MINUTE) FROM transactions` }
    ],
    lint: [
      { re: /\bLAG\s*\(/i, absent: true, msg: "没看到 LAG。「上一笔」通常用 LAG 来拿。" }
    ]
  });

  P.push({
    id: 6, title: "Linkage：和很多账户共用设备的账户", level: "中等", tables: ["transactions"],
    story: "fraud 团伙常常用同一台设备开很多账户。找出和很多其他账户共用过设备的账户。",
    ask: [
      "两个账户在同一个 <code>device_id</code> 上都下过单，就算它们「共用设备」。",
      "对每个账户，数有多少个<b>不同的其他账户</b>和它共用过至少一个设备（不算自己）。",
      "只保留这个数 <b>≥ 2</b> 的账户。"
    ],
    output: [["user_id", "账户"], ["other_users", "和它共用过设备的其他账户有几个"]],
    orderNote: "不要求顺序。", orderMatters: false,
    hints: [
      "先做一张 (user_id, device_id) 去重的小表。",
      "这张表和自己 join：设备一样，账户不一样。",
      "两个账户可能共用了好几个设备。数的时候要 COUNT(DISTINCT 另一个账户)。"
    ],
    answer: `WITH ud AS (                          -- 每个 (账户, 设备) 只留一行
  SELECT DISTINCT user_id, device_id
  FROM transactions
)
SELECT
  a.user_id,
  COUNT(DISTINCT b.user_id) AS other_users
FROM ud a
JOIN ud b
  ON  a.device_id = b.device_id
  AND a.user_id <> b.user_id          -- 不跟自己比
GROUP BY a.user_id
HAVING COUNT(DISTINCT b.user_id) >= 2`,
    approach: [
      "<b>先去重：</b>一个账户在一个设备上下了 10 单，也只算一次「用过」。",
      "<b>self-join：</b>同一个设备、不同的账户，就是一条「边」。",
      "<b>数不同的账户：</b>两个账户共用了两个设备，还是只算 1 个其他账户。",
      "<b>面试追问：</b>这是 graph 分析的入门版。账户是点，共用设备是边。真实工作中会用 connected components 找出整个团伙。还要小心网吧、家里共用的 iPad 这种好人共用的情况。"
    ],
    talk: "I first dedupe user and device pairs. Then I self-join on device, excluding the same user. For each user, I count distinct other users. This is a simple version of graph analysis. In practice, I would use connected components to find the whole fraud ring. Shared devices are a signal, but families and internet cafes also share devices.",
    mistakes: [
      { id: "count_star", title: "数的是匹配的行数，不是不同的账户", why: "U13 和 U14 共用了两个设备（D14、D15），COUNT(*) 会算成 2。要 COUNT(DISTINCT b.user_id)。",
        sql: `WITH ud AS (SELECT DISTINCT user_id, device_id FROM transactions)
SELECT a.user_id, COUNT(*) FROM ud a JOIN ud b ON a.device_id = b.device_id AND a.user_id <> b.user_id GROUP BY a.user_id HAVING COUNT(*) >= 2` },
      { id: "no_self_exclusion", title: "没有排除自己", why: "self-join 的时候，账户会和自己匹配上。要加 a.user_id <> b.user_id。",
        sql: `WITH ud AS (SELECT DISTINCT user_id, device_id FROM transactions)
SELECT a.user_id, COUNT(DISTINCT b.user_id) FROM ud a JOIN ud b ON a.device_id = b.device_id GROUP BY a.user_id HAVING COUNT(DISTINCT b.user_id) >= 2` },
      { id: "count_star_raw", title: "直接用交易表 join，没去重，COUNT(*) 爆炸", why: "交易表 join 自己，每一对交易都会匹配一行。要先把 (user_id, device_id) 去重，或者至少用 COUNT(DISTINCT)。",
        sql: `SELECT a.user_id, COUNT(*) FROM transactions a JOIN transactions b ON a.device_id = b.device_id AND a.user_id <> b.user_id GROUP BY a.user_id HAVING COUNT(*) >= 2` }
    ],
    lint: [
      { re: /<>|!=/, absent: true, msg: "没看到 <> 或 !=。self-join 的时候要排除账户自己。" }
    ]
  });

  P.push({
    id: 7, title: "Maturity curve：chargeback 要等多久才来齐", level: "困难", tables: ["transactions", "chargebacks"],
    story: "label 要等多久才成熟？按交易的月份分组（cohort），看交易后 30 / 60 / 90 天内，分别有多少比例的交易收到了 fraud chargeback。",
    ask: [
      "只算 <b>approved</b> 的交易。",
      "只看 fraud 类的 chargeback（'10.4'、'4837'）。一笔交易有好几次的话，用<b>第一次</b>的时间。",
      "cb_rate_30d = 在交易后 30 天内（含正好 30 天）收到第一次 fraud chargeback 的交易数 / 这个月的交易数。60d、90d 同理。",
      "不用排除还没成熟的月份（但面试时要提到这个问题）。"
    ],
    output: [["cohort_month", "交易月份"], ["txns", "这个月 approved 的交易数"], ["cb_rate_30d", "30 天内的比例"], ["cb_rate_60d", "60 天内的比例"], ["cb_rate_90d", "90 天内的比例"]],
    orderNote: "按 cohort_month 从早到晚排序。", orderMatters: true,
    hints: [
      "先做一个 CTE：每笔交易的第一次 fraud chargeback 时间 = MIN(cb_ts)，GROUP BY txn_id。",
      "用 transactions LEFT JOIN 这个 CTE。没有 chargeback 的交易也要在分母里。",
      "AVG(IF(first_cb_ts <= TIMESTAMP_ADD(txn_ts, INTERVAL 30 DAY), 1, 0)) 就是比例。NULL 的比较结果是 NULL，IF 会走到 0。"
    ],
    answer: `WITH cb AS (                                -- 每笔交易只留第一次 fraud chargeback
  SELECT txn_id, MIN(cb_ts) AS first_cb_ts
  FROM chargebacks
  WHERE reason_code IN ('10.4', '4837')
  GROUP BY txn_id
)
SELECT
  TIMESTAMP_TRUNC(t.txn_ts, MONTH)                                           AS cohort_month,
  COUNT(*)                                                                   AS txns,
  AVG(IF(cb.first_cb_ts <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 30 DAY), 1, 0))  AS cb_rate_30d,
  AVG(IF(cb.first_cb_ts <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 60 DAY), 1, 0))  AS cb_rate_60d,
  AVG(IF(cb.first_cb_ts <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 90 DAY), 1, 0))  AS cb_rate_90d
FROM transactions t
LEFT JOIN cb ON cb.txn_id = t.txn_id
WHERE t.status = 'approved'
GROUP BY cohort_month
ORDER BY cohort_month`,
    approach: [
      "<b>一笔交易一个时间：</b>先 GROUP BY txn_id 取 MIN(cb_ts)，既去重，又拿到第一次的时间。",
      "<b>先过滤 reason code 再取 MIN。</b>如果先取 MIN 再过滤，一笔先来 13.1、后来 10.4 的交易（T016）会拿错时间。",
      "<b>LEFT JOIN 保留分母。</b>没有 chargeback 的交易比较结果是 NULL，IF 返回 0。",
      "<b>面试要提：</b>最近几个月的 cohort 还没过满 90 天，cb_rate_90d 会偏低。要排除或标出来。在样例数据里，只看 30 天会少算三分之二的 fraud。"
    ],
    talk: "I take the first fraud chargeback date for each transaction. Then I group transactions by month and measure what share got a chargeback within 30, 60, and 90 days. This shows how long labels take to mature. Recent cohorts have not had 90 days yet, so I would exclude or flag them.",
    mistakes: [
      { id: "no_reason", title: "没有只算 fraud 类的 reason code", why: "T016 先来了一个 13.1（没收到货），后来才来 10.4。不过滤的话，第一次的时间会拿成 13.1 的时间，30 天的比例被算高了。",
        sql: `WITH cb AS (SELECT txn_id, MIN(cb_ts) AS f FROM chargebacks GROUP BY txn_id)
SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS m, COUNT(*), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 30 DAY), 1, 0)), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 60 DAY), 1, 0)), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 90 DAY), 1, 0))
FROM transactions t LEFT JOIN cb ON cb.txn_id = t.txn_id WHERE t.status = 'approved' GROUP BY m ORDER BY m` },
      { id: "max_ts", title: "用了 MAX(cb_ts)，应该是 MIN", why: "我们关心的是 chargeback 第一次来的时间。T003 第一次在 23 天后，第二轮在 66 天后。用 MAX 会以为它 30 天内没来。",
        sql: `WITH cb AS (SELECT txn_id, MAX(cb_ts) AS f FROM chargebacks WHERE reason_code IN ('10.4', '4837') GROUP BY txn_id)
SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS m, COUNT(*), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 30 DAY), 1, 0)), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 60 DAY), 1, 0)), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 90 DAY), 1, 0))
FROM transactions t LEFT JOIN cb ON cb.txn_id = t.txn_id WHERE t.status = 'approved' GROUP BY m ORDER BY m` },
      { id: "no_dedupe", title: "chargebacks 没去重，直接 join", why: "T003 有两行 chargeback，直接 join 会让 T003 变成两行，分母变大。先 GROUP BY txn_id 取 MIN(cb_ts)。",
        sql: `SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS m, COUNT(*), AVG(IF(c.cb_ts <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 30 DAY), 1, 0)), AVG(IF(c.cb_ts <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 60 DAY), 1, 0)), AVG(IF(c.cb_ts <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 90 DAY), 1, 0))
FROM transactions t LEFT JOIN chargebacks c ON c.txn_id = t.txn_id AND c.reason_code IN ('10.4', '4837') WHERE t.status = 'approved' GROUP BY m ORDER BY m` },
      { id: "inner_join", title: "用了 INNER JOIN，分母只剩下有 chargeback 的交易", why: "没有 chargeback 的交易也要在分母里。用 LEFT JOIN。",
        sql: `WITH cb AS (SELECT txn_id, MIN(cb_ts) AS f FROM chargebacks WHERE reason_code IN ('10.4', '4837') GROUP BY txn_id)
SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS m, COUNT(*), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 30 DAY), 1, 0)), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 60 DAY), 1, 0)), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 90 DAY), 1, 0))
FROM transactions t JOIN cb ON cb.txn_id = t.txn_id WHERE t.status = 'approved' GROUP BY m ORDER BY m` },
      { id: "include_declined", title: "分母里算进了被拒的交易", why: "被拒的交易不会有 chargeback。加 WHERE status = 'approved'。",
        sql: `WITH cb AS (SELECT txn_id, MIN(cb_ts) AS f FROM chargebacks WHERE reason_code IN ('10.4', '4837') GROUP BY txn_id)
SELECT TIMESTAMP_TRUNC(t.txn_ts, MONTH) AS m, COUNT(*), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 30 DAY), 1, 0)), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 60 DAY), 1, 0)), AVG(IF(cb.f <= TIMESTAMP_ADD(t.txn_ts, INTERVAL 90 DAY), 1, 0))
FROM transactions t LEFT JOIN cb ON cb.txn_id = t.txn_id GROUP BY m ORDER BY m` }
    ],
    lint: [
      { re: /\bMIN\s*\(\s*\w*\.?cb_ts/i, absent: true, msg: "没看到 MIN(cb_ts)。一笔交易有好几次 chargeback 时，要用第一次的时间。" }
    ]
  });

  P.push({
    id: 8, title: "跨境交易的 fraud rate", level: "简单", tables: ["transactions", "txn_labels"],
    story: "产品经理问：跨境交易（IP 国家和发卡国家不一样）是不是真的更危险？用 label 来回答。",
    ask: [
      "只用有 label 的交易（<code>txn_labels</code> 里有的）。",
      "分三组：<code>ip_country</code> 是 NULL → <b>'unknown'</b>；和 <code>card_country</code> 不一样 → <b>'cross_border'</b>；一样 → <b>'domestic'</b>。",
      "每组算交易数和 fraud rate（is_fraud 的平均值）。"
    ],
    output: [["segment", "'cross_border'、'domestic' 或 'unknown'"], ["txns", "这组有 label 的交易数"], ["fraud_rate", "这组的 fraud 比例（小数）"]],
    orderNote: "不要求顺序。", orderMatters: false,
    hints: [
      "用 CASE WHEN 分组。NULL 的判断要写在最前面。",
      "为什么？因为 NULL != 'US' 的结果不是 TRUE，是 NULL。它会掉进 ELSE，被当成 domestic。",
      "is_fraud 是 0/1，所以 AVG(is_fraud) 就是 fraud rate。"
    ],
    answer: `SELECT
  CASE
    WHEN t.ip_country IS NULL               THEN 'unknown'      -- NULL 先处理
    WHEN t.ip_country != t.card_country     THEN 'cross_border'
    ELSE 'domestic'
  END                AS segment,
  COUNT(*)           AS txns,
  AVG(l.is_fraud)    AS fraud_rate
FROM transactions t
JOIN txn_labels l ON l.txn_id = t.txn_id      -- 只要有 label 的
GROUP BY segment`,
    approach: [
      "<b>用 INNER JOIN 到 label 表：</b>自动只留下有 label 的交易（被拒的、还没成熟的都没有 label）。",
      "<b>NULL 要单独处理：</b>在 SQL 里，NULL 和任何东西比较的结果都是 NULL，不是 TRUE 也不是 FALSE。如果不先判断 IS NULL，它会掉进 ELSE。",
      "<b>面试追问：</b>跨境的 fraud rate 高，不代表要拒绝所有跨境交易。留学生、出差的人都是跨境。要看 fraud rate 高多少、量有多大、误伤的成本是多少。"
    ],
    talk: "I join to the label table so I only use transactions with a known outcome. I split them into cross-border, domestic, and unknown. I handle null IP country first, because a null comparison is not true or false. Then the fraud rate is just the average of the fraud flag.",
    mistakes: [
      { id: "null_domestic", title: "ip_country 是 NULL 的被当成了 domestic", why: "NULL != 'US' 的结果是 NULL，CASE / IF 会走到 ELSE，所以 T031 被分到了 domestic。要先写 WHEN ip_country IS NULL THEN 'unknown'。",
        sql: `SELECT IF(t.ip_country != t.card_country, 'cross_border', 'domestic') AS s, COUNT(*), AVG(l.is_fraud) FROM transactions t JOIN txn_labels l ON l.txn_id = t.txn_id GROUP BY s` },
      { id: "unlabeled_zero", title: "把没有 label 的交易当成了 0（不是 fraud）", why: "被拒的、还没成熟的交易没有 label，不能当成好交易。用 JOIN txn_labels，只留下有 label 的。",
        sql: `SELECT CASE WHEN t.ip_country IS NULL THEN 'unknown' WHEN t.ip_country != t.card_country THEN 'cross_border' ELSE 'domestic' END AS s, COUNT(*), AVG(COALESCE(l.is_fraud, 0)) FROM transactions t LEFT JOIN txn_labels l ON l.txn_id = t.txn_id GROUP BY s` },
      { id: "left_join_count", title: "LEFT JOIN 之后，txns 把没有 label 的也数进去了", why: "AVG 会自动跳过 NULL，所以 fraud_rate 是对的；但 COUNT(*) 把没有 label 的交易也数了。用 JOIN，或者 COUNT(l.txn_id)。",
        sql: `SELECT CASE WHEN t.ip_country IS NULL THEN 'unknown' WHEN t.ip_country != t.card_country THEN 'cross_border' ELSE 'domestic' END AS s, COUNT(*), AVG(l.is_fraud) FROM transactions t LEFT JOIN txn_labels l ON l.txn_id = t.txn_id GROUP BY s` }
    ],
    lint: [
      { re: /IS\s+NULL/i, absent: true, msg: "没看到 IS NULL。ip_country 可能是 NULL，要单独分成 'unknown'。" }
    ]
  });

  P.push({
    id: 9, title: "ATO 信号：新设备上的金额突然变大", level: "困难", tables: ["transactions"],
    story: "账户被盗后，坏人通常会换一个新设备，然后马上刷一笔大的。找出这样的交易。",
    ask: [
      "这笔交易是这个账户<b>第一次用这个设备</b>（和第 5 题的定义一样）。",
      "这个账户<b>之前</b>至少有一笔交易（不管 approved 还是 declined）。",
      "金额 <b>≥ 5 倍</b>这个账户之前所有交易的平均金额（不含这一笔）。"
    ],
    output: [["txn_id", "交易编号"], ["user_id", "账户"], ["amount", "这笔的金额"], ["prev_avg_amount", "这个账户之前所有交易的平均金额"]],
    orderNote: "不要求顺序。", orderMatters: false,
    hints: [
      "先在一个 CTE 里给每笔交易算两样东西：在 (user_id, device_id) 里排第几（ROW_NUMBER），以及之前的平均金额。",
      "「之前所有交易的平均，不含这一笔」：AVG(amount) OVER (PARTITION BY user_id ORDER BY txn_ts ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)。",
      "第一笔交易没有之前的交易，平均是 NULL。外面过滤 prev_avg_amount IS NOT NULL。",
      "window function 的结果不能直接放在 WHERE 里。要么套一层 CTE，要么用 BigQuery 的 QUALIFY。"
    ],
    answer: `WITH x AS (
  SELECT
    txn_id, user_id, amount,
    ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) AS device_rank,
    AVG(amount) OVER (
      PARTITION BY user_id
      ORDER BY txn_ts
      ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING     -- 之前所有交易，不含这一笔
    ) AS prev_avg_amount
  FROM transactions
)
SELECT txn_id, user_id, amount, prev_avg_amount
FROM x
WHERE device_rank = 1                   -- 第一次用这个设备
  AND prev_avg_amount IS NOT NULL       -- 之前有交易
  AND amount >= 5 * prev_avg_amount`,
    approach: [
      "<b>拆成两个 feature：</b>是不是新设备（ROW_NUMBER）、之前的平均金额（AVG 窗口）。",
      "<b>窗口不含当前这笔：</b>如果把 $850 自己算进平均里，平均会被拉高，信号就没了。这里用 ROWS 是对的，因为题目要的是「之前所有交易」，不是一段时间。",
      "<b>window function 不能直接写在 WHERE 里：</b>先放进 CTE，外面再过滤。BigQuery 也可以用 QUALIFY。",
      "<b>面试追问：</b>5 倍是拍脑袋的。真实工作中我会看好人和坏人在这个比例上的分布，找一个误伤可以接受的阈值。"
    ],
    talk: "I build two features with window functions. ROW_NUMBER over user and device tells me if this is a new device. A running average, ending one row before the current one, gives the user's normal spend. Then I flag transactions on a new device that are at least five times the usual amount. I exclude the current row from the average, because the big amount would hide itself.",
    mistakes: [
      { id: "avg_includes_current", title: "平均金额把这一笔自己也算进去了", why: "窗口写到了 CURRENT ROW（或者用了默认的窗口）。$850 自己被算进平均，平均变大，就到不了 5 倍了。用 ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING。",
        sql: `WITH x AS (SELECT txn_id, user_id, amount, ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) AS r, AVG(amount) OVER (PARTITION BY user_id ORDER BY txn_ts) AS a, COUNT(*) OVER (PARTITION BY user_id ORDER BY txn_ts) AS n FROM transactions)
SELECT txn_id, user_id, amount, a FROM x WHERE r = 1 AND n > 1 AND amount >= 5 * a` },
      { id: "strict_gt", title: "写成了 > 5 倍，正好 5 倍的漏掉了", why: "题目说 ≥ 5 倍。测试数据里 T033 正好是 5 倍（$500 vs 平均 $100）。",
        sql: `WITH x AS (SELECT txn_id, user_id, amount, ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) AS r, AVG(amount) OVER (PARTITION BY user_id ORDER BY txn_ts ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS a FROM transactions)
SELECT txn_id, user_id, amount, a FROM x WHERE r = 1 AND a IS NOT NULL AND amount > 5 * a` },
      { id: "whole_avg", title: "用的是这个账户所有交易的平均（包括未来的）", why: "AVG(amount) OVER (PARTITION BY user_id) 没有 ORDER BY，算的是这个账户全部交易的平均，包括以后的交易。这是 leakage。要加 ORDER BY 和 ROWS ... 1 PRECEDING。",
        sql: `WITH x AS (SELECT txn_id, user_id, amount, ROW_NUMBER() OVER (PARTITION BY user_id, device_id ORDER BY txn_ts) AS r, AVG(amount) OVER (PARTITION BY user_id) AS a, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY txn_ts) AS k FROM transactions)
SELECT txn_id, user_id, amount, a FROM x WHERE r = 1 AND k > 1 AND amount >= 5 * a` },
      { id: "no_new_device", title: "没有要求是新设备", why: "题目要的是「新设备 + 金额变大」两个条件同时满足。只看金额会把老设备上的正常大额消费也抓进来。",
        sql: `WITH x AS (SELECT txn_id, user_id, amount, AVG(amount) OVER (PARTITION BY user_id ORDER BY txn_ts ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS a FROM transactions)
SELECT txn_id, user_id, amount, a FROM x WHERE a IS NOT NULL AND amount >= 5 * a` }
    ],
    lint: [
      { re: /1\s+PRECEDING/i, absent: true, msg: "没看到 1 PRECEDING。之前的平均金额不应该包含这一笔。" }
    ]
  });

  P.push({
    id: 10, title: "不同 threshold 下的 precision 和 recall", level: "困难", tables: ["model_scores", "txn_labels"],
    story: "模型给每笔交易打了一个分数。我们要决定在哪里画线：分数 ≥ threshold 就报警。对比三个候选的 threshold。",
    ask: [
      "只用有 label 的交易。",
      "threshold 分别是 <b>0.5、0.7、0.9</b>。分数 <b>≥</b> threshold 就算报警（正好等于也算）。",
      "对每个 threshold 算：报警了几笔、precision、recall。"
    ],
    output: [["threshold", "0.5 / 0.7 / 0.9"], ["alerts", "报警的笔数"], ["precision", "报警里真的是 fraud 的比例"], ["recall", "所有 fraud 里被报警的比例"]],
    orderNote: "按 threshold 从小到大排序。", orderMatters: true,
    hints: [
      "先做一个 threshold 的小表：BigQuery 写 SELECT threshold FROM UNNEST([0.5, 0.7, 0.9]) AS threshold。",
      "把这个小表和「有 label 的交易 + 分数」CROSS JOIN。每笔交易在每个 threshold 下都有一行。",
      "然后 GROUP BY threshold，用 COUNTIF(score >= threshold) 数报警。"
    ],
    answer: `WITH base AS (                                -- 有 label 的交易 + 分数
  SELECT s.score, l.is_fraud
  FROM txn_labels l
  JOIN model_scores s ON s.txn_id = l.txn_id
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
ORDER BY t.threshold`,
    approach: [
      "<b>CROSS JOIN 一张 threshold 小表：</b>一条 SQL 就能同时算好几个 threshold，不用写三遍。",
      "<b>只用有 label 的交易：</b>被拒的交易没有 label，不知道对错。",
      "<b>看取舍：</b>threshold 越高，precision 越高，recall 越低。在样例数据里，0.5 时 precision 和 recall 都是 0.75；0.9 时 precision 是 1，但 recall 只有 0.25。",
      "<b>面试追问：</b>选哪个 threshold，要看审核团队一天能审多少单（alerts），以及漏掉一笔 fraud 和误伤一个好人分别值多少钱。"
    ],
    talk: "I cross join a small table of thresholds with the labeled transactions. For each threshold, I count alerts and compute precision and recall. As the threshold goes up, precision goes up and recall goes down. I would pick the threshold based on review capacity and the dollar cost of misses versus false positives.",
    mistakes: [
      { id: "strict_gt", title: "用了 > threshold，正好等于的漏掉了", why: "题目说 ≥ threshold 就报警。测试数据里 T011 的分数正好是 0.70。",
        sql: `WITH b AS (SELECT s.score, l.is_fraud FROM txn_labels l JOIN model_scores s ON s.txn_id = l.txn_id), th AS (SELECT threshold FROM UNNEST([0.5, 0.7, 0.9]) AS threshold)
SELECT th.threshold, COUNTIF(b.score > th.threshold), SAFE_DIVIDE(COUNTIF(b.score > th.threshold AND b.is_fraud = 1), COUNTIF(b.score > th.threshold)), SAFE_DIVIDE(COUNTIF(b.score > th.threshold AND b.is_fraud = 1), SUM(b.is_fraud)) FROM th CROSS JOIN b GROUP BY th.threshold ORDER BY th.threshold` },
      { id: "include_unlabeled", title: "把没有 label 的交易也算进来了", why: "model_scores 里每笔交易都有分数，包括被拒的。它们没有 label，不能当成好交易。从 txn_labels 出发 JOIN model_scores。",
        sql: `WITH b AS (SELECT s.score, COALESCE(l.is_fraud, 0) AS is_fraud FROM model_scores s LEFT JOIN txn_labels l ON s.txn_id = l.txn_id), th AS (SELECT threshold FROM UNNEST([0.5, 0.7, 0.9]) AS threshold)
SELECT th.threshold, COUNTIF(b.score >= th.threshold), SAFE_DIVIDE(COUNTIF(b.score >= th.threshold AND b.is_fraud = 1), COUNTIF(b.score >= th.threshold)), SAFE_DIVIDE(COUNTIF(b.score >= th.threshold AND b.is_fraud = 1), SUM(b.is_fraud)) FROM th CROSS JOIN b GROUP BY th.threshold ORDER BY th.threshold` },
      { id: "swap_pr", title: "precision 和 recall 写反了", why: "precision 的分母是报警的笔数；recall 的分母是全部 fraud 的笔数。",
        sql: `WITH b AS (SELECT s.score, l.is_fraud FROM txn_labels l JOIN model_scores s ON s.txn_id = l.txn_id), th AS (SELECT threshold FROM UNNEST([0.5, 0.7, 0.9]) AS threshold)
SELECT th.threshold, COUNTIF(b.score >= th.threshold), SAFE_DIVIDE(COUNTIF(b.score >= th.threshold AND b.is_fraud = 1), SUM(b.is_fraud)), SAFE_DIVIDE(COUNTIF(b.score >= th.threshold AND b.is_fraud = 1), COUNTIF(b.score >= th.threshold)) FROM th CROSS JOIN b GROUP BY th.threshold ORDER BY th.threshold` }
    ],
    lint: [
      { re: /score\s*>\s*(?!=)/i, msg: "你写了 score > ...。题目说正好等于 threshold 也算报警，用 >=。" }
    ]
  });

  G.SQL_PROBLEMS = P;
})(typeof window !== "undefined" ? window : globalThis);
