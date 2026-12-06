// Fraud 题库
// 每道题：
//   types[0] 是正确的 fraud 类型，其他是干扰项（网页会自动打乱顺序）
//   actions 里 ok: true 的是最合适的应对
//   section 指向学习笔记的章节
const QUESTIONS = [
  {
    id: 1,
    level: "入门",
    scenario: "一个新账户，注册 10 分钟后就用一张美国信用卡买了 2 台 iPhone。登录 IP 在另一个国家，收货地址是一个转运仓库，还选了加急配送。",
    types: ["CNP fraud（盗卡网购）", "ATO（盗号）", "Friendly fraud（本人欺诈）", "Promo abuse（薅羊毛）"],
    signals: ["新账户 + 马上大额消费", "IP 国家和卡的国家不一样", "转运仓库地址 + 加急配送", "高价、容易转卖的商品"],
    actions: [
      { t: "触发 3DS 验证，并且先 hold 订单，送人工审核", ok: true, why: "信号很强但不是 100%。3DS 能确认是不是持卡人，通过了还能把 fraud chargeback 的责任转给发卡行；hold 给审核留时间。" },
      { t: "直接放行，等 chargeback 来了再说", ok: false, why: "等 chargeback 来，货早就寄走了，损失收不回来。" },
      { t: "封掉这个国家的所有交易", ok: false, why: "打击面太大，会误伤大量好人。" },
      { t: "只看 CVV 对不对，对了就放行", ok: false, why: "钓鱼网站会连 CVV 一起偷，CVV 只能挡最低级的盗卡。" }
    ],
    english: "Several strong signals line up, but it's not certain. So I'd trigger 3DS and hold the order for review, instead of a hard decline.",
    section: "§1.6 A1"
  },
  {
    id: 2,
    level: "入门",
    scenario: "一个卖贴纸的小商户，凌晨 2 点到 3 点之间收到 300 笔 $1 的交易，用了 280 张不同的卡，其中 70% 被拒。",
    types: ["Card testing（试卡）", "Merchant fraud（商户欺诈）", "CNP fraud（盗卡网购）", "Money mule（钱骡）"],
    signals: ["短时间内大量不同的卡", "金额很小而且一样", "Decline rate 很高", "时间在半夜"],
    actions: [
      { t: "对这个商户的结账页加 CAPTCHA 和限流，封掉试了很多张卡的设备和 IP，拒绝时返回统一的错误信息", ok: true, why: "挡住机器人，又不影响其他商户。统一错误信息让坏人没法知道是卡号错还是 CVV 错。" },
      { t: "冻结这个商户的账户", ok: false, why: "商户是受害者，不是坏人。冻结它没有挡住攻击，还伤了商户。" },
      { t: "全平台拒绝所有 $1 的交易", ok: false, why: "打击面太大，很多正常的小额交易会被误伤。" },
      { t: "不用管，反正 70% 都被拒了", ok: false, why: "那 30% 成功的卡会被拿去大额盗刷，商户还要为每次尝试付手续费。" }
    ],
    english: "This looks like card testing: many distinct cards, tiny amounts and a high decline rate. I'd add a CAPTCHA and rate limits at this merchant, and return generic decline messages.",
    section: "§1.6 A2、§5.3"
  },
  {
    id: 3,
    level: "入门",
    scenario: "张阿姨的账户用了 6 年，一直用同一部 iPhone 在芝加哥登录。今天凌晨，一台新的安卓手机从另一个国家登录，5 分钟内改了邮箱和密码，加了一个新的银行账户，然后要把 $2,000 余额全部提现。",
    types: ["ATO（盗号）", "Friendly fraud（本人欺诈）", "Synthetic identity（合成身份）", "Card testing（试卡）"],
    signals: ["新设备 + 新国家登录", "登录后马上改邮箱和密码", "加了新的银行账户", "马上把余额全部提走"],
    actions: [
      { t: "先 hold 提现，用旧手机或旧邮箱做验证，并通知旧的联系方式", ok: true, why: "这是经典的 ATO 套路：新设备 → 改资料 → 转钱。冷静期 + 联系真主人，能在钱走之前拦住。" },
      { t: "放行，因为密码是对的", ok: false, why: "撞库、钓鱼都能拿到正确的密码，密码对不代表是本人。" },
      { t: "发一封确认邮件到新邮箱", ok: false, why: "新邮箱就是坏人改的，确认邮件会发到坏人手里。" },
      { t: "永久封号", ok: false, why: "张阿姨是受害者。应该先保护账户、联系她，而不是把她赶走。" }
    ],
    english: "This is a classic takeover pattern: a new device, a quick change of email and password, then money moving out. I'd hold the withdrawal and verify through her old phone and email.",
    section: "§1.6 B1"
  },
  {
    id: 4,
    level: "入门",
    scenario: "一位用户过去一年用同一台电脑、同一个地址，买了 12 次游戏点卡，从没出过问题。这次买了 $200 的点卡，第二天跟银行说「这不是我买的」。他家里有一个 12 岁的孩子。",
    types: ["Friendly fraud（本人欺诈）", "ATO（盗号）", "CNP fraud（盗卡网购）", "Refund abuse（退款滥用）"],
    signals: ["同一设备、同一地址有很长的正常历史", "交易本身看起来完全正常", "事后才说「不是我」", "家里有孩子（family fraud）"],
    actions: [
      { t: "提交 representment，用之前同一设备、同一地址的无争议交易作为证据", ok: true, why: "交易本身是本人设备做的。用历史证据反驳 chargeback，钱有机会追回来。" },
      { t: "把这个用户以后的所有交易都拒绝", ok: false, why: "他一年来都是好客户，一刀切会失去一个长期客户。" },
      { t: "认定是盗号，帮他重置密码", ok: false, why: "没有任何新设备、新 IP 的信号，不像盗号。" },
      { t: "什么都不做，直接接受 chargeback", ok: false, why: "有很强的证据却不用，就是白白亏钱。" }
    ],
    english: "Everything matches his normal history, so this looks like friendly fraud. I'd fight the chargeback with evidence, like prior undisputed orders from the same device and address.",
    section: "§1.6 D1"
  },
  {
    id: 5,
    level: "中等",
    scenario: "一个小时内，同一批 IP 对 5 万个不同的账户尝试登录，98% 密码错误。登录成功的 2% 账户，只是查看了余额，没有做任何交易。",
    types: ["ATO：撞库（credential stuffing）", "Card testing（试卡）", "Promo abuse（薅羊毛）", "Synthetic identity（合成身份）"],
    signals: ["少量 IP 对大量不同账户登录", "失败率极高", "成功后只「看看」，在确认哪些账户能用"],
    actions: [
      { t: "按 IP 和设备限流、加 bot detection；对登录成功的账户强制改密码，下次登录要 step-up", ok: true, why: "既挡住正在进行的攻击，也保护了已经被试出密码的那 2% 账户。" },
      { t: "等这些账户真的有交易了再处理", ok: false, why: "坏人只是在「确认能用」，下一步就是转钱，等就晚了。" },
      { t: "冻结那 5 万个账户", ok: false, why: "98% 的账户坏人根本没登进去，冻结它们只会打扰好人。" },
      { t: "封掉所有海外 IP", ok: false, why: "撞库常用代理和数据中心 IP，封国家既挡不住，又误伤好人。" }
    ],
    english: "This is credential stuffing: a few IPs trying passwords leaked from other sites. I'd rate-limit those IPs, force a password reset on the accounts they got into, and step up their next login.",
    section: "§1.6 B1"
  },
  {
    id: 6,
    level: "中等",
    scenario: "用户说他的手机突然没信号了。一个小时后，有人用短信验证码重置了他的密码，把余额全部转走。",
    types: ["ATO：SIM swap（换卡劫持）", "APP scam（被骗转账）", "Friendly fraud（本人欺诈）", "Money mule（钱骡）"],
    signals: ["手机突然没信号（号码被转到坏人的 SIM 卡上）", "马上用短信验证码重置密码", "很快把钱转走"],
    actions: [
      { t: "如果手机号最近换过 SIM 卡，就不接受短信验证码作为唯一验证，改用 app 推送或 passkey", ok: true, why: "SIM swap 的弱点就是短信验证码。换了 SIM 卡是一个很强的风险信号。" },
      { t: "多发几次短信验证码", ok: false, why: "短信会发到坏人的手机上，发多少次都没用。" },
      { t: "取消所有的短信验证", ok: false, why: "很多好人只能用短信，全部取消会让他们登不进去。" },
      { t: "让用户自己承担损失", ok: false, why: "用户是受害者。而且平台验证方式的弱点被利用，平台通常也要负责。" }
    ],
    english: "This is a SIM swap. The attacker moved the user's number and received the reset code. I'd stop trusting SMS codes on numbers with a recent SIM change, and use app-based approval instead.",
    section: "§1.5.3、§1.6 B1"
  },
  {
    id: 7,
    level: "中等",
    scenario: "一位买家过去 3 个月买了 8 次高价球鞋，其中 6 次说「没收到货」，申请退款。物流记录显示 6 次都已经送到了门口。",
    types: ["Refund / INR abuse（退款滥用）", "CNP fraud（盗卡网购）", "Triangulation（三角欺诈）", "Merchant fraud（商户欺诈）"],
    signals: ["「没收到货」的比例特别高", "物流显示已送达", "都是高价商品"],
    actions: [
      { t: "给这个买家打一个 abuse score：之后的高价订单要求签收，暂停自动退款，先人工核查", ok: true, why: "针对这个人加 friction，不影响其他买家。签收让「没收到」说不出口。" },
      { t: "每次都自动退款，保证客户体验", ok: false, why: "这是在奖励滥用，他会一直这么做。" },
      { t: "所有买家的球鞋订单都要求签收", ok: false, why: "绝大部分买家是正常的，全部加签收会伤害体验。" },
      { t: "认定是快递公司的问题", ok: false, why: "6 次都「恰好」出问题，概率太低了，模式在买家身上。" }
    ],
    english: "Six not-received claims on delivered orders is a pattern, not bad luck. I'd give this buyer an abuse score, require signatures on high-value orders, and pause automatic refunds.",
    section: "§1.6 D2"
  },
  {
    id: 8,
    level: "中等",
    scenario: "一个新开户的「Michael Lee」，SSN 是有效号码，但这个 SSN 3 年前才发放，而他自称 45 岁。手机号是虚拟号码。同一个地址过去半年已经有 9 个不同的人开户。",
    types: ["Synthetic identity（合成身份）", "Third-party application fraud（盗用真人身份开户）", "ATO（盗号）", "Promo abuse（薅羊毛）"],
    signals: ["SSN 发放时间跟年龄对不上", "虚拟手机号", "同一个地址有很多「不同的人」开户"],
    actions: [
      { t: "跟官方数据核对 SSN、名字和生日是否匹配，要求 KYC，并用 linkage 查同一个地址的其他账户", ok: true, why: "合成身份没有真实的受害者来投诉，只能靠核对身份和找关联账户来发现。" },
      { t: "开户后给正常额度，看他以后还不还钱", ok: false, why: "合成身份常常会先养信用，再一次性刷爆跑路（bust-out），等发现就晚了。" },
      { t: "通知这个 SSN 的主人", ok: false, why: "这个 SSN 很可能属于一个小孩，或者根本没人在用，联系不到人。" },
      { t: "只要 SSN 有效就放行", ok: false, why: "合成身份用的正是有效的 SSN，只是配了假名字和假生日。" }
    ],
    english: "The SSN was issued three years ago, but he says he's 45. That points to a synthetic identity. I'd verify the SSN against name and birth date, and use linkage on the address.",
    section: "§1.6 C2"
  },
  {
    id: 9,
    level: "中等",
    scenario: "一个信用卡账户正常用了 14 个月，每月按时还款，额度从 $1,000 涨到了 $8,000。这周 3 天内突然刷满 $8,000，买的都是电子产品和礼品卡。他还用一张支票「还款」了 $5,000，额度恢复以后，又马上刷满了。",
    types: ["Bust-out（养号后刷爆跑路）", "Friendly fraud（本人欺诈）", "Card testing（试卡）", "CNP fraud（盗卡网购）"],
    signals: ["长期正常后突然刷满", "好转卖的商品", "用支票还款，钱还没到账额度就恢复了", "额度恢复后马上又刷满"],
    actions: [
      { t: "还款真正到账之前不恢复额度，先冻结新的消费，送人工审核", ok: true, why: "Bust-out 的关键是「假还款 → 额度恢复 → 再刷一次」。等钱到账再恢复，就切断了这一步。" },
      { t: "他一直按时还款，是好客户，继续放行", ok: false, why: "前 14 个月的按时还款，正是为了把额度养高。" },
      { t: "马上把额度提高，留住这个客户", ok: false, why: "这正是坏人想要的。" },
      { t: "等下个月账单出来再看", ok: false, why: "到那时额度已经刷满好几轮了。" }
    ],
    english: "This looks like a bust-out: months of good behavior, then maxing out the line fast. The key step is the fake payment. So I'd restore credit only after a payment clears.",
    section: "§1.6 C3"
  },
  {
    id: 10,
    level: "入门",
    scenario: "推荐奖励是每推荐一人得 $10。一个用户推荐了 40 个「新用户」。这 40 个账户都是在同一台设备上注册的，注册完领了奖励，之后从没消费过。",
    types: ["Promo / referral abuse（薅羊毛）", "Synthetic identity（合成身份）", "Money mule（钱骡）", "Card testing（试卡）"],
    signals: ["很多账户共用同一台设备", "注册时间很集中", "领完奖励就不再使用"],
    actions: [
      { t: "按设备和手机号限制奖励次数；奖励等被推荐的人完成第一笔真实交易后再发", ok: true, why: "去掉了作弊的动机，正常推荐朋友的人几乎感觉不到。" },
      { t: "取消整个推荐活动", ok: false, why: "推荐活动对增长有用，因为一部分人作弊就全砍掉，代价太大。" },
      { t: "封掉所有共用设备的账户", ok: false, why: "一家人共用一台电脑很正常，要看账户数量和行为，不能一刀切。" },
      { t: "不管，$10 而已", ok: false, why: "40 × $10 = $400，而且会被很多人复制，损失会放大。" }
    ],
    english: "Forty accounts from one device that never transact is promo abuse. I'd cap rewards per device and phone, and pay out only after a real first transaction.",
    section: "§1.6 F1"
  },
  {
    id: 11,
    level: "中等",
    scenario: "一位 70 岁的用户第一次使用转账功能，要转 $9,000 给一个刚注册 2 天的账户，备注写着「安全账户」。她平时只用这个账户网购一些小东西。她已经通过了密码和短信验证。",
    types: ["APP scam：冒充诈骗（impersonation）", "ATO（盗号）", "Friendly fraud（本人欺诈）", "Money mule（钱骡）"],
    signals: ["第一次给这个收款人转钱，而且金额很大", "跟她平时的行为差很多", "收款账户很新", "备注「安全账户」是冒充银行或警察的典型话术"],
    actions: [
      { t: "弹出针对性的诈骗提醒，先延迟这笔转账，联系用户确认；同时检查收款账户是不是钱骡", ok: true, why: "付款的人就是本人，验证工具都没用。只能靠「行为反常」和「收款方可疑」，再给她冷静的时间。" },
      { t: "再让她做一次 3DS 或短信验证", ok: false, why: "她本人就在操作，再验证多少次都会通过。" },
      { t: "她已经通过验证了，放行", ok: false, why: "这正是 APP 诈骗难的地方：验证通过不代表没被骗。" },
      { t: "直接永久封掉她的账户", ok: false, why: "她是受害者，封号只会让她更孤立，更容易被骗子操控。" }
    ],
    english: "She's authorizing the payment herself, so passwords and codes don't help. I'd look at how unusual this is for her and how risky the receiver is. Then I'd show a targeted warning and delay the payment.",
    section: "§1.6 G1"
  },
  {
    id: 12,
    level: "中等",
    scenario: "一位买家在社交平台上看到一台 $600 的二手相机。卖家要求用「Friends and Family」方式付款，说这样「不用手续费」。买家付了钱以后，卖家马上把他拉黑了。",
    types: ["APP scam：假买卖（purchase scam）", "Friendly fraud（本人欺诈）", "Triangulation（三角欺诈）", "Merchant fraud（商户欺诈）"],
    signals: ["买东西却用「朋友转账」方式付款", "卖家主动要求避开购买保护", "付款后马上失联"],
    actions: [
      { t: "当用户用「朋友转账」给陌生人付大额时，弹出提醒：「如果是买东西，请用 Goods and Services，才有购买保护」；同时看收款账户的风险", ok: true, why: "在付款前提醒，比事后追钱有效得多。收款账户的风险能帮你决定提醒要多强。" },
      { t: "事后帮买家追回钱", ok: false, why: "朋友转账没有购买保护，钱通常很难追回来。" },
      { t: "禁止所有「朋友转账」", ok: false, why: "绝大部分朋友转账是正常的，比如跟朋友 AA 吃饭。" },
      { t: "让买家自己去报警", ok: false, why: "平台能在付款前就降低风险，不能只把问题推给用户。" }
    ],
    english: "The seller pushed for a friends-and-family payment to avoid buyer protection. That's a classic purchase scam. I'd warn the sender before paying a stranger that way, and score the receiver's risk.",
    section: "§1.6 G1（💭 一般性理解）"
  },
  {
    id: 13,
    level: "中等",
    scenario: "一个 20 岁学生的账户，平时每月只有几十美元的交易。最近 2 周收到了来自 35 个不同陌生人的转账，每笔 $300 到 $900。每次钱到账 1 小时内，就被转到同一个海外账户。",
    types: ["Money mule（钱骡）", "Promo abuse（薅羊毛）", "ATO（盗号）", "Card testing（试卡）"],
    signals: ["很多不相关的人转钱进来", "钱进来马上转出去（pass-through）", "跟平时的交易规模差很多", "都转到同一个海外账户"],
    actions: [
      { t: "限制转出、hold 资金，上报 AML / compliance 团队（可能要提交 SAR），并查那 35 个转账人是不是诈骗受害者", ok: true, why: "钱骡是诈骗的出口。挡住转出，可能还能帮受害者追回钱。" },
      { t: "他是学生，可能是在做兼职，放行", ok: false, why: "很多钱骡正是被「在家兼职、帮公司转账」的假工作骗来的。" },
      { t: "只封掉那个海外账户", ok: false, why: "海外账户通常不在你的平台上，你封不了。" },
      { t: "等收到投诉再处理", ok: false, why: "到那时钱已经转到海外，追不回来了。" }
    ],
    english: "Many unrelated senders, then fast outflows to one account abroad, is a money mule pattern. I'd hold outgoing funds and escalate to compliance. Those senders may also be scam victims.",
    section: "§1.6 H1"
  },
  {
    id: 14,
    level: "进阶",
    scenario: "一个新开 2 个月的「电子产品」网店，前 6 周每天大约 $2,000 的交易。这周突然变成每天 $80,000，平均单价从 $50 跳到 $700。买家开始投诉没收到货，而商户每天都把钱全部提走。",
    types: ["Merchant fraud：收钱跑路（bust-out merchant）", "Card testing（试卡）", "Friendly fraud（本人欺诈）", "Triangulation（三角欺诈）"],
    signals: ["新商户交易量突然暴涨", "平均单价突然跳高", "买家投诉没收到货", "钱一到账就全部提走"],
    actions: [
      { t: "延迟放款，设置 rolling reserve（扣住一部分收入），限制交易量，并送人工审核", ok: true, why: "商户跑了以后，平台要赔钱给买家。先扣住钱，平台就有钱赔。" },
      { t: "发一封邮件提醒商户注意客户体验", ok: false, why: "如果是故意跑路，邮件没有任何作用。" },
      { t: "等买家的 chargeback 都来了再处理", ok: false, why: "到那时商户早就把钱提走消失了。" },
      { t: "生意好是好事，给他提高额度", ok: false, why: "这正是收钱跑路之前的典型样子。" }
    ],
    english: "A new merchant with a sudden spike in volume and ticket size, plus not-received complaints, looks like a bust-out. I'd delay payouts and hold a rolling reserve before the money leaves.",
    section: "§1.6 E1"
  },
  {
    id: 15,
    level: "进阶",
    scenario: "你是一个运动用品商家。最近同一个账户下了 25 笔订单，用了 25 张不同的卡，寄到 25 个不同州的地址，收件人名字都跟持卡人不一样。几周后，陆续收到 fraud chargeback。",
    types: ["Triangulation（三角欺诈）", "Card testing（试卡）", "Promo abuse（薅羊毛）", "Friendly fraud（本人欺诈）"],
    signals: ["一个账户用了很多张不同的卡", "寄到很多个不相关的地址", "收件人和持卡人名字对不上"],
    actions: [
      { t: "用 linkage 把「账户 ↔ 卡 ↔ 收货地址」连起来，加一条规则：一个账户用了多张卡、寄往多个地址就 hold；封掉这个账户", ok: true, why: "单看每一笔都像正常订单，只有把卡和地址连起来，才看得出是一个人在操作。" },
      { t: "联系收件人，要求他们退货", ok: false, why: "收件人是在假网店付了钱的真买家，他们也是受害者。" },
      { t: "只对单笔大额订单做审核", ok: false, why: "每笔订单金额可能都很正常，单看金额抓不到。" },
      { t: "停止往外州发货", ok: false, why: "打击面太大，会伤害大量正常客户。" }
    ],
    english: "One account using many cards and shipping to many unrelated people points to triangulation fraud. I'd link accounts, cards and addresses, and hold orders that fit that pattern.",
    section: "§1.6 A3、§5.7"
  },
  {
    id: 16,
    level: "进阶",
    scenario: "一个钱包账户刚绑定了一个银行账户。银行户名是「Robert Chen」，钱包用户名是「Kevin Smith」。绑定后马上充值 $3,000，10 分钟后全部转给另一个用户。",
    types: ["ACH / bank funding fraud（用别人的银行账户充值）", "Friendly fraud（本人欺诈）", "Card testing（试卡）", "Promo abuse（薅羊毛）"],
    signals: ["银行户名和用户名字对不上", "新绑定马上大额充值", "充值后马上转走"],
    actions: [
      { t: "核实银行账户归属和户名；钱真正到账（ACH 清算完成）之前，不让转出", ok: true, why: "ACH 被退回要几天到几周。钱到账前先 hold，就算之后被退回，钱也还在平台上。" },
      { t: "放行，充值成功就说明账户是他的", ok: false, why: "ACH 的「充值成功」只是发起成功，几周后真主人还能说「没授权」把钱退回去（R10）。" },
      { t: "禁止所有用户绑定银行账户", ok: false, why: "银行账户是重要的付款方式，不能因噎废食。" },
      { t: "等 ACH 被退回再处理", ok: false, why: "到那时钱早就被转走了，平台要自己承担损失。" }
    ],
    english: "The account holder's name doesn't match, and the money moves out right away. I'd verify bank ownership and hold the funds until the ACH transfer clears.",
    section: "§1.6 I1"
  },
  {
    id: 17,
    level: "进阶",
    scenario: "一个申请人的名字、生日、SSN 全都对得上，征信记录有 20 年。但邮箱是昨天刚注册的，手机号是预付卡号码，申请时 IP 在另一个州，收卡地址上周刚改过。",
    types: ["Third-party application fraud（盗用真人身份开户）", "Synthetic identity（合成身份）", "ATO（盗号）", "Friendly fraud（本人欺诈）"],
    signals: ["身份信息是真的、历史很长", "但联系方式全是新的", "IP 和地址跟这个人的历史对不上", "地址刚改过"],
    actions: [
      { t: "要求 KYC：证件 + 自拍 + 活体检测；核实手机号是不是本人在用", ok: true, why: "身份是真的，但操作的人可能不是本人。证件加自拍能确认「是不是这个人本人在申请」。" },
      { t: "征信 20 年很好，直接批准", ok: false, why: "这正是坏人选这个身份的原因：好的征信能拿到高额度。" },
      { t: "按合成身份处理，核对 SSN", ok: false, why: "SSN、名字、生日都对得上，这是真人的身份被偷了，不是合成的。" },
      { t: "直接拒绝，不解释", ok: false, why: "也可能是真本人刚换了手机和邮箱，应该先验证，而不是直接拒绝。" }
    ],
    english: "The identity is real, but none of the contact details match this person's history. So it may be stolen. I'd step up to an ID and selfie check before approving.",
    section: "§1.6 C1"
  },
  {
    id: 18,
    level: "进阶",
    scenario: "一家小公司的财务收到「供应商」发来的邮件：「我们换了银行账户，这个月 $45,000 的货款请打到新账户。」邮件地址跟平时的只差一个字母。",
    types: ["APP scam：BEC（冒充商业邮件）", "ATO（盗号）", "Merchant fraud（商户欺诈）", "Money mule（钱骡）"],
    signals: ["突然要求换收款账户", "金额大", "发件地址有细微差别"],
    actions: [
      { t: "用收款人名字核对（Confirmation of Payee），并用以前存的电话号码回拨供应商确认；第一次给新账户的大额付款先延迟", ok: true, why: "BEC 的关键是「冒充」。用一个坏人控制不了的渠道去核实，就能拆穿。" },
      { t: "回复这封邮件确认", ok: false, why: "回复会直接发到坏人手里，他当然会说「是的」。" },
      { t: "财务已经通过了公司登录验证，放行", ok: false, why: "付款的人就是本人，验证没有用。" },
      { t: "拒绝所有国际转账", ok: false, why: "跟这个问题无关，而且打击面太大。" }
    ],
    english: "A sudden request to change bank details is a classic business email scam. I'd confirm the payee's name and call the supplier on a number we already have, not one from the email.",
    section: "§1.5.6、§1.6 G1"
  },
  {
    id: 19,
    level: "陷阱题",
    scenario: "一个用了 5 年的账户，用的是常用的手机。今天在东京一家酒店的 Wi-Fi 下，买了一张 $300 的东京地铁和景点通票。卡是美国发的卡。",
    types: ["很可能是好人（出国旅行）", "CNP fraud（盗卡网购）", "ATO（盗号）", "Card testing（试卡）"],
    signals: ["账户很老、设备是常用设备", "IP 国家跟卡不一样，但买的东西跟所在地吻合", "金额正常"],
    actions: [
      { t: "放行，最多用 3DS 的无感验证", ok: true, why: "唯一的风险信号是「国家不一样」，其他信号都很干净。拒绝一个正在旅行的好客户，代价很大。" },
      { t: "国家不一样，直接拒绝", ok: false, why: "这就是 false positive：误伤了一个旅行中的好人，他可能从此不用你的卡。" },
      { t: "冻结账户，等用户回国再说", ok: false, why: "让一个在国外的人用不了钱，体验非常差。" },
      { t: "送人工审核，等 24 小时", ok: false, why: "他现在就要坐地铁，等 24 小时等于拒绝。" }
    ],
    english: "Only one signal is off, the country. Everything else is clean: an old account, a known device and a purchase that fits the location. Declining here is a costly false positive.",
    section: "§1.6 A1、§3.1"
  },
  {
    id: 20,
    level: "进阶",
    scenario: "10 分钟内，有 500 张卡各刷了 $0.50。这些卡号的前 12 位都一样，后 4 位是连续的数字。",
    types: ["Card testing：BIN attack（猜卡号）", "CNP fraud（盗卡网购）", "Promo abuse（薅羊毛）", "Merchant fraud（商户欺诈）"],
    signals: ["卡号前几位相同、后几位连续", "超小金额", "短时间大量尝试"],
    actions: [
      { t: "识别连续卡号的模式并拦截，按设备和 IP 限流，并通知发卡行这一段 BIN 正在被攻击", ok: true, why: "这些卡号是用程序猜出来的。通知发卡行，它们就能提前保护这些卡。" },
      { t: "拒绝这个 BIN 的所有交易", ok: false, why: "这个 BIN 下有大量真实持卡人，全部拒绝会误伤他们。" },
      { t: "金额这么小，不用管", ok: false, why: "猜中的卡号会被拿去大额盗刷。" },
      { t: "让每个持卡人自己去检查账单", ok: false, why: "持卡人不知道自己的卡号被猜中了，等他们发现就晚了。" }
    ],
    english: "Sequential card numbers with tiny amounts is a BIN attack: bots are guessing valid numbers. I'd block the pattern, rate-limit the source, and tell the issuer which range is under attack.",
    section: "§1.6 A2"
  }
];
