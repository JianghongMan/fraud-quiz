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
