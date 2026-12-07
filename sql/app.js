import * as duckdb from "https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.29.0/+esm";

const D = window.SQL_DATA, E = window.SQL_ENGINE, P = window.SQL_PROBLEMS;
const $ = (id) => document.getElementById(id);
const DS = ["sample", "edge", "random"];
const DS_NAME = { sample: "测试 1：样例数据", edge: "测试 2：边界情况", random: "测试 3：随机数据" };
const DS_DESC = {
  sample: "题目里能看到的 10 笔交易。",
  edge: "样例数据 + 专门设计的边界情况：正好 1 小时、同一秒、NULL、重复记录、还没成熟的交易、正好等于阈值……",
  random: "随机生成的大一点的数据，用来检查你有没有把答案写死。"
};

// ---------- 小工具 ----------
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const solved = () => { try { return JSON.parse(store.get("fsql_solved") || "{}"); } catch (e) { return {}; } };
function markSolved(id, v) { const s = solved(); s[id] = v; store.set("fsql_solved", JSON.stringify(s)); }

// ---------- DuckDB ----------
let conn = null, queue = Promise.resolve();
async function rawRun(sql) {
  const t = await conn.query(sql);
  const cols = t.schema.fields.map((f) => ({ name: f.name, type: String(f.type) }));
  const rows = [];
  for (let r = 0; r < t.numRows; r++) rows.push(cols.map((_, i) => t.getChildAt(i).get(r)));
  return { columns: cols, rows };
}
// 一次只跑一条（因为要切换数据集）
function onDataset(ds, fn) {
  const job = queue.then(async () => {
    for (const s of E.useSQL(ds)) await rawRun(s);
    return fn();
  });
  queue = job.catch(() => {});
  return job;
}
async function execOn(ds, duckSql) { return onDataset(ds, () => E.runQuery(rawRun, duckSql)); }

async function initDB() {
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  const workerUrl = URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker}");`], { type: "text/javascript" }));
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(workerUrl);
  conn = await db.connect();
  for (const ds of DS) for (const s of E.loadSQL(ds, D.datasets[ds])) await rawRun(s);
}

// 参考答案和常见错误的结果，算一次就缓存
const cache = {};
async function refOut(p, ds) {
  const k = "ref" + p.id + ds;
  if (!cache[k]) cache[k] = execOn(ds, E.translate(p.answer, { now: D.NOW }).sql);
  return cache[k];
}
async function mistakeOut(p, m, ds) {
  const k = "m" + p.id + m.id + ds;
  if (!cache[k]) cache[k] = execOn(ds, E.translate(m.sql, { now: D.NOW }).sql).catch(() => null);
  return cache[k];
}

// ---------- 页面状态 ----------
let cur = P[0], tab = "q", hintsShown = 0, submitted = {};
const startCode = (p) => `-- 第 ${p.id} 题：${p.title}\n-- 用 BigQuery 写法。表名直接写 transactions、chargebacks 等。\n\n`;
const codeKey = (p) => "fsql_code_" + p.id;

function renderNav() {
  const s = solved();
  const nav = $("nav"), status = $("status");
  nav.innerHTML = "";
  P.forEach((p) => {
    const b = document.createElement("button");
    b.className = "pchip" + (p === cur ? " on" : "");
    b.title = p.title + "（" + p.level + "）";
    b.innerHTML = p.id + "<span class='st'>" + (s[p.id] === "ok" ? "✅" : s[p.id] === "tried" ? "✏️" : "") + "</span>";
    b.onclick = () => openProblem(p);
    nav.appendChild(b);
  });
  nav.appendChild(status);
}

function openProblem(p) {
  saveCode();
  cur = p; hintsShown = 0; tab = "q";
  store.set("fsql_cur", String(p.id));
  $("code").value = store.get(codeKey(p)) || startCode(p);
  $("edTitle").textContent = "第 " + p.id + " 题";
  updateGutter();
  $("result").innerHTML = "<p class='muted'>写好 SQL 后，先点「运行」看看样例数据上的结果，再点「提交评估」。</p>";
  renderNav(); renderTabs(); renderPane();
}

function renderTabs() {
  document.querySelectorAll(".tab").forEach((t) => {
    t.classList.toggle("on", t.dataset.t === tab);
    if (t.dataset.t === "ans") t.textContent = submitted[cur.id] ? "答案和思路" : "答案和思路 🔒";
  });
}

function tableHTML(columns, rows, opts) {
  opts = opts || {};
  const max = opts.max || 60;
  let h = "<div class='tbl-wrap'><table><tr>" + columns.map((c) => "<th>" + esc(c) + "</th>").join("") + "</tr>";
  rows.slice(0, max).forEach((r, i) => {
    const cls = opts.rowClass ? opts.rowClass(r, i) : "";
    h += "<tr class='" + cls + "'>" + r.map((v) => v === null || v === undefined ? "<td class='null'>NULL</td>" : "<td>" + esc(typeof v === "number" ? E.fmt(v) : v) + "</td>").join("") + "</tr>";
  });
  h += "</table></div>";
  if (rows.length > max) h += "<p class='muted'>只显示前 " + max + " 行，一共 " + rows.length + " 行。</p>";
  return h;
}

function schemaHTML(t, data, used) {
  let h = "<div class='" + (used ? "used" : "") + "'><h3><code>" + t.name + "</code> " + t.title + (used ? " <span class='lvl'>这题用到</span>" : "") + "</h3>";
  h += "<p class='grain'>" + esc(t.grain) + "</p>";
  h += "<div class='tbl-wrap'><table><tr><th>Column</th><th>类型</th><th>意思</th><th>例子</th><th>注意</th></tr>" +
    t.cols.map((c) => "<tr><td><code>" + c[0] + "</code></td><td>" + c[1] + "</td><td class='wrap'>" + esc(c[2]) + "</td><td>" + esc(c[3]) + "</td><td class='wrap'>" + esc(c[4]) + "</td></tr>").join("") + "</table></div>";
  h += "<p class='muted' style='margin:8px 0 0'>样例数据（" + data[t.name].length + " 行）：</p>" + tableHTML(t.cols.map((c) => c[0]), data[t.name]);
  return h + "</div>";
}

function renderPane() {
  const p = cur, pane = $("pane");
  if (tab === "q") {
    pane.innerHTML =
      "<h2>" + p.id + ". " + esc(p.title) + "<span class='lvl'>" + p.level + "</span></h2>" +
      "<p>" + esc(p.story) + "</p>" +
      "<h3>要求</h3><ul>" + p.ask.map((a) => "<li>" + a + "</li>").join("") + "</ul>" +
      "<h3>输出（按这个顺序输出这些列）</h3>" +
      "<div class='tbl-wrap'><table><tr><th>列名</th><th>意思</th></tr>" + p.output.map((o) => "<tr><td><code>" + o[0] + "</code></td><td class='wrap'>" + o[1] + "</td></tr>").join("") + "</table></div>" +
      "<p class='muted'>" + p.orderNote + " 用到的表：" + p.tables.map((t) => "<code>" + t + "</code>").join("、") + "（看「表和样例数据」）。</p>" +
      "<details><summary>判分规则</summary><ul class='muted'>" +
      "<li>按列的<b>位置</b>比较，列名不一样不扣分（但会提醒你）。</li>" +
      "<li>小数允许很小的误差（0.0005 以内）。建议不要 ROUND。</li>" +
      "<li>比例用小数（0.375），不要乘 100。</li>" +
      "<li>提交后会用 3 套数据检查：样例数据、边界情况、随机数据。3 套都对才算通过。</li></ul></details>";
  } else if (tab === "data") {
    let h = "<h3 style='margin-top:0'>样例数据里藏的故事</h3>" + D.STORIES.map((s) => "<p class='story'>• " + s + "</p>").join("");
    const used = D.SCHEMA.filter((t) => p.tables.includes(t.name)), other = D.SCHEMA.filter((t) => !p.tables.includes(t.name));
    h += used.map((t) => schemaHTML(t, D.datasets.sample, true)).join("");
    if (other.length) h += "<details><summary>其他表（这题用不到）</summary>" + other.map((t) => schemaHTML(t, D.datasets.sample, false)).join("") + "</details>";
    pane.innerHTML = h;
  } else if (tab === "hint") {
    let h = "<p class='muted' style='margin-top:0'>卡住了再一条一条看。</p>";
    p.hints.slice(0, hintsShown).forEach((x, i) => { h += "<div class='hint'><b>提示 " + (i + 1) + "：</b>" + esc(x) + "</div>"; });
    if (hintsShown < p.hints.length) h += "<button class='b' id='moreHint'>看提示 " + (hintsShown + 1) + " / " + p.hints.length + "</button>";
    else h += "<p class='muted'>提示看完了。还是写不出来的话，可以去「答案和思路」。</p>";
    pane.innerHTML = h;
    const mb = $("moreHint"); if (mb) mb.onclick = () => { hintsShown++; renderPane(); };
  } else if (tab === "ans") {
    if (!submitted[p.id]) {
      pane.innerHTML = "<div class='lock'><p>🔒 先提交一次，答案才会打开。</p><p>想直接看也可以：</p><button class='b' id='giveUp'>我先看答案</button></div>";
      $("giveUp").onclick = () => { submitted[p.id] = true; renderTabs(); renderPane(); };
      return;
    }
    pane.innerHTML =
      "<h3 style='margin-top:0'>思路</h3><ol>" + p.approach.map((a) => "<li>" + a + "</li>").join("") + "</ol>" +
      "<h3>参考答案（BigQuery） <button class='b copy' id='copyAns'>复制</button></h3><pre>" + esc(p.answer) + "</pre>" +
      "<h3>在样例数据上的结果</h3><div id='ansOut' class='muted'>计算中…</div>" +
      "<h3>常见错误</h3><ul>" + p.mistakes.map((m) => "<li><b>" + esc(m.title) + "：</b>" + esc(m.why) + "</li>").join("") + "</ul>" +
      "<h3>🎤 面试时怎么说</h3><blockquote>" + esc(p.talk) + "</blockquote>";
    $("copyAns").onclick = () => { navigator.clipboard && navigator.clipboard.writeText(p.answer); $("copyAns").textContent = "已复制"; };
    if (conn) refOut(p, "sample").then((r) => { const el = $("ansOut"); if (el && cur === p) el.outerHTML = tableHTML(p.output.map((o) => o[0]), r.rows); });
  }
}

// ---------- 编辑器 ----------
function updateGutter() {
  const n = $("code").value.split("\n").length;
  let s = ""; for (let i = 1; i <= n; i++) s += i + "\n";
  $("gutter").textContent = s;
  $("gutter").scrollTop = $("code").scrollTop;
}
let saveTimer = null;
function saveCode() { if (cur) store.set(codeKey(cur), $("code").value); }
$("code").addEventListener("input", () => { updateGutter(); clearTimeout(saveTimer); saveTimer = setTimeout(saveCode, 400); });
$("code").addEventListener("scroll", () => { $("gutter").scrollTop = $("code").scrollTop; });
$("code").addEventListener("keydown", (e) => {
  if (e.key === "Tab") {
    e.preventDefault();
    const ta = e.target, s = ta.selectionStart, en = ta.selectionEnd;
    ta.value = ta.value.slice(0, s) + "  " + ta.value.slice(en);
    ta.selectionStart = ta.selectionEnd = s + 2; updateGutter();
  } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    if (e.shiftKey) submit(); else runSample();
  }
});
document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => { tab = t.dataset.t; renderTabs(); renderPane(); }));
$("resetBtn").onclick = () => { if (confirm("清空这道题的代码，回到初始状态？")) { $("code").value = startCode(cur); saveCode(); updateGutter(); } };

// ---------- 错误信息翻译 ----------
function explainError(msg) {
  const tips = [];
  let m;
  if ((m = /Referenced column "?([\w]+)"? not found/i.exec(msg))) tips.push("找不到列 <code>" + esc(m[1]) + "</code>。检查拼写，或者看看这个列在哪张表里（「表和样例数据」页）。如果是你在 SELECT 里起的别名，WHERE 里不能用它。");
  if ((m = /Table with name (\w+) does not exist/i.exec(msg))) tips.push("找不到表 <code>" + esc(m[1]) + "</code>。可以用的表：" + E.TABLES.map((t) => "<code>" + t + "</code>").join("、") + "。");
  if (/must appear in the GROUP BY clause|must be part of an aggregate/i.test(msg)) tips.push("SELECT 里没有聚合的列（不在 COUNT/SUM/AVG 里面的），都要写进 GROUP BY。");
  if ((m = /Ambiguous reference to column name "?(\w+)"?/i.exec(msg))) tips.push("列 <code>" + esc(m[1]) + "</code> 在两张表里都有。前面加上表的别名，比如 <code>t." + esc(m[1]) + "</code>。");
  if (/syntax error/i.test(msg)) tips.push("语法错误。常见原因：少了逗号、多了逗号（最后一列后面）、括号没配对、关键字拼错。");
  if (/window functions? (are|is) not allowed in WHERE|WHERE clause cannot contain window/i.test(msg)) tips.push("window function 不能直接写在 WHERE 里。先放进 CTE，外面再过滤；或者用 BigQuery 的 <code>QUALIFY</code>。");
  if (/aggregate function calls cannot be nested|aggregate function calls cannot contain window/i.test(msg)) tips.push("聚合函数不能套聚合函数（比如 SUM(COUNT(...))）。先在一个 CTE 里算一层，再算第二层。");
  if ((m = /(Scalar|Aggregate) Function with name (\w+) does not exist/i.exec(msg))) tips.push("函数 <code>" + esc(m[2]) + "</code> 不存在。可能是拼错了，或者这个函数不是 BigQuery 的。");
  if (/No function matches the given name and argument types/i.test(msg)) tips.push("函数的参数类型不对。比如 TIMESTAMP_DIFF 要两个 TIMESTAMP，DATE_DIFF 要两个 DATE。");
  if (/RANGE.*(ORDER BY|single|numeric)|RANGE frames/i.test(msg)) tips.push("RANGE 窗口要求 ORDER BY 是一个数字列。BigQuery 写 <code>ORDER BY UNIX_SECONDS(txn_ts) RANGE BETWEEN 3600 PRECEDING AND 1 PRECEDING</code>。");
  if (/Conversion Error|Could not convert/i.test(msg)) tips.push("类型转换失败。比如把字符串和数字比较了，或者日期的格式不对。");
  return tips;
}

function errorHTML(e, tr) {
  const msg = String(e && e.message || e);
  const tips = explainError(msg);
  return "<div class='box bad'><h4>❌ 运行出错</h4>" +
    (tips.length ? tips.map((t) => "<p>💡 " + t + "</p>").join("") : "") +
    "<p class='err muted'>" + esc(msg) + "</p></div>" +
    warnHTML(E.warningsOnly($("code").value)) +
    (tr ? "<details><summary>看实际运行的 SQL（翻译成 DuckDB 之后）</summary><pre>" + esc(tr.sql) + "</pre></details>" : "");
}

function warnHTML(ws) {
  if (!ws.length) return "";
  return "<div class='box warn'><h4>🧩 BigQuery 写法检查</h4>" + ws.map((w) => "<p>• " + esc(w) + "</p>").join("") +
    "<p class='muted'>这些写法网页能跑，但在真的 BigQuery 里会报错，或者不是 BigQuery 的习惯写法。</p></div>";
}

function colNameHTML(user, p) {
  const exp = p.output.map((o) => o[0].toLowerCase());
  const got = user.columns.map((c) => c.name.toLowerCase());
  if (got.length !== exp.length) return "";
  const diff = got.map((g, i) => g !== exp[i] ? "<code>" + esc(user.columns[i].name) + "</code> → <code>" + exp[i] + "</code>" : null).filter(Boolean);
  if (!diff.length) return "";
  return "<div class='box info'><h4>📝 列名</h4><p>列名和题目不一样（不扣分）：" + diff.join("、") + "。面试时用清楚的列名，面试官更容易跟上。</p></div>";
}

// ---------- 运行（只用样例数据） ----------
async function runSample() {
  if (!conn) return;
  saveCode();
  const p = cur, out = $("result");
  let tr;
  try { tr = E.translate($("code").value, { now: D.NOW }); } catch (e) { out.innerHTML = errorHTML(e); return; }
  out.innerHTML = "<p class='muted'>运行中…</p>";
  try {
    const [u, r] = await Promise.all([execOn("sample", tr.sql), refOut(p, "sample")]);
    const cmp = E.compare(u, r, p.orderMatters);
    const same = cmp.pass && cmp.orderOk && !u.nonFinite;
    out.innerHTML =
      "<p class='verdict " + (same ? "ok" : "warn") + "'>" + (same ? "✅ 样例数据上和期望输出一样。再点「提交评估」用另外两套数据检查。" : "样例数据上和期望输出不一样") + "</p>" +
      (u.nonFinite ? "<div class='box bad'><h4>➗ 除以 0</h4><p>有一个结果是除以 0 得到的。在 BigQuery 里，<code>x / 0</code> 会直接报错。用 <code>SAFE_DIVIDE(x, y)</code>，分母是 0 时返回 NULL。</p></div>" : "") +
      "<div class='side'><div><b>你的输出</b>（" + u.rows.length + " 行）" + tableHTML(u.columns.map((c) => c.name), u.rows) + "</div>" +
      "<div><b>期望输出</b>（" + r.rows.length + " 行）" + tableHTML(p.output.map((o) => o[0]), r.rows) + "</div></div>" +
      warnHTML(tr.warnings) + colNameHTML(u, p);
  } catch (e) { out.innerHTML = errorHTML(e, tr); }
}

// ---------- 提交评估 ----------
async function submit() {
  if (!conn) return;
  saveCode();
  const p = cur, out = $("result");
  let tr;
  try { tr = E.translate($("code").value, { now: D.NOW }); } catch (e) { out.innerHTML = errorHTML(e); return; }
  out.innerHTML = "<p class='muted'>正在用 3 套数据检查…</p>";
  const res = {};
  try {
    for (const ds of DS) {
      const u = await execOn(ds, tr.sql), r = await refOut(p, ds);
      res[ds] = { u, r, cmp: E.compare(u, r, p.orderMatters) };
    }
  } catch (e) {
    out.innerHTML = errorHTML(e, tr);
    submitted[p.id] = true; renderTabs(); if (tab === "ans") renderPane();
    if (solved()[p.id] !== "ok") markSolved(p.id, "tried"); renderNav();
    return;
  }
  const passCount = DS.filter((ds) => res[ds].cmp.pass && !res[ds].u.nonFinite).length;
  const allPass = passCount === 3;
  const orderBad = allPass && DS.some((ds) => !res[ds].cmp.orderOk);
  const divZero = DS.some((ds) => res[ds].u.nonFinite);

  // 认出是哪种常见错误
  const strong = [], possible = [];
  if (!allPass) {
    for (const m of p.mistakes) {
      let eqAll = true, eqOnFail = false;
      for (const ds of DS) {
        const mo = await mistakeOut(p, m, ds);
        const same = mo && E.compare(res[ds].u, mo, false).pass;
        if (!same) eqAll = false;
        if (same && !res[ds].cmp.pass) eqOnFail = true;
      }
      if (eqAll) strong.push(m); else if (eqOnFail) possible.push(m);
    }
  }
  const lintMsgs = allPass ? [] : p.lint.filter((l) => l.absent ? !l.re.test(stripComments($("code").value)) : l.re.test(stripComments($("code").value))).map((l) => l.msg);

  // ----- 输出报告 -----
  let h = "";
  if (allPass && !orderBad) h += "<p class='verdict ok'>✅ 通过！3 / 3 套数据都对。</p>";
  else if (allPass) h += "<p class='verdict warn'>⚠️ 结果都对，但顺序不对（3 / 3 数据对）。</p>";
  else h += "<p class='verdict bad'>❌ 通过了 " + passCount + " / 3 套数据。</p>";

  if (orderBad) h += "<div class='box warn'><h4>↕️ 顺序</h4><p>题目要求：" + esc(p.orderNote) + " 你的结果顺序不一样。加上 ORDER BY。</p></div>";
  if (divZero) h += "<div class='box bad'><h4>➗ 除以 0</h4><p>有的结果是除以 0 得到的。在 BigQuery 里，<code>x / 0</code> 会直接报错，整条查询都跑不出来。用 <code>SAFE_DIVIDE(x, y)</code>，分母是 0 时返回 NULL。</p></div>";

  if (strong.length) {
    h += "<div class='box bad'><h4>🎯 你的结果和这个常见错误完全一样</h4>" + strong.map((m) => "<p><b>" + esc(m.title) + "</b></p><p>" + esc(m.why) + "</p>").join("") + "</div>";
  }
  const generic = [];
  if (!allPass) {
    const firstFail = DS.find((ds) => !res[ds].cmp.pass);
    if (firstFail) generic.push(...E.genericHints(res[firstFail].u, res[firstFail].r, res[firstFail].cmp, p.output.map((o) => o[0])));
  }
  if (possible.length || lintMsgs.length || (generic.length && !strong.length)) {
    h += "<div class='box warn'><h4>🔍 可能的原因</h4>" +
      possible.map((m) => "<p>• <b>" + esc(m.title) + "：</b>" + esc(m.why) + "</p>").join("") +
      lintMsgs.map((x) => "<p>• " + esc(x) + "</p>").join("") +
      (strong.length ? "" : generic.map((x) => "<p>• " + esc(x) + "</p>").join("")) + "</div>";
  }
  if (!allPass && !strong.length && !possible.length) {
    h += "<p class='muted'>没认出是哪种常见错误。对比下面每套数据「你的输出」和「正确输出」里标红的行，通常能看出问题。</p>";
  }

  // 每套数据
  DS.forEach((ds) => {
    const { u, r, cmp } = res[ds];
    const ok = cmp.pass && !u.nonFinite;
    h += "<div class='test'><div class='th'>" + (ok ? "✅ " : "❌ ") + DS_NAME[ds] + " <span class='muted' style='font-weight:400'>— 你 " + u.rows.length + " 行，正确 " + r.rows.length + " 行</span></div>" +
      "<div class='muted' style='font-size:.85rem'>" + DS_DESC[ds] + "</div>";
    if (!ok) {
      if (!cmp.colCountOk) h += "<p>列数不对：你 " + u.columns.length + " 列，正确 " + r.columns.length + " 列。</p>";
      if (cmp.cellDiffs.length) {
        h += "<p>值不一样的格子：</p><ul>" + cmp.cellDiffs.slice(0, 6).map((d) => "<li>" + esc(p.output[0][0]) + " = <b>" + esc(E.fmt(d.key)) + "</b> 的「" + esc(p.output[d.col] ? p.output[d.col][0] : "第 " + (d.col + 1) + " 列") + "」：你的是 <b>" + esc(E.fmt(d.user)) + "</b>，正确是 <b>" + esc(E.fmt(d.exp)) + "</b></li>").join("") + "</ul>";
      }
      const missOnly = cmp.missing.filter((mr) => !cmp.cellDiffs.some((d) => E.eqVal(d.key, mr[0])));
      const extraOnly = cmp.extra.filter((er) => !cmp.cellDiffs.some((d) => E.eqVal(d.key, er[0])));
      if (cmp.colCountOk && missOnly.length) h += "<p>你<b>少了</b>这些行：</p>" + tableHTML(p.output.map((o) => o[0]), missOnly, { max: 8, rowClass: () => "miss" });
      if (cmp.colCountOk && extraOnly.length) h += "<p>你<b>多了</b>这些行：</p>" + tableHTML(u.columns.map((c) => c.name), extraOnly, { max: 8, rowClass: () => "bad" });
      const isBad = (row) => cmp.extra.includes(row);
      h += "<details><summary>看完整的「你的输出」和「正确输出」</summary><div class='side'><div><b>你的输出</b>" +
        tableHTML(u.columns.map((c) => c.name), u.rows, { rowClass: (row) => isBad(row) ? "bad" : "" }) +
        "</div><div><b>正确输出</b>" + tableHTML(p.output.map((o) => o[0]), r.rows, { rowClass: (row) => cmp.missing.includes(row) ? "miss" : "" }) + "</div></div>" +
        "<p class='muted'>红色 = 你多出来的或值不对的行；绿色 = 你缺的或值不对的行（正确的值）。</p></details>";
      if (ds === "edge") h += edgeDataHTML(p);
    }
    h += "</div>";
  });

  h += warnHTML(tr.warnings) + colNameHTML(res.sample.u, p);
  h += "<details><summary>看实际运行的 SQL（翻译成 DuckDB 之后）</summary><pre>" + esc(tr.sql) + "</pre></details>";
  h += "<div class='btns' style='border:none;padding:8px 0 0'><button class='b ok' id='seeAns'>看正确答案和思路</button>" +
    (p.id < P.length ? "<button class='b' id='nextQ'>下一题 →</button>" : "") + "</div>";
  out.innerHTML = h;

  submitted[p.id] = true;
  markSolved(p.id, allPass && !orderBad && !divZero ? "ok" : (solved()[p.id] === "ok" ? "ok" : "tried"));
  renderNav(); renderTabs(); if (tab === "ans") renderPane();
  $("seeAns").onclick = () => { tab = "ans"; renderTabs(); renderPane(); document.querySelector(".left").scrollIntoView({ behavior: "smooth" }); };
  const nq = $("nextQ"); if (nq) nq.onclick = () => openProblem(P[p.id]);
}

function stripComments(s) { return E.stripComments(s); }

// 测试 2 比样例数据多出来的行
function edgeDataHTML(p) {
  const s = D.datasets.sample, e = D.datasets.edge;
  let h = "<details><summary>看测试 2 比样例数据多出来的行</summary>";
  D.SCHEMA.filter((t) => p.tables.includes(t.name)).forEach((t) => {
    const extra = e[t.name].slice(s[t.name].length);
    if (extra.length) h += "<p><code>" + t.name + "</code>（多了 " + extra.length + " 行）</p>" + tableHTML(t.cols.map((c) => c[0]), extra, { max: 40 });
  });
  return h + "</details>";
}

// ---------- 自检（?selftest）：参考答案要全对，每个常见错误都要被认出来 ----------
async function selfTest() {
  const lines = [];
  let bad = 0;
  for (const p of P) {
    for (const ds of DS) {
      const r = await refOut(p, ds);
      if (!r.rows.length && ds === "sample") { bad++; lines.push("EMPTY " + p.id); }
    }
    for (const m of p.mistakes) {
      let caught = false;
      for (const ds of DS) {
        const mo = await mistakeOut(p, m, ds), r = await refOut(p, ds);
        if (!mo || !E.compare(mo, r, p.orderMatters).pass) caught = true;
      }
      if (!caught) { bad++; lines.push("NOT CAUGHT " + p.id + " " + m.id); }
    }
  }
  lines.push("SELFTEST " + (bad ? "FAIL " + bad : "PASS"));
  const pre = document.createElement("pre"); pre.id = "selftest"; pre.textContent = lines.join("\n");
  document.body.prepend(pre);
}

// ---------- 启动 ----------
$("runBtn").onclick = runSample;
$("submitBtn").onclick = submit;
const last = P.find((p) => String(p.id) === store.get("fsql_cur")) || P[0];
cur = null; openProblem(last);
initDB().then(async () => {
  $("status").textContent = "SQL 引擎已就绪";
  $("status").className = "status ready";
  $("runBtn").disabled = false; $("submitBtn").disabled = false;
  if (tab === "ans") renderPane();
  if (/selftest/.test(location.search)) await selfTest();
}).catch((e) => {
  $("status").textContent = "SQL 引擎加载失败：" + (e && e.message || e) + "。请刷新重试。";
  $("status").className = "status err";
});
