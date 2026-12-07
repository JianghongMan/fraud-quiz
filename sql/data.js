// 表结构、每个 column 的意思、三套测试数据
// 测试 1 = 样例数据（题目里能看到）；测试 2 = 边界情况（提交后才看到）；测试 3 = 随机生成的大数据
(function (G) {
  const NOW = "2026-12-06 00:00:00"; // 题目里的"今天"。CURRENT_TIMESTAMP() 会被换成这个时间

  const SCHEMA = [
    {
      name: "transactions",
      title: "交易表",
      grain: "一行 = 一笔支付请求（不管被批准还是被拒）。主键是 txn_id。",
      cols: [
        ["txn_id", "STRING", "交易编号，每笔唯一", "'T003'", "主键，用来和其他表 join"],
        ["user_id", "STRING", "下单的账户", "'U02'", "一个人可以有多个账户"],
        ["card_id", "STRING", "用的哪张卡（tokenize 过，不是真卡号）", "'C02'", "一张卡也可能被多个账户用（被盗卡常见）"],
        ["merchant_id", "STRING", "收钱的商户", "'M03'", ""],
        ["device_id", "STRING", "下单用的设备（device fingerprint）", "'D02'", "一个设备被很多账户用 = 可疑"],
        ["amount", "NUMERIC", "交易金额（美元）", "1200.00", "钱用 NUMERIC，不用 FLOAT64"],
        ["txn_ts", "TIMESTAMP", "交易时间，UTC", "2026-03-10 02:05:00", "ts = timestamp"],
        ["status", "STRING", "'approved' 或 'declined'", "'approved'", "被拒的交易没有 chargeback，也没有 label"],
        ["ip_country", "STRING", "下单 IP 所在国家（可能是 NULL）", "'NG'", "用 VPN 会不准"],
        ["card_country", "STRING", "发卡行所在国家", "'US'", "和 ip_country 不同 = 跨境"]
      ]
    },
    {
      name: "chargebacks",
      title: "拒付表",
      grain: "一行 = 一次拒付事件。一笔交易可能有多行（多轮争议），join 前要去重。",
      cols: [
        ["txn_id", "STRING", "被拒付的交易", "'T003'", "不唯一"],
        ["cb_ts", "TIMESTAMP", "收到这次 chargeback 的时间", "2026-04-02 10:00:00", "通常在交易后 30–90 天"],
        ["reason_code", "STRING", "拒付原因代码", "'10.4'", "'10.4'（Visa）和 '4837'（Mastercard）算 fraud；'13.1' 是没收到货，不算"],
        ["cb_amount", "NUMERIC", "被拒付的金额", "1200.00", "可能小于交易金额"]
      ]
    },
    {
      name: "rule_hits",
      title: "规则命中表",
      grain: "一行 = 一条规则命中一笔交易一次。系统重试时同一条规则可能记两次。",
      cols: [
        ["txn_id", "STRING", "哪笔交易", "'T003'", "不唯一"],
        ["rule_id", "STRING", "哪条规则", "'R123'", "R123 = 深夜大额；R201 = 试卡"],
        ["hit_ts", "TIMESTAMP", "命中时间", "2026-03-10 02:05:01", ""]
      ]
    },
    {
      name: "txn_labels",
      title: "标签表",
      grain: "一行 = 一笔已经成熟的 approved 交易的最终判定。被拒的交易不在这张表里。",
      cols: [
        ["txn_id", "STRING", "哪笔交易", "'T003'", "主键"],
        ["is_fraud", "INT64", "1 = fraud，0 = 正常", "1", "来源：fraud chargeback + 持卡人报案 + 人工审核"]
      ]
    },
    {
      name: "model_scores",
      title: "模型分数表",
      grain: "一行 = 模型给一笔交易打的分。每笔交易（包括被拒的）都有一行。",
      cols: [
        ["txn_id", "STRING", "哪笔交易", "'T003'", "主键"],
        ["score", "FLOAT64", "fraud 概率分数，0 到 1，越高越可疑", "0.92", "score ≥ threshold 就报警"]
      ]
    }
  ];

  // 列顺序：txn_id, user_id, card_id, merchant_id, device_id, amount, txn_ts, status, ip_country, card_country
  const sample = {
    transactions: [
      ["T001", "U01", "C01", "M01", "D01", 42.5, "2026-03-02 09:15:00", "approved", "US", "US"],
      ["T002", "U01", "C01", "M02", "D01", 18.0, "2026-03-05 19:40:00", "approved", "US", "US"],
      ["T003", "U02", "C02", "M03", "D02", 1200.0, "2026-03-10 02:05:00", "approved", "NG", "US"],
      ["T004", "U02", "C02", "M03", "D02", 980.0, "2026-03-10 02:12:00", "approved", "NG", "US"],
      ["T005", "U03", "C03", "M09", "D07", 1.0, "2026-03-11 03:00:05", "declined", "RU", "US"],
      ["T006", "U04", "C04", "M09", "D07", 1.0, "2026-03-11 03:00:09", "declined", "RU", "GB"],
      ["T007", "U05", "C05", "M09", "D07", 1.0, "2026-03-11 03:00:14", "approved", "RU", "US"],
      ["T008", "U06", "C06", "M04", "D03", 65.0, "2026-03-15 01:30:00", "approved", "US", "US"],
      ["T009", "U01", "C01", "M05", "D08", 850.0, "2026-03-20 23:50:00", "approved", "US", "US"],
      ["T010", "U07", "C07", "M01", "D08", 300.0, "2026-03-21 08:10:00", "approved", "US", "US"]
    ],
    chargebacks: [
      ["T003", "2026-04-02 10:00:00", "10.4", 1200.0],
      ["T003", "2026-05-15 08:00:00", "10.4", 1200.0],
      ["T004", "2026-04-20 09:00:00", "10.4", 980.0],
      ["T008", "2026-04-05 14:00:00", "13.1", 65.0],
      ["T009", "2026-05-01 16:00:00", "4837", 850.0]
    ],
    rule_hits: [
      ["T003", "R123", "2026-03-10 02:05:01"],
      ["T003", "R123", "2026-03-10 02:05:03"],
      ["T004", "R123", "2026-03-10 02:12:01"],
      ["T005", "R201", "2026-03-11 03:00:06"],
      ["T006", "R201", "2026-03-11 03:00:10"],
      ["T008", "R123", "2026-03-15 01:30:01"]
    ],
    txn_labels: [
      ["T001", 0], ["T002", 0], ["T003", 1], ["T004", 1], ["T007", 1], ["T008", 0], ["T009", 1], ["T010", 0]
    ],
    model_scores: [
      ["T001", 0.05], ["T002", 0.10], ["T003", 0.92], ["T004", 0.88], ["T005", 0.75],
      ["T006", 0.81], ["T007", 0.45], ["T008", 0.72], ["T009", 0.66], ["T010", 0.30]
    ]
  };

  const STORIES = [
    "<b>CNP 盗刷（T003、T004）：</b>美国卡，IP 在尼日利亚，凌晨 7 分钟内刷两笔大额。都来了 fraud chargeback。T003 的 chargeback 有两行（第二轮争议）。",
    "<b>Card testing（T005–T007）：</b>商户 M09 在 9 秒内收到 3 张不同卡的 $1 交易，同一个设备 D07。2 笔被拒，1 笔通过。T007 后来被报案（label = 1），但没有 chargeback。",
    "<b>好人被误伤（T008）：</b>上夜班的护士凌晨买东西，命中 R123。后来说没收到货（13.1），这不是 fraud，label = 0。",
    "<b>ATO 账户被盗（T009）：</b>U01 平时小额消费，沉睡 15 天后在新设备 D08 上刷了 $850。",
    "<b>设备共用（T010）：</b>第二天另一个账户 U07 也在 D08 上下单。"
  ];

  // 测试 2：样例数据 + 专门设计的边界情况
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const edge = clone(sample);
  edge.transactions.push(
    // 1 小时边界：T012 正好在 T011 后 1 小时（算），T013 在 T012 后 1 小时零 1 秒（不算）；T013、T014 同一秒、同一张卡
    ["T011", "U08", "C08", "M06", "D09", 500.0, "2026-04-01 10:00:00", "approved", "US", "US"],
    ["T012", "U08", "C08", "M06", "D09", 20.0, "2026-04-01 11:00:00", "approved", "US", "US"],
    ["T013", "U08", "C08", "M06", "D09", 30.0, "2026-04-01 12:00:01", "declined", "US", "US"],
    ["T014", "U17", "C08", "M06", "D19", 25.0, "2026-04-01 12:00:01", "approved", "US", "US"],
    // 同一张卡 C08 被另一个账户 U17 用（被盗卡）
    ["T034", "U17", "C08", "M06", "D19", 300.0, "2026-04-01 10:30:00", "approved", "US", "US"],
    // 还没成熟的交易（离"今天"不到 90 天）
    ["T015", "U09", "C09", "M07", "D10", 400.0, "2026-10-15 09:00:00", "approved", "US", "US"],
    // 先来一个 13.1，后来又来一个 10.4
    ["T016", "U10", "C10", "M07", "D11", 100.0, "2026-04-10 12:00:00", "approved", "US", "US"],
    // 试卡：M10 同一张卡刷两次，decline rate 正好 0.5（不算）
    ["T018", "U11", "C11", "M10", "D12", 1.5, "2026-04-02 05:10:00", "declined", "RU", "US"],
    ["T019", "U11", "C12", "M10", "D12", 1.5, "2026-04-02 05:12:00", "declined", "RU", "US"],
    ["T020", "U11", "C13", "M10", "D12", 1.5, "2026-04-02 05:15:00", "approved", "RU", "US"],
    ["T021", "U11", "C13", "M10", "D12", 1.5, "2026-04-02 05:20:00", "approved", "RU", "US"],
    // 试卡：M11 只有 2 张不同的小额卡（行数是 3），另一笔正好 $2.00
    ["T022", "U12", "C14", "M11", "D13", 1.0, "2026-04-03 06:01:00", "declined", "RU", "US"],
    ["T023", "U12", "C14", "M11", "D13", 1.0, "2026-04-03 06:02:00", "declined", "RU", "US"],
    ["T024", "U12", "C15", "M11", "D13", 1.0, "2026-04-03 06:03:00", "declined", "RU", "US"],
    ["T025", "U12", "C16", "M11", "D13", 2.0, "2026-04-03 06:04:00", "declined", "RU", "US"],
    // 回到旧设备不算新设备
    ["T026", "U01", "C01", "M01", "D01", 30.0, "2026-04-05 10:00:00", "approved", "US", "US"],
    // 两个账户共用两个设备（不同的账户只有 1 个）
    ["T027", "U13", "C17", "M01", "D14", 40.0, "2026-04-06 10:00:00", "approved", "US", "US"],
    ["T028", "U14", "C18", "M01", "D14", 40.0, "2026-04-06 11:00:00", "approved", "US", "US"],
    ["T029", "U13", "C17", "M01", "D15", 40.0, "2026-04-06 12:00:00", "approved", "US", "US"],
    ["T030", "U14", "C18", "M01", "D15", 40.0, "2026-04-06 13:00:00", "approved", "US", "US"],
    // ip_country 是 NULL
    ["T031", "U15", "C19", "M02", "D16", 60.0, "2026-04-07 10:00:00", "approved", null, "US"],
    // 新设备上金额正好是之前平均的 5 倍
    ["T032", "U16", "C20", "M02", "D17", 100.0, "2026-04-08 10:00:00", "approved", "US", "US"],
    ["T033", "U16", "C20", "M02", "D18", 500.0, "2026-04-09 10:00:00", "approved", "US", "US"],
    // 老设备上的大额消费（不是新设备，不算 ATO 信号）
    ["T039", "U16", "C20", "M02", "D17", 2000.0, "2026-04-10 10:00:00", "approved", "US", "US"],
    // 试卡：M12 同一张卡试了两次，4 笔、3 张不同的卡、3 笔被拒
    ["T035", "U18", "C21", "M12", "D20", 0.5, "2026-04-04 07:01:00", "declined", "RU", "US"],
    ["T036", "U18", "C21", "M12", "D20", 0.5, "2026-04-04 07:02:00", "declined", "RU", "US"],
    ["T037", "U18", "C22", "M12", "D20", 0.5, "2026-04-04 07:03:00", "declined", "RU", "US"],
    ["T038", "U18", "C23", "M12", "D20", 0.5, "2026-04-04 07:04:00", "approved", "RU", "US"]
  );
  edge.chargebacks.push(
    ["T015", "2026-11-20 10:00:00", "10.4", 400.0],
    ["T016", "2026-04-15 10:00:00", "13.1", 100.0],
    ["T016", "2026-05-20 10:00:00", "10.4", 100.0],
    ["T020", "2026-05-01 10:00:00", "10.4", 1.5]
  );
  edge.rule_hits.push(
    ["T011", "R123", "2026-04-01 10:00:01"],
    ["T011", "R123", "2026-04-01 10:00:02"],
    ["T013", "R123", "2026-04-01 12:00:02"],
    ["T016", "R123", "2026-04-10 12:00:01"],
    ["T018", "R201", "2026-04-02 05:10:01"],
    ["T019", "R201", "2026-04-02 05:12:01"],
    ["T020", "R201", "2026-04-02 05:15:01"]
  );
  edge.txn_labels.push(
    ["T011", 0], ["T012", 0], ["T014", 0], ["T016", 1], ["T020", 1], ["T021", 1], ["T026", 0],
    ["T027", 0], ["T028", 0], ["T029", 0], ["T030", 0], ["T031", 1], ["T032", 0], ["T033", 1], ["T034", 1], ["T038", 1], ["T039", 0]
  );
  edge.model_scores.push(
    ["T011", 0.70], ["T012", 0.20], ["T013", 0.60], ["T014", 0.15], ["T015", 0.80], ["T016", 0.95],
    ["T018", 0.85], ["T019", 0.86], ["T020", 0.55], ["T021", 0.52], ["T022", 0.90], ["T023", 0.91],
    ["T024", 0.92], ["T025", 0.40], ["T026", 0.08], ["T027", 0.10], ["T028", 0.12], ["T029", 0.11],
    ["T030", 0.13], ["T031", 0.65], ["T032", 0.20], ["T033", 0.90], ["T034", 0.50], ["T035", 0.88], ["T036", 0.89], ["T037", 0.87], ["T038", 0.60], ["T039", 0.30]
  );

  // 测试 3：随机生成（固定种子，每次都一样）
  function randomData() {
    let s = 20261206;
    const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const pad = (n) => String(n).padStart(2, "0");
    const fmt = (ms) => { const d = new Date(ms); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()) + " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds()); };
    const start = Date.UTC(2026, 0, 1), span = Date.UTC(2026, 10, 30) - start;
    const now = Date.UTC(2026, 11, 6);
    const d = { transactions: [], chargebacks: [], rule_hits: [], txn_labels: [], model_scores: [] };
    const countries = ["US", "US", "US", "US", "GB", "NG", "RU", "CA", null];
    let n = 0;
    const add = (u, c, m, dev, amt, ts, status, ip, cc, fraud) => {
      n++;
      const id = "R" + String(n).padStart(4, "0");
      d.transactions.push([id, u, c, m, dev, Math.round(amt * 100) / 100, fmt(ts), status, ip, cc]);
      const score = Math.min(0.99, Math.max(0.01, (fraud ? 0.55 : 0.2) + (rnd() - 0.5) * 0.6));
      d.model_scores.push([id, Math.round(score * 100) / 100]);
      if (status === "approved") {
        if (now - ts > 90 * 864e5) d.txn_labels.push([id, fraud ? 1 : 0]);
        if (fraud && rnd() < 0.8) {
          const k = 1 + Math.floor(rnd() * 2);
          for (let i = 0; i < k; i++) {
            const cbt = ts + (10 + rnd() * 100) * 864e5 + i * 20 * 864e5;
            if (cbt < now) d.chargebacks.push([id, fmt(cbt), pick(["10.4", "4837", "10.4"]), Math.round(amt * 100) / 100]);
          }
        } else if (!fraud && rnd() < 0.03) {
          const cbt = ts + (15 + rnd() * 60) * 864e5;
          if (cbt < now) d.chargebacks.push([id, fmt(cbt), "13.1", Math.round(amt * 100) / 100]);
        }
      }
      const night = new Date(ts).getUTCHours() < 5;
      if (amt >= 50 && night) {
        d.rule_hits.push([id, "R123", fmt(ts + 1000)]);
        if (rnd() < 0.2) d.rule_hits.push([id, "R123", fmt(ts + 2000)]);
      }
      return ts;
    };
    // 普通用户
    for (let u = 1; u <= 60; u++) {
      const uid = "U" + (100 + u), card = "C" + (100 + u), home = pick(["US", "US", "US", "GB", "CA"]);
      const devs = ["D" + (100 + u), "D" + (300 + u)];
      let ts = start + rnd() * span * 0.3;
      const k = 2 + Math.floor(rnd() * 6);
      for (let i = 0; i < k && ts < start + span; i++) {
        const fraud = rnd() < 0.08;
        const dev = fraud ? "D9" + Math.floor(rnd() * 5) : pick(devs);
        add(uid, card, "M" + (10 + Math.floor(rnd() * 15)), dev, fraud ? 200 + rnd() * 1500 : 5 + rnd() * 150,
            ts, rnd() < 0.1 ? "declined" : "approved", fraud ? pick(countries) : (rnd() < 0.05 ? null : home), home, fraud);
        ts += (rnd() < 0.3 ? rnd() * 7200e3 : rnd() * 20 * 864e5);
      }
    }
    // 三次试卡攻击
    for (let a = 0; a < 3; a++) {
      const m = "M" + (40 + a), t0 = start + rnd() * span, k = 3 + Math.floor(rnd() * 6);
      for (let i = 0; i < k; i++) {
        add("U" + (500 + a * 20 + i), "C" + (500 + a * 20 + i), m, "D8" + a, 0.5 + rnd(), t0 + i * 40e3,
            rnd() < 0.7 ? "declined" : "approved", "RU", "US", true);
      }
    }
    return d;
  }

  G.SQL_DATA = { NOW, SCHEMA, STORIES, datasets: { sample, edge, random: randomData() } };
})(typeof window !== "undefined" ? window : globalThis);
