# Fraud 识别练习（Fraud Quiz）

一个练习识别 fraud 类型和应对方式的小网页。每道题两步：

1. 读一个交易场景，猜是哪种 fraud。
2. 选最合适的应对方式，看每个选项为什么对或错，再看一句英文的面试说法。

## 怎么玩
- 直接用浏览器打开 `index.html`，或者打开 GitHub Pages 的网址。
- 可以按难度筛选（入门 / 中等 / 进阶 / 陷阱题 / 计算题 / 综合题），也可以只练错题。
- 键盘：`1`–`4` 选择，`Enter` 下一题。

## 题库（100 题）
| 文件 | 题号 | 内容 |
|---|---|---|
| `questions.js` | 1–20 | 每种 fraud 类型的基础题 |
| `questions_calc.js` | 21–50 | 计算题和综合题：precision / recall、EV、break-even、审核容量、label 成熟、样本量、DiD、RDD、drift、leakage |
| `questions_variants.js` | 51–100 | 同类型的变体、更隐蔽的类型（套现、loan stacking、内部欺诈等），以及 10 道陷阱题 |

## 怎么加题
题目分在三个文件里，加在任意一个文件的数组末尾都行。复制一道题的格式改内容就行：
- `types[0]` 是正确答案，其余三个是干扰项。网页会自动打乱顺序。
- `actions` 里只有一个 `ok: true`。
- 计算题可以加 `q1`、`q2`（自定义第 1、2 步的问题）和 `signalsLabel`（比如「计算过程：」）。
- 字符串里的引号请用「」，不要用英文双引号。

## 涵盖的 fraud 类型
CNP fraud、card testing / BIN attack、ATO（撞库、SIM swap）、friendly fraud、refund / INR abuse、synthetic identity、bust-out、盗用身份开户、promo abuse、APP scams（冒充、假买卖、BEC）、money mule、merchant fraud、triangulation、ACH fraud、信用卡套现、loan stacking、内部欺诈，以及 11 道"其实是好人"的陷阱题。

## SQL 练习（`sql/` 文件夹）
网址：<https://jianghongman.github.io/fraud-quiz/sql/>

10 道 fraud 面试常考的 SQL 题，用 BigQuery 写法作答，有点像 LeetCode：
- 左边是题目、表结构（每个 column 的意思）、样例数据、提示。答案先锁住，提交一次后才打开。
- 右边写 SQL。「运行」只用样例数据，并把你的输出和期望输出并排显示；「提交评估」用 3 套数据检查：样例数据、边界情况、随机数据。
- 错了会告诉你：哪一格不对、少了哪些行、多了哪些行，并认出常见错误（比如 chargeback 没去重、ROWS 和 RANGE 用混、NULL 被当成 domestic），还会提醒哪些写法不是 BigQuery 的。
- 答案页有思路、参考答案、常见错误和英文的面试说法。

网页里没有真的 BigQuery：你写 BigQuery 语法，网页自动翻译成 DuckDB-WASM 在浏览器里运行。

| 文件 | 内容 |
|---|---|
| `sql/data.js` | 表结构说明、样例数据、边界情况数据、随机数据生成器 |
| `sql/problems.js` | 10 道题：题目、参考答案、思路、提示、常见错误（每个错误有一条 SQL，用来认出你犯的是哪种错） |
| `sql/engine.js` | BigQuery → DuckDB 翻译、结果比较、诊断 |
| `sql/app.js` | 网页界面 |

打开 `sql/?selftest` 会自动检查：每道题的参考答案能运行，每个常见错误都至少被一套数据抓到。

