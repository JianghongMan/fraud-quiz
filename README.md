# Fraud 识别练习（Fraud Quiz）

一个练习识别 fraud 类型和应对方式的小网页。每道题两步：

1. 读一个交易场景，猜是哪种 fraud。
2. 选最合适的应对方式，看每个选项为什么对或错，再看一句英文的面试说法。

## 怎么玩
- 直接用浏览器打开 `index.html`，或者打开 GitHub Pages 的网址。
- 可以按难度筛选（入门 / 中等 / 进阶 / 陷阱题），也可以只练错题。
- 键盘：`1`–`4` 选择，`Enter` 下一题。

## 怎么加题
所有题目都在 `questions.js`。复制一道题的格式改内容就行：
- `types[0]` 是正确答案，其余三个是干扰项。网页会自动打乱顺序。
- `actions` 里只有一个 `ok: true`。
- 字符串里的引号请用「」，不要用英文双引号。

## 涵盖的 fraud 类型
CNP fraud、card testing / BIN attack、ATO（撞库、SIM swap）、friendly fraud、refund / INR abuse、synthetic identity、bust-out、盗用身份开户、promo abuse、APP scams（冒充、假买卖、BEC）、money mule、merchant fraud、triangulation、ACH fraud，以及一道"其实是好人"的陷阱题。
