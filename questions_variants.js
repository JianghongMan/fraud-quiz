// 变体题（51–90）和陷阱题（91–100）
// types[0] 是正确答案；字符串里的引号用「」
QUESTIONS.push(...[
  {
    id: 51, level: "中等",
    scenario: "一个新账户用一张卡买了 $400 的游戏激活码。激活码是电子的，付款后马上发到邮箱。这个账户 20 分钟内又用另外 2 张卡各买了 $400。",
    types: ["CNP fraud（盗卡买虚拟商品）", "Promo abuse（薅羊毛）", "Friendly fraud（本人欺诈）", "Card testing（试卡）"],
    signals: ["虚拟商品马上到账，没有发货时间可以拦截", "一个账户用了多张卡", "激活码很容易转卖"],
    actions: [
      { t: "对虚拟商品用更严的阈值：新账户加 3DS，同一账户多张卡触发 velocity 规则，必要时延迟几分钟发码", ok: true, why: "虚拟商品一发出就收不回来，必须在发码之前拦住。" },
      { t: "跟实体商品用一样的规则", ok: false, why: "实体商品还能在发货前 hold，虚拟商品不行，风险更高。" },
      { t: "停止卖激活码", ok: false, why: "打击面太大，这是正常的业务。" },
      { t: "发码以后再审核", ok: false, why: "码已经被用掉或卖掉了。" }
    ],
    english: "Digital codes are delivered instantly, so there's no shipping window to stop them. I'd use stricter thresholds for digital goods, like 3DS for new accounts and a cap on cards per account.",
    section: "§1.6 A1"
  },
  {
    id: 52, level: "中等",
    scenario: "一个账户用一张美国卡订了 3 张从拉各斯飞伦敦的机票，乘客名字跟持卡人都不一样，航班是 6 小时后起飞。",
    types: ["CNP fraud（盗卡买机票）", "Friendly fraud（本人欺诈）", "Merchant fraud（商户欺诈）", "Promo abuse（薅羊毛）"],
    signals: ["乘客和持卡人名字对不上", "临近起飞，留给核查的时间很短", "卡的国家和航线没有关系"],
    actions: [
      { t: "触发 3DS；不通过就送人工快速审核，必要时联系持卡人", ok: true, why: "机票是盗卡最爱的商品之一，起飞后就无法挽回。但给家人买票也很常见，所以先验证，不要直接拒。" },
      { t: "给别人买票都拒绝", ok: false, why: "帮家人、同事订票非常普遍，会误伤大量好人。" },
      { t: "放行，等 chargeback", ok: false, why: "航班一起飞，损失就确定了。" },
      { t: "只检查 CVV", ok: false, why: "盗卡的人通常有 CVV。" }
    ],
    english: "Last-minute tickets for other passengers on a foreign card are a classic stolen-card pattern. But people do buy tickets for family. So I'd verify with 3DS first, and review fast if it fails.",
    section: "§1.6 A1"
  },
  {
    id: 53, level: "进阶",
    scenario: "最近一周，一个商户的交易里出现很多 $1–$3 的小额交易，每张卡只刷一次，来自上千个不同的 IP，每个 IP 每小时只有 1–2 次。按卡、按 IP 的 velocity 规则都没有触发。但这个商户整体的 decline rate 从 5% 涨到了 25%。",
    types: ["Card testing（分散式试卡，low and slow）", "CNP fraud（盗卡网购）", "Friendly fraud（本人欺诈）", "ATO（盗号）"],
    signals: ["每张卡、每个 IP 都很少，专门绕过 velocity 规则", "金额很小", "商户层面的 decline rate 暴涨"],
    actions: [
      { t: "在商户层面监控：小额交易占比、decline rate、新卡数量相对于平时的变化；异常时对这个商户的小额交易加 CAPTCHA 或 bot detection", ok: true, why: "坏人把攻击拆散了，单看每张卡看不出来，要在更高一层（商户、BIN）上汇总。" },
      { t: "把按卡的 velocity 阈值调到每小时 1 次", ok: false, why: "会误伤正常的重复购买，而且这次攻击每张卡本来就只刷 1 次。" },
      { t: "封掉这上千个 IP", ok: false, why: "这些通常是代理 IP，换一批就行了，封不完。" },
      { t: "Decline rate 高说明已经挡住了，不用管", ok: false, why: "成功的那 75% 正是被确认能用的卡。" }
    ],
    english: "The attacker spread the test across many cards and IPs to stay under velocity limits. So I'd monitor at the merchant level, like the share of tiny transactions and the decline rate, and add bot checks there.",
    section: "§1.6 A2、§5.6"
  },
  {
    id: 54, level: "入门",
    scenario: "一个慈善机构的捐款页面，一晚上收到 2,000 笔 $1 的捐款，来自 1,900 张不同的卡，一半以上被拒。",
    types: ["Card testing（利用捐款页试卡）", "Promo abuse（薅羊毛）", "Money mule（钱骡）", "Friendly fraud（本人欺诈）"],
    signals: ["捐款页可以随便填金额，又不发货，很适合试卡", "大量不同的卡、小额、高拒绝率"],
    actions: [
      { t: "给捐款页加 CAPTCHA 和限流，设置最低捐款金额，按设备和 IP 限制尝试次数", ok: true, why: "捐款页是试卡的热门目标。加一点 friction 就能挡住机器人，对真捐款人影响很小。" },
      { t: "高兴，收到了很多捐款", ok: false, why: "这些不是真捐款，被盗的卡主会来 dispute，机构还要付手续费。" },
      { t: "关闭捐款页", ok: false, why: "会失去真实的捐款。" },
      { t: "只拒绝被拒过一次的卡", ok: false, why: "坏人每张卡本来就只试一次。" }
    ],
    english: "Donation pages are popular for card testing, because any amount works and nothing ships. I'd add a CAPTCHA, rate limits and a minimum amount.",
    section: "§1.6 A2"
  },
  {
    id: 55, level: "进阶",
    scenario: "一个人打电话给客服，说自己是账户主人，手机丢了，要求把绑定的手机号换成新号码。他能说出名字、生日和地址。半小时后，新号码收到验证码，账户里的钱被转走。",
    types: ["ATO：社会工程（social engineering）客服", "SIM swap（换卡劫持）", "Friendly fraud（本人欺诈）", "Synthetic identity（合成身份）"],
    signals: ["通过客服改了关键的联系方式", "名字、生日、地址都是很容易在网上买到的信息", "改完马上转钱"],
    actions: [
      { t: "客服改手机号、邮箱时也要走强验证（比如 app 推送到旧设备、证件 + 自拍），改完后有冷静期，并通知旧的联系方式", ok: true, why: "客服是盗号的后门。改关键信息的流程要跟登录一样严，甚至更严。" },
      { t: "能说出生日和地址就算验证通过", ok: false, why: "这些信息在数据泄露里随处可见，坏人很容易拿到。" },
      { t: "禁止客服修改任何信息", ok: false, why: "真的丢了手机的用户会完全没办法。" },
      { t: "开除这个客服", ok: false, why: "问题在流程，不在个人。" }
    ],
    english: "The attacker used customer support as a back door. Name, birth date and address are easy to buy. So I'd require strong verification for contact changes through support, plus a cooling-off period.",
    section: "§1.6 B1"
  },
  {
    id: 56, level: "进阶",
    scenario: "一个用户在同一个已登录的会话（session）里，前 10 分钟在纽约正常浏览。然后同一个 session 突然从另一个国家的 IP 发起请求，修改收货地址并下了大额订单。期间没有任何新的登录。",
    types: ["ATO：会话劫持（session / cookie 被盗）", "CNP fraud（盗卡网购）", "Friendly fraud（本人欺诈）", "Card testing（试卡）"],
    signals: ["同一个 session 中途换了 IP 和国家（impossible travel）", "没有登录事件，所以登录风控完全没触发", "马上改地址、下大单"],
    actions: [
      { t: "不只在登录时打分，在敏感操作（改地址、大额支付）时也重新评估；session 中途 IP 或设备突变就要求重新验证", ok: true, why: "坏人偷的是登录后的 cookie，绕过了登录检查。所以风控要贯穿整个 session。" },
      { t: "加强登录时的验证", ok: false, why: "坏人根本没有登录，加强登录挡不住他。" },
      { t: "让所有 session 每 5 分钟过期", ok: false, why: "好人体验会非常差。" },
      { t: "等用户自己发现", ok: false, why: "货发出去就晚了。" }
    ],
    english: "There was no login, so the attacker likely stole a session cookie. I'd re-check risk at sensitive actions, not just at login. A mid-session jump in IP or device should trigger re-verification.",
    section: "§1.5.4、§1.6 B1"
  },
  {
    id: 57, level: "中等",
    scenario: "一个账户 2 年没有登录过。今天突然登录，马上加了一个新的收款银行账户，并申请把 $1,500 余额全部提走。",
    types: ["ATO（沉睡账户被盗）", "Money mule（钱骡）", "Promo abuse（薅羊毛）", "Friendly fraud（本人欺诈）"],
    signals: ["长期沉睡的账户突然活跃", "马上加新的收款账户", "马上把余额提光"],
    actions: [
      { t: "沉睡账户重新活跃时要 step-up；新加的收款账户先 hold 一段时间再允许提现，并通知旧的联系方式", ok: true, why: "沉睡账户的主人很少登录，被盗了也不会马上发现，是坏人最喜欢的目标。" },
      { t: "放行，余额本来就是用户的", ok: false, why: "如果是坏人登录，钱就被转走了。" },
      { t: "注销所有沉睡账户", ok: false, why: "主人可能只是很久没用，注销会引起投诉。" },
      { t: "只发一封邮件通知", ok: false, why: "主人 2 年没登录，邮箱可能也不常看。只通知不拦，钱还是会走。" }
    ],
    english: "Dormant accounts are attractive targets, because owners won't notice quickly. Reactivation plus a new payout account plus a full cash-out is a takeover pattern. I'd step up and hold the new payout method.",
    section: "§1.6 B1、§5.5"
  },
  {
    id: 58, level: "进阶",
    scenario: "用户点了一封「账户异常」的邮件，进入一个跟真网站一模一样的页面，输入了密码和短信验证码。1 分钟内，坏人在新设备上用这组密码和验证码成功登录。",
    types: ["ATO：实时钓鱼（real-time phishing）", "SIM swap（换卡劫持）", "Credential stuffing（撞库）", "Friendly fraud（本人欺诈）"],
    signals: ["密码和验证码都是对的", "从用户输入到坏人登录只隔了 1 分钟", "新设备"],
    actions: [
      { t: "推广 passkey 或 app 内确认（会显示登录的设备和位置）；新设备登录即使验证码对，也要看设备和行为风险，敏感操作再加验证", ok: true, why: "实时钓鱼能转发短信验证码，但 passkey 绑定了真实域名，假网站拿不到。" },
      { t: "验证码对了就放行", ok: false, why: "实时钓鱼正是把验证码当场转发给坏人。" },
      { t: "要求用户每周换密码", ok: false, why: "跟这个攻击无关，还会让用户更容易用弱密码。" },
      { t: "发更长的验证码", ok: false, why: "长短都能被实时转发。" }
    ],
    english: "A real-time phishing page can relay both the password and the SMS code. So a correct code isn't proof. Passkeys help, because they only work on the real website.",
    section: "§1.5.3"
  },
  {
    id: 59, level: "入门",
    scenario: "一位用户 dispute 了一笔 $14.99 的扣款，说不认识。查到他 6 个月前订阅了一个健身 app，账单上显示的商户名是「XYZ*DIGSVC 8885551234」。",
    types: ["Friendly fraud（不小心的：认不出账单）", "CNP fraud（盗卡网购）", "ATO（盗号）", "Merchant fraud（商户欺诈）"],
    signals: ["小额、每月固定的扣款", "账单上的名字跟 app 名字完全不一样", "用户确实订阅过"],
    actions: [
      { t: "让商户把账单名称改成用户认得出的名字；每次扣款前发提醒；这次提交订阅记录反驳", ok: true, why: "很多 friendly fraud 只是因为用户认不出扣款。改一个名字就能少掉一大批 dispute。" },
      { t: "认定用户在说谎，封号", ok: false, why: "他很可能是真的没认出来，不是故意的。" },
      { t: "认定是盗卡，给用户退款并换卡", ok: false, why: "没有盗卡的信号，换卡也解决不了账单名字的问题。" },
      { t: "取消所有订阅产品", ok: false, why: "问题在账单名字，不在订阅本身。" }
    ],
    english: "This looks like accidental friendly fraud: the customer didn't recognize the billing name. I'd ask the merchant to use a clearer descriptor, and send a reminder before each charge.",
    section: "§1.5.6、§1.6 D1"
  },
  {
    id: 60, level: "入门",
    scenario: "一个家长发现信用卡上有 15 笔游戏道具的扣款，共 $600，说都不是自己买的。查到这些交易都来自家里的平板电脑，那台平板之前也用来买过东西。",
    types: ["Friendly fraud（家人用的：family fraud）", "ATO（盗号）", "CNP fraud（盗卡网购）", "Card testing（试卡）"],
    signals: ["家里的常用设备", "很多笔小额游戏道具", "家长不知情，很可能是孩子买的"],
    actions: [
      { t: "用设备历史证明是家里的设备；同时建议开启购买密码或家长控制，避免再次发生", ok: true, why: "这是典型的 family fraud。证据能追回损失，家长控制能从源头预防。" },
      { t: "当成盗卡，全额退款", ok: false, why: "交易来自家里的设备，不是外部的坏人。" },
      { t: "封掉这个游戏账户", ok: false, why: "这是一家人的账户，封号只会失去客户。" },
      { t: "让家长自己去起诉孩子", ok: false, why: "不现实，也不是平台该说的话。" }
    ],
    english: "The purchases came from the family's own tablet, so this is likely a child, not a fraudster. I'd use the device history as evidence, and suggest a purchase password or parental controls.",
    section: "§1.6 D1"
  },
  {
    id: 61, level: "进阶",
    scenario: "最近 1 个月，有 60 个不同的买家在不同商户申请「没收到货」退款，理由的文字几乎一模一样，而且这些退款申请都是从同一个设备提交的。",
    types: ["Refund-as-a-service（专业代退款团伙）", "Friendly fraud（本人欺诈）", "Triangulation（三角欺诈）", "Card testing（试卡）"],
    signals: ["很多不同的买家，用的是同一套说法", "提交退款的设备是同一台（代办的人）", "跨多个商户"],
    actions: [
      { t: "用 linkage 把提交设备和这些买家连起来；这些退款先暂停自动处理，要求更强的证据；把这个设备和模式加入规则", ok: true, why: "单个买家看起来都很正常，只有把设备和说法连起来，才看得出背后是同一个团伙。" },
      { t: "每个退款单独处理", ok: false, why: "单独看每一单都像真的，会全部通过。" },
      { t: "拒绝所有「没收到货」的退款", ok: false, why: "真没收到货的买家会被误伤。" },
      { t: "只通知商户", ok: false, why: "平台才看得到跨商户的模式，商户单独看不出来。" }
    ],
    english: "Sixty buyers using the same refund story from one device points to a refund-as-a-service ring. Each case looks normal alone. So I'd link them by device and text, and pause automatic refunds for that cluster.",
    section: "§1.6 D2、§5.7"
  },
  {
    id: 62, level: "中等",
    scenario: "一个买家退回了一台 $1,200 的笔记本电脑。仓库收到时，包裹重量只有 0.3 公斤，里面是一块砖头。他之前也退过 2 次电子产品。",
    types: ["Return fraud（退货欺诈）", "CNP fraud（盗卡网购）", "Merchant fraud（商户欺诈）", "Card testing（试卡）"],
    signals: ["退回的包裹重量明显不对", "高价电子产品", "有退货历史"],
    actions: [
      { t: "高价商品退货先称重、检查，确认后再退款；给这个买家打 abuse score，之后的高价退货先验货再退", ok: true, why: "先退款再验货，就给了坏人空子。对高价商品顺序要反过来。" },
      { t: "收到退货单号就自动退款", ok: false, why: "这正是坏人利用的流程。" },
      { t: "停止所有电子产品的退货", ok: false, why: "正常退货的好客户会被伤害，可能还违反消费者保护规定。" },
      { t: "算物流丢件，自己承担", ok: false, why: "这是有证据的欺诈，不是物流问题。" }
    ],
    english: "The returned box weighed far less than a laptop. So I'd weigh and inspect high-value returns before refunding, and score this buyer for future returns.",
    section: "§1.6 D2"
  },
  {
    id: 63, level: "进阶",
    scenario: "一位老客户最近用另一张信用卡，挂在一个陌生人的信用卡下当 authorized user（附属卡用户）。他的信用分在 2 个月内从 580 涨到了 720，然后马上申请了你们的高额度信用卡。",
    types: ["Synthetic identity：靠附属卡养信用（piggybacking）", "Friendly fraud（本人欺诈）", "ATO（盗号）", "Card testing（试卡）"],
    signals: ["信用分短时间内暴涨", "主要来自挂在陌生人名下的附属卡", "涨完马上申请高额度"],
    actions: [
      { t: "看信用分是怎么涨的：如果主要来自跟陌生人的附属卡关系，就降低它的权重，先给低额度，表现好再提高", ok: true, why: "买附属卡位来快速刷信用分是合成身份和 bust-out 的常见准备动作。" },
      { t: "720 分，直接给高额度", ok: false, why: "分数是刷出来的，不代表真实的还款能力。" },
      { t: "拒绝所有有附属卡的申请人", ok: false, why: "很多人是挂在家人卡下的附属卡用户，非常正常。" },
      { t: "只看收入证明", ok: false, why: "收入证明也可能是假的，而且没有解决分数被刷高的问题。" }
    ],
    english: "The score jumped mostly from an authorized-user tie to a stranger. That's a common way to inflate credit. I'd discount that boost and start with a low limit.",
    section: "§1.6 C2"
  },
  {
    id: 64, level: "进阶",
    scenario: "一个开户申请使用的名字、生日、SSN 全部匹配，但官方记录显示这个人一年前已经去世。",
    types: ["Third-party application fraud（盗用死者身份）", "Synthetic identity（合成身份）", "Friendly fraud（本人欺诈）", "Promo abuse（薅羊毛）"],
    signals: ["身份信息是真实的", "但这个人已经去世", "死者不会去查自己的征信，盗用很难被发现"],
    actions: [
      { t: "开户时比对死亡记录；命中就拒绝，并用 linkage 查同一个设备、地址开的其他账户", ok: true, why: "死者身份是坏人的目标，因为没人会发现。查到一个，很可能背后还有一批。" },
      { t: "信息匹配，批准", ok: false, why: "信息匹配只说明身份是真的，不说明申请人是本人。" },
      { t: "当成合成身份处理", ok: false, why: "这是一个真实存在过的人的完整身份，不是拼凑的。" },
      { t: "联系本人确认", ok: false, why: "本人已经去世，联系不到。" }
    ],
    english: "The identity is real, but the person has died. Deceased identities are targeted because no one checks their credit. I'd screen against death records and look for linked accounts.",
    section: "§1.6 C1"
  },
  {
    id: 65, level: "中等",
    scenario: "凌晨 1 点到 2 点，注册量从平时的每小时 50 个暴涨到 1,000 个。邮箱都是「随机字母 + 数字@同一个小众域名」，设备信息显示大部分是模拟器。",
    types: ["Bot 批量注册（为后续 fraud 准备账户）", "Card testing（试卡）", "Friendly fraud（本人欺诈）", "ATO（盗号）"],
    signals: ["注册量突然暴涨", "邮箱格式一样、域名集中", "模拟器设备"],
    actions: [
      { t: "注册时加 bot detection 和 CAPTCHA；这批账户先限制功能（不能领奖励、不能转账），等进一步验证；把这个域名和设备模式加入规则", ok: true, why: "这些账户通常是为了薅羊毛、刷单或洗钱准备的。在用之前限制住，成本最低。" },
      { t: "注册量涨了是好事", ok: false, why: "这不是真实用户增长。" },
      { t: "等这些账户做了坏事再处理", ok: false, why: "到那时损失已经发生了。" },
      { t: "关闭注册", ok: false, why: "会挡住所有真实的新用户。" }
    ],
    english: "A sudden signup spike with patterned emails and emulators looks like a bot wave. Those accounts are usually staged for promo abuse or fraud. I'd add bot checks and restrict the new accounts until they're verified.",
    section: "§1.5.4"
  },
  {
    id: 66, level: "中等",
    scenario: "新用户首单立减 $20。发现有 500 个新账户的首单都寄到同一个地址，下单的设备大部分是同一批模拟器，买的都是一样的商品，然后转卖。",
    types: ["Promo abuse（批量刷新人券）", "Triangulation（三角欺诈）", "Friendly fraud（本人欺诈）", "Merchant fraud（商户欺诈）"],
    signals: ["很多新账户寄到同一个地址", "模拟器设备", "买同样的商品转卖"],
    actions: [
      { t: "按收货地址、设备、支付方式限制新人券的使用次数；对模拟器设备不发券", ok: true, why: "从「一个人真正能控制的东西」（地址、设备、卡）上限制，才能挡住批量小号。" },
      { t: "按账户限制，每个账户只能用一次", ok: false, why: "本来就是每个账户一次，坏人靠的是开很多账户。" },
      { t: "取消新人券", ok: false, why: "新人券对真实的获客有用。" },
      { t: "不管，反正卖出去了", ok: false, why: "每单亏 $20，500 单就是 $10,000。" }
    ],
    english: "Five hundred new accounts shipping to one address is coupon farming. Limiting per account doesn't help, because they just make more accounts. So I'd limit by address, device and payment method.",
    section: "§1.6 F1"
  },
  {
    id: 67, level: "进阶",
    scenario: "平台给买家 5% 返现。一个用户自己注册了一个商户，然后用自己的卡在自己的店里反复「买东西」，每月刷 $50,000，拿到 $2,500 返现。商品从来没有发货。",
    types: ["Cashback abuse（自买自卖刷返现）", "Money mule（钱骡）", "Friendly fraud（本人欺诈）", "Card testing（试卡）"],
    signals: ["买家和商户是同一个人（同设备、同银行账户）", "从不发货", "交易量和返现规则刚好匹配"],
    actions: [
      { t: "用 linkage 发现买家和商户是同一个人或同一伙人；这类交易不给返现，并追回已发的返现", ok: true, why: "关键是看出买卖双方其实是一个人。返现规则要排除关联交易。" },
      { t: "提高返现门槛", ok: false, why: "他会刷更多单来达到门槛。" },
      { t: "取消返现活动", ok: false, why: "真实的买家也会受影响。" },
      { t: "只看买家这一边的风险", ok: false, why: "单看买家，他只是一个消费很多的好客户。" }
    ],
    english: "The buyer and the merchant are the same person, so these are fake purchases to farm cashback. I'd link both sides by device and bank account, and exclude related-party transactions from rewards.",
    section: "§1.6 F1、§5.7"
  },
  {
    id: 68, level: "进阶",
    scenario: "一个新商户声称卖「办公用品」。很多信用卡用户在这里刷了接近额度的整数金额，比如 $3,000、$5,000，但没有任何发货记录。商户收到钱后，扣掉一点手续费，转给了这些持卡人。",
    types: ["信用卡套现（cash-out，持卡人和商户串通）", "Card testing（试卡）", "Friendly fraud（本人欺诈）", "Triangulation（三角欺诈）"],
    signals: ["整数金额、接近额度", "没有发货", "钱绕一圈又回到持卡人手上"],
    actions: [
      { t: "监控商户的「整数金额比例」「无物流比例」和资金回流；确认后停止放款，并通知发卡行这些持卡人的风险", ok: true, why: "套现让持卡人借到了不该借的现金，最后常常还不上，变成坏账。" },
      { t: "持卡人是自己刷自己的卡，没有受害者，不用管", ok: false, why: "放贷方是受害者：信用额度被当成现金借走，坏账风险很高。" },
      { t: "只拒绝整数金额的交易", ok: false, why: "坏人改成 $2,999 就绕过了。" },
      { t: "等持卡人还不上钱再说", ok: false, why: "那时候损失已经确定了。" }
    ],
    english: "Round amounts near the limit, no shipping, and money flowing back to cardholders means a cash-out scheme. The lender takes the risk. I'd monitor round amounts, shipping and fund flows, and stop payouts.",
    section: "§1.6 E1"
  },
  {
    id: 69, level: "中等",
    scenario: "一位用户在交友 app 上认识了一个人，聊了 3 个月。对方说在国外工作，因为海关扣了货需要交罚款，请她先借 $3,000。这是她第 4 次给这个人转钱，金额越来越大。",
    types: ["APP scam：感情诈骗（romance scam）", "Friendly fraud（本人欺诈）", "Money mule（钱骡）", "ATO（盗号）"],
    signals: ["反复给同一个收款人转钱，金额越来越大", "收款人从没见过面", "各种紧急的理由"],
    actions: [
      { t: "识别「同一收款人、金额递增、频率加快」的模式，弹出针对感情诈骗的提醒，延迟转账并联系用户；同时评估收款账户", ok: true, why: "感情诈骗的受害者通常很信任对方，普通提醒没用，要针对性的提醒和人工介入。" },
      { t: "她每次都通过了验证，放行", ok: false, why: "她是本人，验证没用。" },
      { t: "直接冻结她的账户", ok: false, why: "会让她很生气，也可能让她改用别的渠道继续转钱。" },
      { t: "等她自己发现", ok: false, why: "通常要到存款被骗光才会发现。" }
    ],
    english: "Repeated payments to the same new payee, growing in size, is a romance-scam pattern. She's authorizing it herself. So I'd show a targeted warning, delay the payment, and have someone reach out.",
    section: "§1.6 G1"
  },
  {
    id: 70, level: "中等",
    scenario: "一位用户过去一个月给一个加密货币平台充值了 5 次：$500、$1,000、$3,000、$8,000、$20,000。他说在一个「导师」的带领下投资，收益率每周 15%。",
    types: ["APP scam：投资诈骗（investment scam）", "Money mule（钱骡）", "Friendly fraud（本人欺诈）", "Promo abuse（薅羊毛）"],
    signals: ["金额快速递增", "承诺不现实的高收益", "有一个「导师」在指导"],
    actions: [
      { t: "对快速递增的大额加密充值弹出投资诈骗提醒，延迟大额转账，必要时人工联系用户", ok: true, why: "投资诈骗常常先让受害者小赚，再引导越投越多。越早介入，损失越小。" },
      { t: "他自愿投资，平台不该干涉", ok: false, why: "平台有责任提醒明显的诈骗模式，在有些地区也要承担赔付。" },
      { t: "禁止所有加密货币相关交易", ok: false, why: "正常的加密投资者会被误伤。" },
      { t: "等他提不出钱再处理", ok: false, why: "那时候钱已经被骗走了。" }
    ],
    english: "Fast-growing transfers to crypto, with a mentor promising 15% a week, look like an investment scam. I'd show a targeted warning and delay large transfers before the amounts grow further.",
    section: "§1.6 G1"
  },
  {
    id: 71, level: "进阶",
    scenario: "一位老人正在给一个「电脑技术支持」账户转 $1,500。设备数据显示，她的电脑上正在运行远程控制软件。",
    types: ["APP scam：冒充技术支持（tech support scam）", "ATO（盗号）", "Friendly fraud（本人欺诈）", "Card testing（试卡）"],
    signals: ["支付时有远程控制软件在运行", "收款方是「技术支持」", "老年用户"],
    actions: [
      { t: "检测到远程控制时暂停支付，弹出明确提醒（真正的技术支持不会让你转账），并人工联系用户", ok: true, why: "远程控制 + 付款是很强的诈骗信号，坏人可能正在操控她的电脑。" },
      { t: "放行，她是本人", ok: false, why: "她可能是被骗子一步步指挥着操作的，甚至是骗子在操作。" },
      { t: "禁止所有装了远程软件的用户付款", ok: false, why: "很多人工作需要远程软件。" },
      { t: "只让她再输一次密码", ok: false, why: "骗子在电话里会让她照做。" }
    ],
    english: "Remote-access software running during a payment to tech support is a strong scam signal. I'd pause the payment, show a clear warning, and have an agent call her.",
    section: "§1.6 G1、§1.5.4"
  },
  {
    id: 72, level: "中等",
    scenario: "一个求职者收到「录用通知」：在家做数据录入，时薪 $40。但要先付 $300 买「专用设备和培训资料」，付给一个个人账户。",
    types: ["APP scam：招聘诈骗（job scam）", "Money mule（钱骡）", "Promo abuse（薅羊毛）", "Friendly fraud（本人欺诈）"],
    signals: ["工作要先交钱", "收款方是个人账户，不是公司", "待遇好得不正常"],
    actions: [
      { t: "给这种收款方打风险分（新账户、收很多陌生人的小额钱）；付款时弹出提醒：「正规工作不会要你先付钱」", ok: true, why: "单个受害者只付一次，但收款方会收很多人的钱，从收款方抓更有效。" },
      { t: "放行，$300 金额不大", ok: false, why: "同一个收款方会骗很多人，加起来损失很大。" },
      { t: "禁止所有给个人账户的转账", ok: false, why: "绝大部分个人转账是正常的。" },
      { t: "等受害者投诉", ok: false, why: "收款方会在投诉之前把钱转走。" }
    ],
    english: "A job that asks you to pay first is a scam. One victim pays once, but the receiver collects from many people. So I'd score the receiving account, and warn the sender at payment time.",
    section: "§1.6 G1"
  },
  {
    id: 73, level: "中等",
    scenario: "一个人在网上看到一套很便宜的公寓出租。「房东」说自己在国外，没法带看，要求先付 $2,000 押金和第一个月房租，付完就寄钥匙。",
    types: ["APP scam：租房诈骗", "Friendly fraud（本人欺诈）", "Merchant fraud（商户欺诈）", "ATO（盗号）"],
    signals: ["价格明显低于市场", "房东说在国外、不能看房", "要求先付钱"],
    actions: [
      { t: "对「首次付款、大额、备注里有押金或房租」的转账弹出租房诈骗提醒；看收款账户是不是新开、是不是收了多人的押金", ok: true, why: "同一套假房源常常骗很多人，收款账户会收到好几笔押金。" },
      { t: "放行，交房租很正常", ok: false, why: "正常交房租是给已知的房东，这里是第一次付给陌生人。" },
      { t: "拒绝所有押金付款", ok: false, why: "真实的租房押金会被误伤。" },
      { t: "让用户自己去确认房子", ok: false, why: "平台可以提供更具体的提醒和收款方风险信息。" }
    ],
    english: "A cheap listing, a landlord who's abroad, and a deposit before viewing is a rental scam. I'd warn first-time payers sending deposits, and check whether the receiver is collecting deposits from many people.",
    section: "§1.6 G1"
  },
  {
    id: 74, level: "进阶",
    scenario: "一个卖家在网上卖一把 $500 的吉他。买家付了 $1,500，说「付错了」，请卖家把多出来的 $1,000 退到另一个账户。几天后，买家那笔 $1,500 被 chargeback 了。",
    types: ["Overpayment scam（多付款诈骗）", "Friendly fraud（本人欺诈）", "Triangulation（三角欺诈）", "Card testing（试卡）"],
    signals: ["故意多付钱", "要求把差价退到另一个账户", "原始付款用的是偷来的卡或会被撤回的资金"],
    actions: [
      { t: "提醒卖家：多付的钱只能原路退回，不要转到别的账户；监控「收到款后马上给第三方转出差价」的模式", ok: true, why: "原路退回，坏人就拿不到钱。转到别的账户，卖家就会白白损失 $1,000。" },
      { t: "按买家说的，把差价转到另一个账户", ok: false, why: "这正是诈骗的目的。原始付款被撤回后，卖家损失这笔转出的钱。" },
      { t: "钱已经到账了，很安全", ok: false, why: "到账不代表不会被撤回，chargeback 可以在几周后发生。" },
      { t: "把 $1,500 全部留下", ok: false, why: "原始付款会被 chargeback，最后还是要还。" }
    ],
    english: "This is an overpayment scam. The original payment gets reversed, and the seller loses what they sent to the other account. I'd tell sellers to refund only to the original payment method.",
    section: "§1.6 G1"
  },
  {
    id: 75, level: "中等",
    scenario: "一位老人打电话说要买 $2,000 的礼品卡，因为「税务局」打电话说她欠税，要用礼品卡缴纳，否则会被逮捕。",
    types: ["冒充政府的诈骗（礼品卡诈骗）", "CNP fraud（盗卡网购）", "Promo abuse（薅羊毛）", "Friendly fraud（本人欺诈）"],
    signals: ["要求用礼品卡付「税」或「罚款」", "制造恐慌和紧急感", "老年人突然大额买礼品卡"],
    actions: [
      { t: "对「首次大额买礼品卡」的用户弹出提醒：「政府机构不会要你用礼品卡付钱」；必要时暂停并联系用户", ok: true, why: "礼品卡一旦把卡号告诉骗子，钱就马上被花掉，很难追回。要在付款前提醒。" },
      { t: "她是本人，放行", ok: false, why: "本人被骗，验证没用。" },
      { t: "禁止所有礼品卡交易", ok: false, why: "绝大部分礼品卡是正常的送礼。" },
      { t: "等她发现后帮她退款", ok: false, why: "礼品卡已经被用掉了，没法退。" }
    ],
    english: "No government agency asks for gift cards. A first-time, large gift-card purchase by an elderly customer is a strong scam signal. I'd show a clear warning and pause before the codes are released.",
    section: "§1.6 G1"
  },
  {
    id: 76, level: "进阶",
    scenario: "一个账户用了 3 年，一直很正常。上个月起，登录设备换成了一台从没见过的手机，之后账户开始收到很多陌生人的转账，钱马上转出。原主人的老设备再也没出现过。",
    types: ["Money mule：账户被卖或出租（rent-a-account）", "ATO（盗号）", "Promo abuse（薅羊毛）", "Friendly fraud（本人欺诈）"],
    signals: ["老账户的使用方式突然完全变了", "换了新设备，老设备再也没出现", "开始出现过路钱的模式"],
    actions: [
      { t: "限制转出、hold 资金，上报 compliance；联系原主人确认是不是卖掉或出租了账户", ok: true, why: "账户被卖掉后，老账户的好历史会被坏人利用来通过风控。" },
      { t: "老账户历史很好，放行", ok: false, why: "账户历史好，正是坏人买它的原因。" },
      { t: "当成普通盗号，帮主人重置密码", ok: false, why: "原主人可能是自愿卖的，重置密码解决不了。" },
      { t: "只看转账金额大不大", ok: false, why: "关键是行为模式的突变，不是单笔金额。" }
    ],
    english: "A long-standing account suddenly changed devices and started passing money through. It may have been sold or rented. Its good history is exactly why fraudsters want it. I'd hold outflows and escalate.",
    section: "§1.6 H1"
  },
  {
    id: 77, level: "进阶",
    scenario: "一个账户在一周内，收到了来自 12 个不同州的现金存款和转账，每笔 $800–$2,000，存款地点分散在各地。钱集中到这个账户后，一次性转到另一家银行。",
    types: ["Money mule：漏斗账户（funnel account）", "Card testing（试卡）", "Friendly fraud（本人欺诈）", "Promo abuse（薅羊毛）"],
    signals: ["钱来自很多不同的地方", "集中到一个账户", "然后一次性转走"],
    actions: [
      { t: "标记为可疑的资金集中模式，hold 转出，上报 compliance（可能要提交 SAR），并查看资金来源和去向", ok: true, why: "漏斗账户是洗钱和诈骗资金转移的典型结构，要上报合规团队。" },
      { t: "可能是做生意，放行", ok: false, why: "正常生意不会从 12 个州收现金，再一次性转走。" },
      { t: "只看单笔金额，都不大，放行", ok: false, why: "洗钱常常故意把单笔金额控制得不大。" },
      { t: "直接关户，不上报", ok: false, why: "可疑活动有上报义务，而且关户会打草惊蛇。" }
    ],
    english: "Deposits from many states pooled into one account and then sent out at once is a funnel-account pattern. I'd hold the outflow and escalate to compliance for a possible SAR.",
    section: "§1.6 H1"
  },
  {
    id: 78, level: "进阶",
    scenario: "一个用户最近两周向外转账 15 次，每笔都是 $2,900–$2,990。平台的内部规则是单笔 $3,000 以上要额外审核。",
    types: ["Structuring（拆单，故意避开门槛）", "Card testing（试卡）", "Friendly fraud（本人欺诈）", "Promo abuse（薅羊毛）"],
    signals: ["每笔都刚好低于 $3,000 的门槛", "短时间内很多笔", "总额很大"],
    actions: [
      { t: "除了单笔门槛，再加一条累计金额的规则（比如 7 天累计），刚好低于门槛的交易反复出现时也要触发；上报 compliance", ok: true, why: "单笔门槛很容易被拆单绕过，所以要看一段时间内的累计金额和「卡着门槛」的模式。" },
      { t: "每笔都没超过门槛，放行", ok: false, why: "拆单就是为了让每一笔都看起来没问题。" },
      { t: "把单笔门槛降到 $2,000", ok: false, why: "坏人会改成拆到 $1,990，而且会审核更多正常交易。" },
      { t: "不公开门槛就行了", ok: false, why: "坏人可以慢慢试出门槛在哪里。" }
    ],
    english: "Fifteen transfers just under the $3,000 review line is structuring. A single-transaction threshold is easy to dodge. So I'd add a rolling total, and flag repeated amounts just under the limit.",
    section: "§1.6 H1"
  },
  {
    id: 79, level: "进阶",
    scenario: "一个登记为「花店」的商户，交易大多发生在凌晨 1 点到 4 点，单笔金额大多在 $200–$500，而且很多买家同一晚上会买好几次。商户的网站上只有 5 种花。",
    types: ["Transaction laundering（用合法外壳处理非法交易）", "Card testing（试卡）", "Friendly fraud（本人欺诈）", "Triangulation（三角欺诈）"],
    signals: ["交易时间跟花店完全不符", "金额和购买频率不像买花", "网站内容很少，像个空壳"],
    actions: [
      { t: "比较商户的交易模式和它登记的行业（MCC）是否一致；用爬虫检查网站；确认后停止放款并上报", ok: true, why: "这种商户可能在帮违禁业务（比如非法赌博）收钱，平台会面临 card network 罚款和合规风险。" },
      { t: "生意好就行，不用管", ok: false, why: "帮违禁业务收款，平台要承担严重的合规风险。" },
      { t: "只看 chargeback ratio", ok: false, why: "这类买家通常不会 dispute，chargeback 可能很低。" },
      { t: "禁止所有花店在晚上收款", ok: false, why: "打击面太大，而且坏人会换一个行业伪装。" }
    ],
    english: "A flower shop with most sales between 1 and 4 a.m. doesn't fit its category. It may be a front for something illegal. I'd compare the transaction pattern with the registered category, and check the website.",
    section: "§1.6 E1"
  },
  {
    id: 80, level: "进阶",
    scenario: "一个商户每天有很多笔交易，每笔都来自不同的卡。后来这些交易陆续被 fraud chargeback。发现这些卡都是被盗的卡，而商户收到钱后马上全部提走。",
    types: ["Merchant collusion（商户串通，用盗卡在自己店里刷）", "Card testing（试卡）", "Friendly fraud（本人欺诈）", "Promo abuse（薅羊毛）"],
    signals: ["商户收的几乎全是盗卡交易", "钱马上提走", "商户本身就是坏人的一部分"],
    actions: [
      { t: "延迟放款、设 rolling reserve；新商户的 fraud chargeback 比例异常时冻结放款并调查", ok: true, why: "商户和坏人一伙时，商户本身就是出口。扣住放款，平台才有钱赔。" },
      { t: "帮商户加 3DS，保护它", ok: false, why: "商户不是受害者，是参与者。" },
      { t: "只拒绝那些盗卡", ok: false, why: "坏人会换新的卡。要处理的是这个商户。" },
      { t: "等 chargeback 都来了再处理", ok: false, why: "那时商户已经提走所有钱了。" }
    ],
    english: "When nearly all of a merchant's sales use stolen cards and the money leaves right away, the merchant is likely in on it. I'd delay payouts, hold a reserve and freeze funds while investigating.",
    section: "§1.6 E1"
  },
  {
    id: 81, level: "进阶",
    scenario: "一个商户的退款金额远超它的销售额。很多退款被退到了从来没在这家店买过东西的卡上。",
    types: ["Merchant refund fraud（商户用退款把钱转出去）", "Friendly fraud（本人欺诈）", "Refund abuse（买家退款滥用）", "Card testing（试卡）"],
    signals: ["退款比销售还多", "退款打到没买过东西的卡上", "退款被用来转移资金"],
    actions: [
      { t: "规定退款只能退到原来付款的那张卡，并且不能超过原交易金额；监控退款和销售的比例", ok: true, why: "「无关联退款」能把钱从平台转走。只允许原路退回，就堵住了这个口子。" },
      { t: "退款是好事，说明商户服务好", ok: false, why: "退款比销售还多，而且退到陌生的卡，明显不正常。" },
      { t: "只看商户的 chargeback ratio", ok: false, why: "这种模式不会产生 chargeback，看不出来。" },
      { t: "禁止所有退款", ok: false, why: "正常的退款是消费者的基本权利。" }
    ],
    english: "Refunds larger than sales, sent to cards that never bought anything, means the merchant is using refunds to move money out. I'd only allow refunds to the original card, capped at the original amount.",
    section: "§1.6 E1"
  },
  {
    id: 82, level: "中等",
    scenario: "Marketplace 上一个新卖家，卖热门耳机，价格比市场低 40%。他给每个订单都上传了物流单号，但单号查出来都是寄到别的城市的、很便宜的小包裹。买家陆续投诉没收到货。",
    types: ["卖家欺诈：假物流单号（fake tracking）", "Friendly fraud（本人欺诈）", "Card testing（试卡）", "Promo abuse（薅羊毛）"],
    signals: ["价格低得不正常", "物流单号的目的地和重量跟订单对不上", "买家集中投诉"],
    actions: [
      { t: "核对物流单号的目的地和重量是否跟订单一致；对新卖家延迟放款，直到确认送达", ok: true, why: "坏人用真实但无关的单号来骗过「已发货」检查。核对细节、延迟放款，平台就不会先把钱给他。" },
      { t: "有物流单号就算已发货，马上放款", ok: false, why: "这正是坏人利用的漏洞。" },
      { t: "禁止低价商品", ok: false, why: "真的有促销和清仓的好卖家。" },
      { t: "让买家自己去找卖家", ok: false, why: "卖家会消失，平台要承担 buyer protection 的赔付。" }
    ],
    english: "The tracking numbers are real, but they go to other cities with tiny weights. So the seller is faking shipment. I'd validate tracking details against the order and hold payouts for new sellers until delivery.",
    section: "§1.6 E1"
  },
  {
    id: 83, level: "中等",
    scenario: "一个用户绑定了银行账户，一个月内充值 6 次，每次 $500，每次都被银行退回（余额不足）。但每次退回之前，他都已经把钱花掉了。",
    types: ["ACH funding fraud（反复充值被退回：kiting）", "Card testing（试卡）", "Friendly fraud（本人欺诈）", "Promo abuse（薅羊毛）"],
    signals: ["反复充值、反复被退回", "每次都在退回前把钱花掉", "利用了「先给额度、后清算」的时间差"],
    actions: [
      { t: "根据退回历史降低这个用户的即时到账额度：有过退回的，钱真正到账前不能用", ok: true, why: "他利用的是到账前就能用钱的时间差。对高风险用户取消这个时间差就行了。" },
      { t: "每次退回后发邮件提醒", ok: false, why: "他是故意的，提醒没用。" },
      { t: "取消所有用户的即时到账", ok: false, why: "绝大部分用户的充值是正常的，取消会伤害体验。" },
      { t: "让他继续充值，以后会还的", ok: false, why: "损失会越来越大。" }
    ],
    english: "He spends the money before the bank returns the transfer, again and again. So I'd remove instant availability for users with return history, and make funds usable only after they clear.",
    section: "§1.6 I1"
  },
  {
    id: 84, level: "进阶",
    scenario: "一个用户在同一天内，在 5 家不同的先买后付（BNPL）平台各下了一单 $800 的电子产品。每家平台都只看到了一单，所以都批准了。第一期还款日，5 家都没收到钱。",
    types: ["Loan stacking（同时在多家平台借款）", "Friendly fraud（本人欺诈）", "Card testing（试卡）", "Triangulation（三角欺诈）"],
    signals: ["同一天在多家平台借款", "每家都只看得到自己这一单", "第一期就违约（first payment default）"],
    actions: [
      { t: "使用征信或行业共享数据，查看用户最近在别家的借款申请；短时间内多次申请就降低额度或拒绝", ok: true, why: "每家单独看都没问题，问题在加起来。只有共享数据才看得到全貌。" },
      { t: "每家只看自己的数据就够了", ok: false, why: "那就永远看不到他在别家同时借了钱。" },
      { t: "拒绝所有电子产品的分期", ok: false, why: "打击面太大，电子产品是分期的主要场景。" },
      { t: "等第一期违约后再催收", ok: false, why: "First payment default 通常说明一开始就没打算还，很难催回来。" }
    ],
    english: "Each lender saw only one small loan, so all five approved. That's loan stacking. I'd use bureau or shared industry data to see recent applications elsewhere, and lower the limit when there are many.",
    section: "§1.6 C3"
  },
  {
    id: 85, level: "进阶",
    scenario: "审计发现，一个客服员工过去半年给 12 个账户手动免除了手续费、提高了额度。这 12 个账户里有 8 个跟这个员工共用同一个地址或银行账户。",
    types: ["Insider fraud（内部员工欺诈）", "ATO（盗号）", "Promo abuse（薅羊毛）", "Synthetic identity（合成身份）"],
    signals: ["员工的手动操作集中在少数账户", "这些账户跟员工本人有关联", "操作都是对账户有利的"],
    actions: [
      { t: "监控员工的手动操作：异常集中、跟自己有关联的账户要报警；敏感操作要第二个人审批", ok: true, why: "内部人员有权限，最难防。要监控操作日志，并且敏感操作不能一个人说了算。" },
      { t: "相信员工，不用监控", ok: false, why: "内部欺诈造成的损失可能很大，而且很难发现。" },
      { t: "取消所有员工的手动操作权限", ok: false, why: "客服需要这些权限来帮助真正的客户。" },
      { t: "只处理这一个员工", ok: false, why: "要从流程上防止下一次，而不只是处理这一个人。" }
    ],
    english: "Eight of the twelve accounts this employee helped share an address or bank account with them. That's insider fraud. I'd monitor manual actions for links to staff, and require a second approver for sensitive changes.",
    section: "§1.5.6、§5.7"
  },
  {
    id: 86, level: "进阶",
    scenario: "Marketplace 上一个卖家卖名牌包，价格只有官网的一半。买家都收到了真货，而且都是从知名商城直接寄出的。几周后，那家知名商城收到大量 fraud chargeback。",
    types: ["Triangulation（三角欺诈，假卖家用盗卡下单）", "Merchant fraud：收钱跑路", "Friendly fraud（本人欺诈）", "Refund abuse（退款滥用）"],
    signals: ["价格低得不正常，却收到真货", "货是从别的商城直接寄出的", "那家商城后来收到 fraud chargeback"],
    actions: [
      { t: "监控价格异常低的卖家，以及「订单都由第三方商城直接发货」的模式；联系那家商城确认，下架并冻结卖家的款", ok: true, why: "买家收到了货，不会投诉，所以平台很难发现。要从价格和发货来源上找线索。" },
      { t: "买家都收到货了，没问题", ok: false, why: "真正的受害者是被盗卡的人和那家商城。" },
      { t: "要求买家退货", ok: false, why: "买家是不知情的，他们付了钱。" },
      { t: "禁止卖名牌包", ok: false, why: "打击面太大。" }
    ],
    english: "Buyers get real goods at half price, shipped straight from another retailer. That retailer later gets fraud chargebacks. So the seller is paying with stolen cards. I'd flag abnormally low prices and third-party fulfillment.",
    section: "§1.6 A3"
  },
  {
    id: 87, level: "进阶",
    scenario: "一个用户的账户被盗。坏人没有直接转走余额，而是用这个账户收了 20 个陌生人的转账，再转出去。原主人一个月后才发现。",
    types: ["ATO + money mule（被盗的账户被当成钱骡）", "Promo abuse（薅羊毛）", "Friendly fraud（本人欺诈）", "Card testing（试卡）"],
    signals: ["账户被盗（新设备、行为突变）", "被用来收转很多陌生人的钱", "原主人不知情"],
    actions: [
      { t: "同时处理两件事：用 ATO 的方式恢复账户、联系原主人；用钱骡的方式 hold 资金、追查付款人是不是诈骗受害者、上报合规", ok: true, why: "这是两种 fraud 叠加：账户主人是受害者，付款人可能也是。两边都要处理。" },
      { t: "当成钱骡，封掉账户并追究主人", ok: false, why: "主人是被盗号的受害者，不是同伙。" },
      { t: "只帮主人重置密码", ok: false, why: "那 20 个付款人可能是诈骗受害者，他们的钱也要处理。" },
      { t: "只看金额大不大", ok: false, why: "关键是行为模式变成了过路钱。" }
    ],
    english: "This is two problems at once. The account was taken over, then used as a mule. So I'd restore the account for the real owner, and also hold funds and check whether the senders are scam victims.",
    section: "§1.6 B1、§1.6 H1"
  },
  {
    id: 88, level: "中等",
    scenario: "一个账户 10 分钟内，在同一个商户用同一张卡下了 8 单，每单 $49，都寄到不同的地址。",
    types: ["CNP fraud（盗卡后快速刷单）", "Card testing（试卡）", "Promo abuse（薅羊毛）", "Friendly fraud（本人欺诈）"],
    signals: ["同一张卡、短时间多笔", "每单刚好低于 $50（可能是某个检查门槛）", "寄到很多不同地址"],
    actions: [
      { t: "用 velocity 规则（同卡、同账户短时间多单）触发 step-up；寄往多个地址的订单先 hold", ok: true, why: "坏人在卡被发现之前尽快刷，而且故意把金额压在门槛下面。Velocity 能抓住这种节奏。" },
      { t: "每单都低于 $50，放行", ok: false, why: "金额刚好低于门槛，本身就是一个信号。" },
      { t: "当成试卡处理", ok: false, why: "试卡是很多张卡、超小金额。这里是一张卡、正常金额、快速消费。" },
      { t: "拒绝这个商户所有 $49 的订单", ok: false, why: "会误伤正常买家。" }
    ],
    english: "One card, eight orders in ten minutes, all just under $50 and shipped to different addresses. The fraudster is spending fast before the card is blocked. I'd trigger velocity rules and hold multi-address orders.",
    section: "§1.6 A1、§5.2"
  },
  {
    id: 89, level: "中等",
    scenario: "一个买家收到了一件 $300 的连衣裙，参加完婚礼后，以「不合身」为由退货，退回的裙子有明显穿过的痕迹，吊牌已经被剪了。他过去一年这样退了 10 次。",
    types: ["Return policy abuse（穿过再退：wardrobing）", "CNP fraud（盗卡网购）", "Card testing（试卡）", "Merchant fraud（商户欺诈）"],
    signals: ["穿过以后才退", "吊牌被剪", "反复发生"],
    actions: [
      { t: "给这个用户打 abuse score，对高频退货的人收紧政策（比如要求吊牌完整才退款），而不是对所有人收紧", ok: true, why: "这是政策滥用，不是盗卡。针对少数高频滥用者，不伤害大多数正常退货的人。" },
      { t: "所有人都不能退服装", ok: false, why: "绝大部分退货是正常的，这会严重伤害体验。" },
      { t: "继续全额退款", ok: false, why: "在鼓励滥用。" },
      { t: "当成盗卡报给发卡行", ok: false, why: "用的是他自己的卡，跟盗卡无关。" }
    ],
    english: "This is wardrobing: wearing an item, then returning it. It's policy abuse, not stolen cards. I'd target the few repeat abusers with stricter terms, instead of tightening returns for everyone.",
    section: "§1.6 D2"
  },
  {
    id: 90, level: "中等",
    scenario: "一个用户的邮箱 3 天前刚注册，名字是「aaa bbb」，地址是一个空地。他第一笔交易就买了 $2,500 的显卡，用的是一张预付卡（prepaid card）。",
    types: ["CNP fraud（新账户 + 预付卡买高价商品）", "Friendly fraud（本人欺诈）", "Promo abuse（薅羊毛）", "Money mule（钱骡）"],
    signals: ["很新的邮箱、明显假的名字", "地址无效", "预付卡（购买时不用实名）", "首单就是高价商品"],
    actions: [
      { t: "多个信号叠加，直接 decline 或要求 KYC 验证后才能下单", ok: true, why: "几乎没有一个信号是正常的，误伤的可能性很低，可以用较重的动作。" },
      { t: "只看金额，在额度内就放行", ok: false, why: "额度只说明卡里有钱，不说明是本人。" },
      { t: "放行并寄到那个地址", ok: false, why: "地址无效，坏人很可能会中途改地址。" },
      { t: "让他下次再买", ok: false, why: "没有处理风险。" }
    ],
    english: "Almost every signal is bad here: a new email, a fake name, an invalid address and a prepaid card on a $2,500 first order. With so little chance of a false positive, a decline or a required ID check is reasonable.",
    section: "§1.5.2、§1.6 A1"
  },

  // ---------- 陷阱题（91–100）：看起来像坏人的好人 ----------
  {
    id: 91, level: "陷阱题",
    scenario: "一个用了 4 年的账户，今天第一次从一台新 iPhone 登录，买了一个 $80 的手机壳。登录时用的是原来的密码，并且用旧手机上的 app 确认了登录。",
    types: ["很可能是好人（换了新手机）", "ATO（盗号）", "CNP fraud（盗卡网购）", "Card testing（试卡）"],
    signals: ["新设备是唯一的风险信号", "已经用旧手机确认了登录", "买的是新手机的手机壳，非常合理"],
    actions: [
      { t: "放行。旧设备已经确认过了，新设备可以加入信任列表", ok: true, why: "换新手机是最常见的「新设备」原因。已经完成了强验证，再拦就是误伤。" },
      { t: "新设备，拒绝", ok: false, why: "每个换手机的好人都会被拒，误伤率极高。" },
      { t: "要求上传证件", ok: false, why: "已经用旧手机确认过了，再加重验证是多余的 friction。" },
      { t: "冻结账户 24 小时", ok: false, why: "严重影响好人的体验。" }
    ],
    english: "A new device alone isn't enough. He confirmed the login on his old phone, and a phone case fits a new phone. So I'd approve and trust the new device.",
    section: "§1.5.4、§3.1"
  },
  {
    id: 92, level: "陷阱题",
    scenario: "一个用了 6 年的账户，用常用的电脑付了一笔 $18,000 的大学学费，收款方是一所大学。付款人姓 Wang，学生姓 Li。每年这个时候都有一笔类似的付款。",
    types: ["很可能是好人（帮家人付学费）", "CNP fraud（盗卡网购）", "APP scam（被骗转账）", "Money mule（钱骡）"],
    signals: ["名字不一样（可能是亲戚，或者母亲随父姓、孩子随父姓等）", "收款方是已知的大学", "每年同一时间都有类似付款"],
    actions: [
      { t: "放行。收款方可信，而且有每年同期的历史，名字不同在家庭付款里很常见", ok: true, why: "有一个强的好信号（固定的年度模式 + 可信的收款方），比名字不同的弱信号更重要。" },
      { t: "名字不一样，拒绝", ok: false, why: "家人互相付款很常见，名字不同不代表是 fraud。" },
      { t: "金额大，送人工审核等 3 天", ok: false, why: "可能错过缴费截止日，对好客户伤害很大。" },
      { t: "当成诈骗，弹出提醒", ok: false, why: "收款方是真实的大学，而且有历史，不是陌生人。" }
    ],
    english: "The names differ, but the payee is a known university, and the same payment happens every year. That history outweighs the name mismatch. So I'd approve it.",
    section: "§3.1"
  },
  {
    id: 93, level: "陷阱题",
    scenario: "黑色星期五那天，一个用了 3 年的账户在 2 小时内下了 6 单，总共 $2,400，都是平时常买的电子产品和衣服，用的是常用设备和常用地址。",
    types: ["很可能是好人（节假日集中购物）", "CNP fraud（盗卡后快速刷单）", "Card testing（试卡）", "Promo abuse（薅羊毛）"],
    signals: ["短时间多单（velocity 高）", "但设备、地址、商品类型都跟平时一样", "黑五本来就是集中购物的日子"],
    actions: [
      { t: "放行。节假日要调整 velocity 规则，结合设备和地址等好信号一起判断", ok: true, why: "只看 velocity 会在旺季误伤大量好客户。设备和地址都正常，风险很低。" },
      { t: "Velocity 超标，拒绝", ok: false, why: "在一年中最重要的销售日误伤老客户，损失很大。" },
      { t: "每一单都要 3DS", ok: false, why: "会增加放弃率，旺季的转化特别重要。" },
      { t: "等第二天再处理", ok: false, why: "等于拒绝，促销可能已经结束了。" }
    ],
    english: "The velocity is high, but it's Black Friday, and the device, address and products all match his history. I'd approve, and adjust velocity rules for peak shopping days.",
    section: "§3.6"
  },
  {
    id: 94, level: "陷阱题",
    scenario: "一个老用户下单时，账单地址的 AVS 检查没通过。查到他上个月刚搬家，收货地址是新家，而银行里还是旧地址。其他信号都正常。",
    types: ["很可能是好人（刚搬家，银行还没更新地址）", "CNP fraud（盗卡网购）", "Triangulation（三角欺诈）", "ATO（盗号）"],
    signals: ["AVS 不通过是唯一的风险信号", "用户最近改过地址，跟搬家吻合", "设备和行为都正常"],
    actions: [
      { t: "放行，或者用 3DS 做一次轻验证。AVS 只是一个弱信号，不能单独用来拒绝", ok: true, why: "AVS 对刚搬家的人经常对不上。单独用它拒绝，误伤会很多。" },
      { t: "AVS 不通过，拒绝", ok: false, why: "这正是 AVS 最常见的误报原因。" },
      { t: "要求他先去银行改地址", ok: false, why: "这是很大的 friction，客户可能直接放弃。" },
      { t: "冻结账户", ok: false, why: "没有任何其他风险信号。" }
    ],
    english: "AVS fails for people who just moved, and everything else is normal. AVS is a weak signal, so I'd never decline on it alone. I'd approve, or at most use a light 3DS check.",
    section: "§1.5.2"
  },
  {
    id: 95, level: "陷阱题",
    scenario: "一个用中国发行的卡的用户，最近 6 个月都在波士顿登录和消费，买的是教科书、超市日用品和公寓水电费。今天交了 $1,200 的房租。",
    types: ["很可能是好人（留学生）", "CNP fraud（盗卡网购）", "Money mule（钱骡）", "APP scam（被骗转账）"],
    signals: ["卡的国家和所在地不一样", "但 6 个月稳定在同一个城市", "消费内容非常像学生的日常生活"],
    actions: [
      { t: "放行。长期稳定的消费模式比「卡的国家不一样」更有说服力", ok: true, why: "留学生和外派员工是「国家不一致」最常见的好人群体。要看行为的一致性，不是只看国家。" },
      { t: "卡的国家不一样，拒绝", ok: false, why: "会误伤大量留学生和外派员工。" },
      { t: "每笔交易都要求 KYC", ok: false, why: "对一个行为稳定 6 个月的用户，这是过度的 friction。" },
      { t: "当成钱骡上报", ok: false, why: "没有任何过路钱的模式。" }
    ],
    english: "The card country doesn't match, but six months of steady student-like spending in Boston is strong evidence. Students and expats are the most common good users with a country mismatch. I'd approve.",
    section: "§3.1"
  },
  {
    id: 96, level: "陷阱题",
    scenario: "一个开了 2 年的小商户，平时每天 $500 的交易。昨天它的产品被一个网红推荐，今天交易量变成每天 $30,000。平均单价没变，退款率很低，每单都有真实的物流记录，买家也都是正常用户。",
    types: ["很可能是好商户（网红带来的真实流量）", "Merchant fraud：收钱跑路", "Card testing（试卡）", "Transaction laundering（交易洗白）"],
    signals: ["交易量暴涨是唯一的风险信号", "单价、退款率、物流都正常", "有清楚的外部原因（网红推荐）"],
    actions: [
      { t: "不冻结。可以暂时适度延迟一部分放款，同时联系商户确认，并盯住退款和 chargeback", ok: true, why: "交易量暴涨要关注，但其他信号都健康。冻结会伤害一个正在成长的好商户。" },
      { t: "交易量暴涨，马上冻结商户", ok: false, why: "这会在商户最关键的时候切断它的现金流，很可能失去这个商户。" },
      { t: "完全不管", ok: false, why: "交易量暴涨仍然值得关注，适度的观察和沟通是合理的。" },
      { t: "拒绝超出平时量的交易", ok: false, why: "等于拒绝大量真实的买家。" }
    ],
    english: "The volume spike is the only red flag. Ticket size, refunds and shipping all look healthy, and there's a clear reason. I wouldn't freeze the merchant. I'd reach out, maybe delay part of the payout, and watch chargebacks.",
    section: "§1.6 E1"
  },
  {
    id: 97, level: "陷阱题",
    scenario: "每个月 1 号前后，一个账户都会收到 8 笔转账，每笔 $1,500–$2,000，来自 8 个不同的人。备注都是「房租」。这些钱月底会转到一个银行账户。这个模式已经持续了 3 年。",
    types: ["很可能是好人（房东收房租）", "Money mule（钱骡）", "Structuring（拆单）", "APP scam（被骗转账）"],
    signals: ["很多人转钱进来，看起来像钱骡", "但每月固定时间、固定的人、固定的金额", "持续 3 年，钱也不是马上转出"],
    actions: [
      { t: "放行。稳定的、长期的模式跟钱骡的「突然出现、马上转出」完全不同", ok: true, why: "钱骡的特点是突然出现、陌生人、马上转走。这里样样都相反。" },
      { t: "多人转入，当成钱骡上报", ok: false, why: "只看了「多人转入」，没看时间规律和历史。" },
      { t: "要求每个租客都做 KYC", ok: false, why: "对正常的收房租行为增加了大量 friction。" },
      { t: "冻结账户直到房东解释", ok: false, why: "房东和租客都会受影响。" }
    ],
    english: "Many senders can look like a mule. But here it's the same tenants, the same dates and the same amounts for three years, and the money isn't moved out right away. That's a landlord collecting rent.",
    section: "§1.6 H1"
  },
  {
    id: 98, level: "陷阱题",
    scenario: "一个用了 8 年的账户，每次都通过 VPN 登录，IP 显示在不同的国家。但用的一直是同一台电脑，消费模式稳定，从没有 dispute。",
    types: ["很可能是好人（为了隐私使用 VPN）", "ATO（盗号）", "CNP fraud（盗卡网购）", "Money mule（钱骡）"],
    signals: ["VPN 和 IP 国家变化是风险信号", "但设备 8 年没变，行为稳定", "没有任何 dispute 记录"],
    actions: [
      { t: "放行。对这个用户来说，VPN 是他的「正常」，要跟他自己的历史比，而不是跟所有人比", ok: true, why: "风控要看偏离个人基线的程度。对这个人来说，突然不用 VPN 反而更值得注意。" },
      { t: "用 VPN 就拒绝", ok: false, why: "很多注重隐私的人长期用 VPN，会误伤他们。" },
      { t: "每次都要求 3DS", ok: false, why: "对一个 8 年的稳定用户，这是不必要的 friction。" },
      { t: "要求他关掉 VPN", ok: false, why: "这是用户的隐私选择，不应该强制。" }
    ],
    english: "For this user, a VPN is normal. He's used one on the same computer for eight years with no disputes. I'd compare him with his own baseline, not with everyone else.",
    section: "§1.5.4、§3.6"
  },
  {
    id: 99, level: "陷阱题",
    scenario: "母亲节前一天，一个用了 5 年的账户买了 $150 的鲜花，寄到另一个州的地址，收件人是另一个人。用的是常用设备和常用卡。",
    types: ["很可能是好人（送礼）", "CNP fraud（盗卡网购）", "Triangulation（三角欺诈）", "Friendly fraud（本人欺诈）"],
    signals: ["收货地址和账单地址不一样", "但时间（母亲节前）、商品（鲜花）都很合理", "设备、卡、账户都很可靠"],
    actions: [
      { t: "放行。节日送礼时地址不一致非常正常", ok: true, why: "单看「地址不一致」会误伤所有送礼的人。要结合时间、商品和账户历史一起看。" },
      { t: "地址不一致，拒绝", ok: false, why: "会在节日误伤大量送礼的好客户。" },
      { t: "要求收件人提供证件", ok: false, why: "收件人根本不是买家，这个要求很荒谬。" },
      { t: "hold 订单 3 天", ok: false, why: "母亲节就过了。" }
    ],
    english: "Shipping to a different address right before Mother's Day, from a trusted account, is normal gifting. The context explains the mismatch. So I'd approve it.",
    section: "§3.1"
  },
  {
    id: 100, level: "陷阱题",
    scenario: "一位 68 岁的老客户，平时只在网上买书。今天在一家合作了 10 年的知名家装商城，花 $12,000 买了一套厨房橱柜，寄到她自己的家。她用的是常用设备和常用卡。",
    types: ["很可能是好人（家里装修）", "APP scam（被骗转账）", "CNP fraud（盗卡网购）", "ATO（盗号）"],
    signals: ["金额远高于平时（偏离个人基线）", "但收款方是知名商家，不是陌生个人", "寄到自己家，设备和卡都很可靠"],
    actions: [
      { t: "放行，最多做一次 3DS 无感验证。跟诈骗不同：钱付给的是知名商家，东西寄到自己家", ok: true, why: "老人 + 大额不等于诈骗。诈骗的关键是付给陌生人、收不到东西；这里正好相反。" },
      { t: "老人大额消费，当成诈骗拦截", ok: false, why: "这样会误伤很多正常消费的老年客户，而且有年龄歧视的问题。" },
      { t: "打电话让她的家人确认", ok: false, why: "她是成年人，有权自己消费，这样做不尊重也不合理。" },
      { t: "拒绝，因为超出平时金额太多", ok: false, why: "装修、买家电都是一次性大额，很正常。" }
    ],
    english: "The amount is far above her usual, but she's paying a well-known retailer and shipping to her own home. A scam usually pays a stranger and gets nothing back. So I'd approve, maybe with a frictionless 3DS check.",
    section: "§1.6 G1、§3.1"
  }
]);
