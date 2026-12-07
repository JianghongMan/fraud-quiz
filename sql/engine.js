// 评估引擎：BigQuery → DuckDB 翻译、建表、比较结果、诊断错误
// 不依赖浏览器：传进来一个 run(sql) 函数（返回 {columns:[{name,type}], rows:[[...]]}）就能用
(function (G) {
  const TABLES = ["transactions", "chargebacks", "rule_hits", "txn_labels", "model_scores"];
  const COLTYPES = {
    transactions: ["txn_id VARCHAR", "user_id VARCHAR", "card_id VARCHAR", "merchant_id VARCHAR", "device_id VARCHAR",
      "amount DECIMAL(12,2)", "txn_ts TIMESTAMP", "status VARCHAR", "ip_country VARCHAR", "card_country VARCHAR"],
    chargebacks: ["txn_id VARCHAR", "cb_ts TIMESTAMP", "reason_code VARCHAR", "cb_amount DECIMAL(12,2)"],
    rule_hits: ["txn_id VARCHAR", "rule_id VARCHAR", "hit_ts TIMESTAMP"],
    txn_labels: ["txn_id VARCHAR", "is_fraud BIGINT"],
    model_scores: ["txn_id VARCHAR", "score DOUBLE"]
  };

  // ---------- 建表 ----------
  function lit(v) {
    if (v === null || v === undefined) return "NULL";
    if (typeof v === "number") return String(v);
    return "'" + String(v).replace(/'/g, "''") + "'";
  }
  function loadSQL(name, ds) {
    const out = [];
    TABLES.forEach((t) => {
      const full = "ds_" + name + "_" + t;
      out.push("CREATE OR REPLACE TABLE " + full + " (" + COLTYPES[t].join(", ") + ")");
      const rows = ds[t];
      for (let i = 0; i < rows.length; i += 500) {
        out.push("INSERT INTO " + full + " VALUES " + rows.slice(i, i + 500).map((r) => "(" + r.map(lit).join(", ") + ")").join(", "));
      }
    });
    return out;
  }
  function useSQL(name) {
    return TABLES.map((t) => "CREATE OR REPLACE VIEW " + t + " AS SELECT * FROM ds_" + name + "_" + t);
  }

  // ---------- 翻译：BigQuery → DuckDB ----------
  // 第 1 步：把字符串、注释、反引号拿出来，换成占位符，后面的正则就不会改到字符串里面
  function mask(sql) {
    const strs = [];
    let out = "", i = 0;
    const push = (s) => { strs.push(s); return "\u0001" + (strs.length - 1) + "\u0001"; };
    while (i < sql.length) {
      const c = sql[i], n = sql[i + 1];
      if (c === "-" && n === "-" || c === "#") { while (i < sql.length && sql[i] !== "\n") i++; continue; }
      if (c === "/" && n === "*") { const j = sql.indexOf("*/", i + 2); i = j < 0 ? sql.length : j + 2; out += " "; continue; }
      if (c === "'" || c === '"') {
        let j = i + 1, body = "";
        while (j < sql.length) {
          if (sql[j] === "\\" && j + 1 < sql.length) { body += sql[j + 1]; j += 2; continue; }
          if (sql[j] === c) { if (sql[j + 1] === c) { body += c; j += 2; continue; } break; }
          body += sql[j]; j++;
        }
        out += push({ kind: "str", body });
        i = j + 1; continue;
      }
      if (c === "`") {
        const j = sql.indexOf("`", i + 1);
        const body = sql.slice(i + 1, j < 0 ? sql.length : j);
        out += push({ kind: "ident", body });
        i = j < 0 ? sql.length : j + 1; continue;
      }
      out += c; i++;
    }
    return { text: out, strs };
  }
  function unmask(text, strs) {
    return text.replace(/\u0001(\d+)\u0001/g, (m, k) => {
      const s = strs[+k];
      if (s.kind === "str") return "'" + s.body.replace(/'/g, "''") + "'";
      const parts = s.body.split(".");
      const last = parts[parts.length - 1];
      if (TABLES.includes(last.toLowerCase())) return last;
      return parts.map((p) => '"' + p + '"').join(".");
    });
  }
  function isStrPH(arg, strs) {
    const m = /^\s*\u0001(\d+)\u0001\s*$/.exec(arg);
    return m && strs[+m[1]].kind === "str";
  }

  function matchParen(s, open) {
    let d = 0;
    for (let i = open; i < s.length; i++) {
      if (s[i] === "(" || s[i] === "[") d++;
      else if (s[i] === ")" || s[i] === "]") { d--; if (d === 0) return i; }
    }
    return -1;
  }
  function splitArgs(s) {
    const out = []; let d = 0, cur = "";
    for (const c of s) {
      if (c === "(" || c === "[") d++;
      if (c === ")" || c === "]") d--;
      if (c === "," && d === 0) { out.push(cur.trim()); cur = ""; } else cur += c;
    }
    if (cur.trim() !== "" || out.length) out.push(cur.trim());
    return out;
  }
  const unitOf = (u) => String(u || "").trim().replace(/\(.*\)$/, "").toLowerCase();
  const MS = { microsecond: 0.001, millisecond: 1, second: 1000, minute: 60000, hour: 3600000, day: 86400000 };

  function makeFuncs(ctx) {
    const nowTs = "TIMESTAMP '" + ctx.now + "'";
    const nowDate = "DATE '" + ctx.now.slice(0, 10) + "'";
    const trunc = (a) => {
      const u = unitOf(a[1]);
      return "date_trunc('" + (u === "isoweek" ? "week" : u) + "', " + a[0] + ")";
    };
    const add = (op) => (a) => "(" + a[0] + " " + op + " " + a[1] + ")";
    const diffTs = (a) => {
      const u = unitOf(a[2]);
      if (!MS[u]) return "date_diff('" + u + "', " + a[1] + ", " + a[0] + ")";
      return "CAST(trunc((epoch_ms(" + a[0] + ") - epoch_ms(" + a[1] + ")) / " + MS[u] + ") AS BIGINT)";
    };
    return {
      TIMESTAMP_TRUNC: trunc, DATETIME_TRUNC: trunc,
      DATE_TRUNC: (a) => {
        if (isStrPH(a[0], ctx.strs)) { ctx.warn("pg_date_trunc"); return "date_trunc(" + a[0] + ", " + a[1] + ")"; }
        return trunc(a);
      },
      TIMESTAMP_ADD: add("+"), DATETIME_ADD: add("+"), DATE_ADD: add("+"),
      TIMESTAMP_SUB: add("-"), DATETIME_SUB: add("-"), DATE_SUB: add("-"),
      TIMESTAMP_DIFF: diffTs, DATETIME_DIFF: diffTs,
      DATE_DIFF: (a) => {
        const u = unitOf(a[2]);
        if (a.length < 3) { ctx.warn("datediff_args"); return "date_diff(" + a.join(", ") + ")"; }
        if (u === "day") return "(CAST(" + a[0] + " AS DATE) - CAST(" + a[1] + " AS DATE))";
        return "date_diff('" + u + "', CAST(" + a[1] + " AS DATE), CAST(" + a[0] + " AS DATE))";
      },
      UNIX_SECONDS: (a) => "(epoch_ms(" + a[0] + ") // 1000)",
      UNIX_MILLIS: (a) => "epoch_ms(" + a[0] + ")",
      UNIX_DATE: (a) => "(CAST(" + a[0] + " AS DATE) - DATE '1970-01-01')",
      DATE: (a) => a.length === 3 ? "make_date(" + a.join(", ") + ")" : "CAST(" + a[0] + " AS DATE)",
      TIMESTAMP: (a) => "CAST(" + a[0] + " AS TIMESTAMP)",
      DATETIME: (a) => "CAST(" + a[0] + " AS TIMESTAMP)",
      SAFE_DIVIDE: (a) => "(CASE WHEN (" + a[1] + ") = 0 THEN NULL ELSE (" + a[0] + ") / (" + a[1] + ") END)",
      COUNTIF: (a) => "count_if(" + a[0] + ")",
      LOGICAL_AND: (a) => "bool_and(" + a[0] + ")",
      LOGICAL_OR: (a) => "bool_or(" + a[0] + ")",
      CURRENT_TIMESTAMP: () => nowTs, CURRENT_DATETIME: () => nowTs, CURRENT_DATE: () => nowDate,
      NOW: () => { ctx.warn("now"); return nowTs; },
      FORMAT_TIMESTAMP: (a) => "strftime(" + a[1] + ", " + a[0] + ")",
      FORMAT_DATE: (a) => "strftime(" + a[1] + ", " + a[0] + ")",
      DIV: (a) => "((" + a[0] + ") // (" + a[1] + "))",
      ARRAY_LENGTH: (a) => "len(" + a[0] + ")",
      PERCENTILE_CONT: (a) => "quantile_cont(" + a.join(", ") + ")",
      DATEDIFF: (a) => { ctx.warn("datediff"); return "date_diff(" + a.join(", ") + ")"; },
      DATE_PART: (a) => { ctx.warn("date_part"); return "date_part(" + a.join(", ") + ")"; },
      TO_CHAR: (a) => { ctx.warn("to_char"); return "strftime(" + a.join(", ") + ")"; }
    };
  }

  function rewrite(s, F) {
    let out = "", i = 0;
    const re = /\b([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
    while (i < s.length) {
      re.lastIndex = i;
      const m = re.exec(s);
      if (!m) { out += s.slice(i); break; }
      const name = m[1].toUpperCase();
      const prev = s[m.index - 1];
      const open = m.index + m[0].length - 1;
      if (F[name] && prev !== ".") {
        const close = matchParen(s, open);
        if (close < 0) { out += s.slice(i); break; }
        const args = splitArgs(s.slice(open + 1, close)).map((a) => rewrite(a, F));
        out += s.slice(i, m.index) + F[name](args);
        i = close + 1;
      } else {
        out += s.slice(i, open + 1);
        i = open + 1;
      }
    }
    return out;
  }

  const WARN_TEXT = {
    pg_date_trunc: "DATE_TRUNC('month', x) 是 PostgreSQL 写法。BigQuery 要写 TIMESTAMP_TRUNC(txn_ts, MONTH)，或者 DATE_TRUNC(DATE(txn_ts), MONTH)。",
    pg_interval: "INTERVAL '90 days' 是 PostgreSQL 写法。BigQuery 写 INTERVAL 90 DAY（数字不加引号，单位用单数）。",
    pg_cast: "x::date 是 PostgreSQL 写法。BigQuery 写 CAST(x AS DATE) 或 DATE(x)。",
    pg_epoch: "EXTRACT(EPOCH FROM ...) 是 PostgreSQL 写法。BigQuery 用 UNIX_SECONDS(ts) 或 TIMESTAMP_DIFF(a, b, SECOND)。",
    now: "NOW() 在 BigQuery 里不存在。用 CURRENT_TIMESTAMP()。",
    datediff: "DATEDIFF 是 Snowflake / SQL Server 写法。BigQuery 用 TIMESTAMP_DIFF(a, b, MINUTE) 或 DATE_DIFF(a, b, DAY)。",
    datediff_args: "BigQuery 的 DATE_DIFF 要 3 个参数：DATE_DIFF(end_date, start_date, DAY)。",
    date_part: "DATE_PART 是 PostgreSQL 写法。BigQuery 用 EXTRACT(HOUR FROM ts)。",
    to_char: "TO_CHAR 不是 BigQuery 写法。用 FORMAT_TIMESTAMP('%Y-%m', ts)。",
    range_interval: "BigQuery 的 RANGE 窗口不能写 INTERVAL。要先把时间变成数字：ORDER BY UNIX_SECONDS(txn_ts) RANGE BETWEEN 3600 PRECEDING AND 1 PRECEDING。",
    ilike: "ILIKE 不是 BigQuery 写法。用 LOWER(x) LIKE '...'。",
    top: "SELECT TOP n 是 SQL Server 写法。BigQuery 用 LIMIT n。",
    isnull_fn: "ISNULL(a, b) 是 SQL Server 写法。BigQuery 用 IFNULL(a, b) 或 COALESCE(a, b)。",
    nullif_div: "x / NULLIF(y, 0) 在 BigQuery 里也能用，但 SAFE_DIVIDE(x, y) 更简洁，面试官会觉得你熟悉 BigQuery。"
  };

  function translate(sql, opts) {
    opts = opts || {};
    const warnings = new Set();
    const m = mask(sql);
    let t = m.text;
    const ctx = { strs: m.strs, now: opts.now || "2026-12-06 00:00:00", warn: (k) => warnings.add(k) };

    // DECLARE 变量：直接把值代进去
    const stmts = t.split(";").map((x) => x.trim()).filter((x) => x);
    const vars = {};
    const rest = [];
    stmts.forEach((st) => {
      const d = /^DECLARE\s+([\w\s,]+?)\s+(?:[A-Za-z0-9_]+(?:<[^>]*>)?\s+)?DEFAULT\s+([\s\S]+)$/i.exec(st);
      if (d) d[1].split(",").forEach((v) => (vars[v.trim()] = d[2].trim()));
      else if (/^SET\s/i.test(st)) { /* 忽略 */ } else rest.push(st);
    });
    if (rest.length === 0) throw new Error("没有找到 SELECT 语句。");
    if (rest.length > 1) throw new Error("一次只能运行一条查询（找到 " + rest.length + " 条，用分号隔开了）。如果要用多个步骤，请用 WITH 写成 CTE。");
    t = rest[0];
    Object.keys(vars).forEach((v) => { t = t.replace(new RegExp("\\b" + v + "\\b", "g"), "(" + vars[v] + ")"); });

    // 只检查、不改的写法
    if (/\bINTERVAL\s*\u0001\d+\u0001/i.test(t)) warnings.add("pg_interval");
    if (/::\s*[A-Za-z]/.test(t)) warnings.add("pg_cast");
    if (/EXTRACT\s*\(\s*EPOCH/i.test(t)) warnings.add("pg_epoch");
    if (/RANGE\s+BETWEEN\s+INTERVAL/i.test(t)) warnings.add("range_interval");
    if (/\bILIKE\b/i.test(t)) warnings.add("ilike");
    if (/\bSELECT\s+TOP\s+\d/i.test(t)) warnings.add("top");
    if (/\bISNULL\s*\(/i.test(t)) warnings.add("isnull_fn");
    if (/\/\s*NULLIF\s*\(/i.test(t)) warnings.add("nullif_div");

    // 表名：project.dataset.table → table
    t = t.replace(new RegExp("\\b(?:[\\w-]+\\.){1,2}(" + TABLES.join("|") + ")\\b", "gi"), "$1");
    // 类型名
    t = t.replace(/\bINT64\b/gi, "BIGINT").replace(/\bFLOAT64\b/gi, "DOUBLE").replace(/\bSTRING\b/gi, "VARCHAR")
         .replace(/\bBOOL\b/gi, "BOOLEAN").replace(/\bBIGNUMERIC\b/gi, "DECIMAL(38,9)");
    t = t.replace(/\bSAFE_CAST\s*\(/gi, "TRY_CAST(");
    t = t.replace(/\*\s*EXCEPT\s*\(/gi, "* EXCLUDE (");
    // FROM UNNEST([..]) AS x  →  (SELECT unnest([..]) AS x) AS __u_x
    t = t.replace(/\bUNNEST\s*\(\s*(\[[^\[\]]*\])\s*\)\s*(?:AS\s+)?([A-Za-z_]\w*)/gi, "(SELECT unnest($1) AS $2) AS __u_$2");
    // 函数
    t = rewrite(t, makeFuncs(ctx));
    // 不带括号的 CURRENT_TIMESTAMP / CURRENT_DATE
    t = t.replace(/\bCURRENT_TIMESTAMP\b/gi, "TIMESTAMP '" + ctx.now + "'").replace(/\bCURRENT_DATE\b/gi, "DATE '" + ctx.now.slice(0, 10) + "'");
    // TIMESTAMP '... UTC' → 去掉 UTC
    t = t.replace(/\b(TIMESTAMP|DATETIME)\s*\u0001(\d+)\u0001/gi, (mm, k, idx) => {
      const s = m.strs[+idx]; s.body = s.body.replace(/\s*(UTC|\+00(:00)?)$/i, ""); return "TIMESTAMP \u0001" + idx + "\u0001";
    });
    return { sql: unmask(t, m.strs), warnings: [...warnings].map((k) => WARN_TEXT[k]) };
  }

  // ---------- 运行一条查询，结果统一成 数字 / 字符串 / null ----------
  const NUMERIC_T = /^(TINYINT|SMALLINT|INTEGER|BIGINT|HUGEINT|UTINYINT|USMALLINT|UINTEGER|UBIGINT|UHUGEINT|FLOAT|DOUBLE|REAL|DECIMAL)/i;
  async function runQuery(run, duckSql) {
    const body = duckSql.trim().replace(/;+\s*$/, "");
    const desc = await run("DESCRIBE " + body);
    const nameIdx = desc.columns.findIndex((c) => c.name === "column_name");
    const typeIdx = desc.columns.findIndex((c) => c.name === "column_type");
    const cols = desc.rows.map((r) => ({ name: String(r[nameIdx]), type: String(r[typeIdx]) }));
    const aliases = cols.map((c, i) => "c" + (i + 1));
    const sel = cols.map((c, i) => {
      const a = aliases[i];
      if (NUMERIC_T.test(c.type)) return "CAST(" + a + " AS DOUBLE) AS " + a;
      if (/^BOOLEAN/i.test(c.type)) return "CAST(CASE WHEN " + a + " THEN 1 WHEN NOT " + a + " THEN 0 END AS DOUBLE) AS " + a;
      return "CAST(" + a + " AS VARCHAR) AS " + a;
    }).join(", ");
    const res = await run("SELECT " + sel + " FROM (" + body + "\n) AS __q(" + aliases.join(", ") + ")");
    let nonFinite = false;
    const rows = res.rows.map((r) => r.map((v) => {
      if (typeof v === "number" && !isFinite(v)) { nonFinite = true; return null; }
      return normVal(v);
    }));
    return { columns: cols, rows, nonFinite };
  }
  function normVal(v) {
    if (v === null || v === undefined) return null;
    if (typeof v === "bigint") return Number(v);
    if (typeof v === "number") return v;
    let s = String(v);
    if (/^\d{4}-\d{2}-\d{2} 00:00:00(\.0+)?$/.test(s)) s = s.slice(0, 10);
    else if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.0+$/.test(s)) s = s.replace(/\.0+$/, "");
    return s;
  }

  // ---------- 比较 ----------
  const isInt = (x) => Math.abs(x - Math.round(x)) < 1e-9;
  function eqVal(a, b, tol) {
    if (a === null || b === null) return a === b;
    if (typeof a === "number" && typeof b === "number") {
      if (isInt(a) && isInt(b) && Math.abs(b) >= 1) return Math.round(a) === Math.round(b);
      return Math.abs(a - b) <= (tol || 5e-4) * Math.max(1, Math.abs(b));
    }
    return String(a) === String(b);
  }
  function rowEq(r1, r2, tol) {
    if (r1.length !== r2.length) return false;
    for (let i = 0; i < r1.length; i++) if (!eqVal(r1[i], r2[i], tol)) return false;
    return true;
  }
  // 返回 {pass, orderOk, missing, extra, cellDiffs}
  function compare(user, exp, orderMatters, tol) {
    const r = { pass: false, colCountOk: user.columns.length === exp.columns.length, orderOk: true, missing: [], extra: [], cellDiffs: [] };
    if (!r.colCountOk) return r;
    const used = new Array(user.rows.length).fill(false);
    const matchIdx = [];
    exp.rows.forEach((er) => {
      let k = -1;
      for (let j = 0; j < user.rows.length; j++) if (!used[j] && rowEq(user.rows[j], er, tol)) { k = j; break; }
      if (k >= 0) { used[k] = true; matchIdx.push(k); } else r.missing.push(er);
    });
    r.extra = user.rows.filter((_, j) => !used[j]);
    r.pass = r.missing.length === 0 && r.extra.length === 0;
    if (r.pass && orderMatters) {
      for (let i = 1; i < matchIdx.length; i++) if (matchIdx[i] < matchIdx[i - 1]) { r.orderOk = false; break; }
      // 如果排序列有重复值，顺序不同也算对
      if (!r.orderOk) {
        const keyEq = user.rows.every((row, i) => eqVal(row[0], exp.rows[i][0]));
        r.orderOk = keyEq;
      }
    }
    // 用第一列当 key，把"缺的"和"多的"配成对，找出哪一格不一样
    if (!r.pass) {
      const extra = r.extra.slice();
      r.missing.forEach((er) => {
        const k = extra.findIndex((ur) => eqVal(ur[0], er[0]));
        if (k >= 0) {
          const ur = extra.splice(k, 1)[0];
          er.forEach((v, ci) => { if (!eqVal(ur[ci], v, tol)) r.cellDiffs.push({ key: er[0], col: ci, user: ur[ci], exp: v }); });
        }
      });
    }
    return r;
  }

  // ---------- 诊断 ----------
  function genericHints(user, exp, cmp, colNames) {
    const hints = [];
    if (!cmp.colCountOk) {
      hints.push("列数不对：你输出了 " + user.columns.length + " 列，题目要 " + exp.columns.length + " 列（" + colNames.join(", ") + "）。按题目的顺序输出这些列。");
      return hints;
    }
    const nu = user.rows.length, ne = exp.rows.length;
    if (nu > ne) {
      const keys = user.rows.map((r) => JSON.stringify(r[0]));
      const dup = keys.length !== new Set(keys).size && new Set(exp.rows.map((r) => JSON.stringify(r[0]))).size === ne;
      hints.push("行数多了：你有 " + nu + " 行，正确是 " + ne + " 行。" + (dup ? "第一列有重复值，可能 join 之前没去重，或者 GROUP BY 少了 / 多了列。" : "可能少了一个过滤条件（WHERE / HAVING）。"));
    } else if (nu < ne) {
      hints.push("行数少了：你有 " + nu + " 行，正确是 " + ne + " 行。可能用了 INNER JOIN 把没匹配上的行丢掉了，或者过滤条件太严。");
    }
    // 按列统计
    const byCol = {};
    cmp.cellDiffs.forEach((d) => { (byCol[d.col] = byCol[d.col] || []).push(d); });
    Object.keys(byCol).forEach((ci) => {
      const ds = byCol[ci];
      const name = colNames[ci] || ("第 " + (+ci + 1) + " 列");
      const nums = ds.filter((d) => typeof d.user === "number" && typeof d.exp === "number" && d.exp !== 0);
      if (nums.length && nums.every((d) => Math.abs(d.user / d.exp - 100) < 0.01)) {
        hints.push("「" + name + "」是正确答案的 100 倍。题目要的是小数（0.375），不是百分数（37.5）。");
      } else if (nums.length && nums.every((d) => Math.abs(d.user - d.exp) <= 0.0051 * Math.max(1, Math.abs(d.exp)))) {
        hints.push("「" + name + "」只差一点点，看起来是 ROUND 的位数太少。去掉 ROUND，或者保留至少 3 位小数。");
      } else if (ds.every((d) => d.user === null && d.exp !== null)) {
        hints.push("「" + name + "」你的是 NULL，正确答案有值。检查 LEFT JOIN 之后有没有处理 NULL，或者窗口的范围是不是空的。");
      } else if (ds.every((d) => d.user !== null && d.exp === null)) {
        hints.push("「" + name + "」正确答案是 NULL（比如第一笔交易没有上一笔），但你给了一个值。");
      } else {
        const ex = ds.slice(0, 3).map((d) => colNames[0] + " = " + fmt(d.key) + " 时，你的是 " + fmt(d.user) + "，正确是 " + fmt(d.exp)).join("；");
        hints.push("「" + name + "」有 " + ds.length + " 行不对。比如：" + ex + "。");
      }
    });
    return hints;
  }
  function fmt(v) {
    if (v === null) return "NULL";
    if (typeof v === "number") return isInt(v) ? String(Math.round(v)) : String(Math.round(v * 10000) / 10000);
    return String(v);
  }

  // 去掉注释，保留字符串（给代码检查用）
  function stripComments(sql) { const m = mask(sql); return unmask(m.text, m.strs); }

  // 翻译失败或运行出错时，也要能拿到写法提醒
  function warningsOnly(sql) { try { return translate(sql).warnings; } catch (e) { return []; } }

  G.SQL_ENGINE = { TABLES, loadSQL, useSQL, translate, runQuery, compare, genericHints, fmt, mask, eqVal, stripComments, warningsOnly };
})(typeof window !== "undefined" ? window : globalThis);
