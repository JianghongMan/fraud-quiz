// 计算题和综合题（21–50）
// q1 / q2：自定义第 1 步、第 2 步的问题；signalsLabel：第 1 步答完后显示的标题
// types[0] 是第 1 步的正确答案
QUESTIONS.push(...[
  {
    id: 21, level: "计算题",
    scenario: "Fraud 占交易的 0.2%。模型的 recall 是 80%，false positive rate 是 2%。",
    q1: "被模型标记的交易里，大概有多少真的是 fraud？",
    types: ["约 7%", "约 80%", "约 50%", "约 98%"],
    signalsLabel: "计算过程：",
    signals: ["假设 100,000 笔交易：fraud 200 笔，好人 99,800 笔", "TP = 200 × 80% = 160", "FP = 99,800 × 2% = 1,996", "Precision = 160 ÷ (160 + 1,996) ≈ 7.4%"],
    q2: "知道这个结果后，被标记的交易应该怎么处理？",
    actions: [
      { t: "主要用 step-up 或人工审核，只对分数最高的一小段直接 decline", ok: true, why: "被标记的交易里 90% 以上是好人。直接全部拒绝，误伤太多。" },
      { t: "全部 decline，因为 recall 有 80%", ok: false, why: "Recall 高不代表准。拒绝的人里 93% 是好人。" },
      { t: "模型没用，下线", ok: false, why: "Precision 7% 已经是 base rate 0.2% 的 37 倍，模型在排序上很有用。" },
      { t: "把 recall 提高到 95%", ok: false, why: "提高 recall 通常会让 FP 更多，precision 更低，解决不了这个问题。" }
    ],
    english: "Because fraud is so rare, even a good model gives low precision. Here only about 7% of flagged transactions are fraud. So I'd use step-up for most of them, and decline only the top scores.",
    section: "§3.3"
  },
  {
    id: 22, level: "计算题",
    scenario: "一条规则每周标记 500 笔交易，其中 100 笔是 fraud，平均每笔 $300。每误伤一个好人，成本是 $50。如果改成 step-up：能挡住 80% 的 fraud，每个好人的成本只有 $5。",
    q1: "如果直接 decline，每周的净收益是多少？",
    types: ["+$10,000", "+$30,000", "−$10,000", "+$50,000"],
    signalsLabel: "计算过程：",
    signals: ["挡住的 fraud：100 × $300 = $30,000", "误伤成本：400 × $50 = $20,000", "Decline 净收益：$30,000 − $20,000 = +$10,000", "Step-up：80 × $300 − 400 × $5 = $24,000 − $2,000 = +$22,000"],
    q2: "那应该怎么上线这条规则？",
    actions: [
      { t: "用 step-up，不用 decline", ok: true, why: "Step-up 每周净收益 $22,000，比 decline 的 $10,000 高一倍多。漏掉一点 fraud，但少伤很多好人。" },
      { t: "用 decline，因为能挡住 100% 的 fraud", ok: false, why: "多挡的 20 笔 fraud（$6,000）换来多 $18,000 的误伤成本，不划算。" },
      { t: "不上线，因为有 400 个好人被影响", ok: false, why: "两种做法净收益都是正的，不上线等于放弃收益。" },
      { t: "先用 decline，等好人投诉了再说", ok: false, why: "很多被误伤的好人不会投诉，直接就不回来了。" }
    ],
    english: "A decline nets about $10,000 a week, but a step-up nets about $22,000. It misses a little fraud, but it costs good customers much less. So I'd launch it as a step-up.",
    section: "§3.4"
  },
  {
    id: 23, level: "计算题",
    scenario: "一条新规则每月能抓到 200 笔 fraud，平均 $150，但也会误伤 1,200 个好人。Finance 估计每次误伤的成本是 $40。",
    q1: "每次误伤的成本超过多少，这条规则（用 decline）就开始亏钱？",
    types: ["$25", "$40", "$150", "$12.50"],
    signalsLabel: "计算过程：",
    signals: ["挡住的 fraud：200 × $150 = $30,000", "Break-even：$30,000 ÷ 1,200 = $25", "实际成本 $40 > $25", "净收益：$30,000 − 1,200 × $40 = −$18,000"],
    q2: "你会怎么做？",
    actions: [
      { t: "不用 decline 上线。改成 step-up，或者加条件让规则更精准，再 backtest 一次", ok: true, why: "用 decline 每月亏 $18,000。降低误伤成本（step-up）或减少误伤数量（加条件），都可能让它变成正的。" },
      { t: "上线，因为抓到了 $30,000 的 fraud", ok: false, why: "只看抓到的钱，没算好人的成本。算上以后是亏钱的。" },
      { t: "让 Finance 把误伤成本改成 $20", ok: false, why: "为了让结果好看去改假设，是不诚实的分析。" },
      { t: "直接放弃这个规则方向", ok: false, why: "抓 fraud 的能力是有的，问题是动作太重。换个动作就可能值得。" }
    ],
    english: "The break-even is $25 per false decline, and Finance says it's $40. So as a decline, the rule loses about $18,000 a month. I'd try a step-up, or tighten the rule and backtest again.",
    section: "§3.4"
  },
  {
    id: 24, level: "计算题",
    scenario: "审核团队今天只能审 100 单。有两组待审：A 组 100 单，fraud 概率 50%，平均金额 $100；B 组 100 单，fraud 概率 20%，平均金额 $1,000。",
    q1: "审哪一组，预计能挡住更多的 fraud 金额？",
    types: ["B 组：约 $20,000", "A 组：约 $5,000，因为 precision 更高", "两组一样", "A 组：约 $50,000"],
    signalsLabel: "计算过程：",
    signals: ["A 组：100 × 50% × $100 = $5,000", "B 组：100 × 20% × $1,000 = $20,000", "排序要看 expected loss = 概率 × 金额，不是只看概率"],
    q2: "那审核队列应该怎么排？",
    actions: [
      { t: "按 expected loss（fraud 概率 × 金额）排序，先审 B 组；A 组小额的改用 step-up", ok: true, why: "审核容量有限，要用在挡住最多钱的地方。小额的用便宜的 step-up 就够了。" },
      { t: "按 fraud 概率排序，先审 A 组", ok: false, why: "A 组更准，但金额小，挡住的钱只有 B 组的四分之一。" },
      { t: "两组各审 50 单", ok: false, why: "平均分配听起来公平，但挡住的钱比全审 B 组少。" },
      { t: "按时间先后排，先来先审", ok: false, why: "完全没用到风险信息。" }
    ],
    english: "With limited review capacity, I'd rank cases by expected loss, which is probability times amount. Group B saves about $20,000, versus $5,000 for group A. So I'd review B and step up A.",
    section: "§3.4、§1.5.5"
  },
  {
    id: 25, level: "计算题",
    scenario: "一个模型在 10,000 笔交易上的结果：TP = 80，FP = 320，FN = 20，TN = 9,580。",
    q1: "Precision 和 recall 分别是多少？",
    types: ["Precision 20%，recall 80%", "Precision 80%，recall 20%", "Precision 20%，recall 25%", "Precision 96.6%，recall 80%"],
    signalsLabel: "计算过程：",
    signals: ["Precision = TP ÷ (TP + FP) = 80 ÷ 400 = 20%（看第一列）", "Recall = TP ÷ (TP + FN) = 80 ÷ 100 = 80%（看第一行）", "96.6% 是 accuracy = (80 + 9,580) ÷ 10,000，在 fraud 里没意义", "FP : TP = 320 : 80 = 4 : 1"],
    q2: "每抓 1 个坏人误伤 4 个好人，这个模型适合配什么动作？",
    actions: [
      { t: "适合 step-up：大部分坏人被挡住，好人只多花几秒", ok: true, why: "Recall 高、precision 一般，正好适合代价小的动作。" },
      { t: "适合直接 decline", ok: false, why: "4 : 1 的误伤比例，直接拒绝会伤害太多好人。" },
      { t: "什么动作都不适合", ok: false, why: "能抓到 80% 的 fraud，只是要配对动作。" },
      { t: "只看 accuracy 96.6%，说明模型很好", ok: false, why: "全部放行的 accuracy 也有 99%。Accuracy 在 fraud 里没有意义。" }
    ],
    english: "Precision is 20% and recall is 80%. So for every fraud we catch, we touch four good users. That fits a light action like step-up, not a hard decline.",
    section: "§3.1"
  },
  {
    id: 26, level: "综合题",
    scenario: "一条规则按笔数能抓到 90% 的 fraud 交易，但按金额只抓到 30% 的 fraud 金额。",
    q1: "这说明了什么？",
    types: ["它抓到的大多是小额 fraud，大额的反而漏掉了", "规则非常好，因为抓到了 90%", "数据算错了，两个数应该一样", "大额 fraud 都是 friendly fraud"],
    signalsLabel: "思路：",
    signals: ["按笔数和按金额差这么多，说明抓到的和漏掉的金额分布很不一样", "损失是按钱算的，所以金额口径更重要"],
    q2: "下一步做什么？",
    actions: [
      { t: "专门看漏掉的大额 fraud 有什么特征，补一条针对高金额的规则或特征；以后同时报告两个口径", ok: true, why: "钱主要漏在大额上，优化要对准那里。" },
      { t: "继续用笔数做主要指标", ok: false, why: "公司亏的是钱，笔数指标会让你优化错方向。" },
      { t: "把所有大额交易都拒绝", ok: false, why: "大额交易大部分是好人，而且是收入最多的部分。" },
      { t: "不用管，90% 已经很高了", ok: false, why: "70% 的 fraud 金额还在漏。" }
    ],
    english: "The rule catches most fraud by count but only 30% by dollars. So it's catching small cases and missing big ones. I'd study the missed high-value cases, and always report both views.",
    section: "§3.2"
  },
  {
    id: 27, level: "计算题",
    scenario: "上周交易的 fraud rate 只有 0.03%，平时（成熟数据）是 0.10%。Maturity curve 显示：交易后 7 天，通常只有 30% 的 chargeback 到了。",
    q1: "上周的 fraud rate 最终大概会是多少？",
    types: ["约 0.10%", "0.03%", "约 0.01%", "约 0.30%"],
    signalsLabel: "计算过程：",
    signals: ["现在只看到了 30% 的 chargeback", "最终估计 = 0.03% ÷ 30% = 0.10%", "跟平时一样，并没有下降"],
    q2: "老板说：上周新规则让 fraud 降了 70%！你怎么回应？",
    actions: [
      { t: "解释 label 还没成熟；用 maturity curve 调整后，上周其实跟平时一样。要等成熟以后再下结论", ok: true, why: "最近的数据看起来干净，只是因为 chargeback 还没来。" },
      { t: "同意，开始庆祝", ok: false, why: "这是 label delay 造成的假象，几周后数字就会回来。" },
      { t: "说数据有 bug", ok: false, why: "数据没错，只是还不完整。" },
      { t: "把评估窗口改成交易后 3 天", ok: false, why: "窗口越短，label 越不完整，问题更严重。" }
    ],
    english: "Only about 30% of chargebacks arrive within a week. So 0.03% will likely end near 0.10%, our normal level. I'd wait for labels to mature before claiming any drop.",
    section: "§4.1、§5.8"
  },
  {
    id: 28, level: "计算题",
    scenario: "一个商户上个月有 12,000 笔交易，收到了 150 笔 chargeback。",
    q1: "这个商户的 chargeback ratio 是多少？",
    types: ["1.25%", "0.125%", "12.5%", "8%"],
    signalsLabel: "计算过程：",
    signals: ["150 ÷ 12,000 = 1.25%", "健康的商户一般在 0.5% 以下", "接近或超过 1% 就有被 card network 罚款的风险"],
    q2: "你会怎么做？",
    actions: [
      { t: "先按 reason code 拆开，看是 fraud 类还是没收到货类；fraud 类可以加 3DS 拿到 liability shift，同时考虑加 reserve", ok: true, why: "先找到原因再对症处理。Fraud 类和服务类的解决方法完全不同。" },
      { t: "马上终止这个商户", ok: false, why: "可能是商户被盗卡攻击，它也是受害者。先帮它降下来。" },
      { t: "不用管，1.25% 很小", ok: false, why: "对 chargeback ratio 来说，1.25% 已经很高了。" },
      { t: "把它所有交易都拒绝", ok: false, why: "等于把商户赶走，还伤了它的好客户。" }
    ],
    english: "The ratio is 1.25%, which is above the usual warning level. I'd split chargebacks by reason code first. If they're mostly fraud, 3DS can shift the liability, and I'd add a reserve meanwhile.",
    section: "§1.3、§3.6"
  },
  {
    id: 29, level: "计算题",
    scenario: "你想用 A/B test 检验新规则：fraud rate 能不能从 0.10% 降到 0.08%。经验公式：每组样本量 n ≈ 16 × p(1 − p) ÷ δ²。全站每周有 50,000 笔交易。",
    q1: "每组大概需要多少笔交易？",
    types: ["约 40 万", "约 4 万", "约 400 万", "约 4,000"],
    signalsLabel: "计算过程：",
    signals: ["p = 0.001，δ = 0.0002", "n ≈ 16 × 0.001 × 0.999 ÷ 0.00000004 ≈ 400,000", "每周 50,000 笔，每组只有 25,000 笔", "需要约 16 周，还要再等 label 成熟"],
    q2: "流量不够，怎么办？",
    actions: [
      { t: "如实说明要跑约 16 周再加成熟期；同时看领先指标（比如 step-up 失败率），或者改用按金额的指标、只测更高风险的人群", ok: true, why: "稀有事件需要大样本。可以换指标或缩小到 fraud 更集中的人群来提高检验力。" },
      { t: "跑一周，看结果", ok: false, why: "样本只够需要的约 6%，结果基本是噪音。" },
      { t: "按交易随机，样本就多了", ok: false, why: "同一个人会同时在两组，结果被污染。" },
      { t: "把显著性标准放宽到 p < 0.5", ok: false, why: "等于掷硬币，结论没有意义。" }
    ],
    english: "Fraud is rare, so detecting 0.10% versus 0.08% needs about 400,000 per arm. With our traffic, that's about 16 weeks plus label maturity. So I'd also track leading signals, or test on a higher-risk segment.",
    section: "§7"
  },
  {
    id: 30, level: "计算题",
    scenario: "一条 decline 规则每月标记 10,000 笔交易。你设了 2% 的 holdout（照样放行）。Holdout 的 200 笔里，后来有 50 笔是 fraud，平均 $200。",
    q1: "这条规则的真实 precision 大概是多少？",
    types: ["25%", "50%", "2%", "0.5%"],
    signalsLabel: "计算过程：",
    signals: ["Precision = 50 ÷ 200 = 25%", "Holdout 的成本：50 × $200 = $10,000 / 月", "也就是说，这条规则每月拒绝的 10,000 笔里，大约 7,500 笔是好人"],
    q2: "每月花 $10,000 做 holdout，值得吗？",
    actions: [
      { t: "值得。没有它，就不知道每月误伤了约 7,500 个好人。可以把比例降到 1%，或只在风险较低的一段做", ok: true, why: "Holdout 是用一点损失换真实的 label。这个信息直接决定规则要不要改。" },
      { t: "不值得，$10,000 太贵了，停掉", ok: false, why: "停掉以后，被拒的交易永远没有 label，你永远不知道规则准不准。" },
      { t: "把 holdout 提高到 50%", ok: false, why: "成本太高，而且 2% 已经足够估计 precision。" },
      { t: "直接用被放行的交易来估计 precision", ok: false, why: "那些交易没有被规则标记，跟被标记的不是一群人（selection bias）。" }
    ],
    english: "The holdout shows the rule's precision is about 25%. So it likely declines around 7,500 good users a month. That's worth knowing for $10,000. I might shrink the holdout to 1%.",
    section: "§4.2"
  },
  {
    id: 31, level: "计算题",
    scenario: "中风险这一段每月有 10,000 笔交易，平均 $100，fraud rate 2%。打开 3DS challenge 后：fraud 基本被挡住或转给发卡行；但 5% 的好人会放弃付款，每单利润 $20。",
    q1: "打开 3DS 的成本（好人放弃付款）大概是多少？",
    types: ["约 $9,800", "约 $20,000", "约 $490", "约 $98,000"],
    signalsLabel: "计算过程：",
    signals: ["不开 3DS 的 fraud 损失：200 × $100 = $20,000", "开 3DS 的成本：9,800 个好人 × 5% = 490 单 × $20 = $9,800", "开 3DS 净省：$20,000 − $9,800 ≈ $10,200"],
    q2: "要不要对这一段打开 3DS？",
    actions: [
      { t: "打开。每月净省约 $10,200；之后监控放弃率，按发卡行拆开看", ok: true, why: "挡住的 fraud 大于流失的利润。放弃率要持续盯，变高了要重算。" },
      { t: "不打开，因为会流失 490 个客户", ok: false, why: "只看了成本，没看挡住的 $20,000。" },
      { t: "对所有交易都打开 3DS", ok: false, why: "低风险段 fraud 很少，打开只会增加流失。" },
      { t: "直接 decline 这一段", ok: false, why: "这一段 98% 是好人，全部拒绝损失巨大。" }
    ],
    english: "Without 3DS, this band loses about $20,000 a month. With 3DS, we lose about $9,800 in abandoned orders. So I'd turn it on for this band and watch abandonment by issuer.",
    section: "§1.5.1"
  },
  {
    id: 32, level: "综合题",
    scenario: "市场部在一个新国家做了推广活动。之后模型分数的 PSI 变成了 0.32。",
    q1: "PSI = 0.32 说明什么？",
    types: ["分数的分布跟训练时相比变化很大", "模型的准确率下降了 32%", "Fraud rate 上升了 32%", "模型很稳定"],
    signalsLabel: "思路：",
    signals: ["PSI > 0.25 表示分布明显变了", "PSI 只说明分布变了，不说明为什么、也不说明模型变差了", "这里有一个明显的原因：来了很多新国家的用户"],
    q2: "下一步做什么？",
    actions: [
      { t: "先确认是不是新用户造成的；按国家拆开看分数和 decline rate；等新用户的 label 成熟后评估模型在这群人上准不准，再决定要不要单独定阈值或重新训练", ok: true, why: "分布变了不一定是坏事。先找原因，再看表现。" },
      { t: "马上重新训练模型", ok: false, why: "新用户还没有成熟的 label，现在重新训练学不到东西。" },
      { t: "让市场部停掉推广", ok: false, why: "推广带来新用户是业务目标，风控要配合，而不是阻止。" },
      { t: "忽略，PSI 只是一个参考数字", ok: false, why: "0.32 已经是明显漂移，要搞清楚原因。" }
    ],
    english: "A PSI of 0.32 means the score distribution shifted a lot. Here the likely cause is new users from the campaign. I'd split by country, then check model performance on them once labels mature.",
    section: "§6.2、§4.3"
  },
  {
    id: 33, level: "综合题",
    scenario: "模型分数的 PSI 一直很稳定（0.04）。但 label 成熟后，模型的 precision 从 40% 掉到了 22%。",
    q1: "这最可能是什么情况？",
    types: ["Concept drift：坏人的模式变了，但输入的分布没变", "Data drift：输入的分布变了", "Label delay：label 还没来齐", "正常波动，不用管"],
    signalsLabel: "思路：",
    signals: ["PSI 稳定 → 输入和分数的分布没变", "Precision 大降 → 同样的分数，现在对应的不再是同样多的 fraud", "这正是 PSI 发现不了的那种漂移"],
    q2: "怎么处理？",
    actions: [
      { t: "分析最近的误报和漏报，找新出现的模式；先用规则补洞，再用最新的 label 重新训练或加新特征", ok: true, why: "坏人学会了伪装，模型要学新的模式。规则先止血，模型再更新。" },
      { t: "PSI 正常，所以模型没问题", ok: false, why: "PSI 只看分布，看不到 fraud 和特征之间的关系变了。" },
      { t: "把阈值调高，让 precision 回到 40%", ok: false, why: "只是少拦一些人，没有解决坏人换招的问题，漏掉的会更多。" },
      { t: "等下个季度的定期重训", ok: false, why: "Precision 掉了将近一半，等一个季度损失太大。" }
    ],
    english: "The PSI is stable, but precision fell from 40% to 22%. That's concept drift: fraudsters changed behavior without changing the input distribution. I'd study recent misses, patch with rules, then retrain on recent labels.",
    section: "§4.3"
  },
  {
    id: 34, level: "计算题",
    scenario: "整体 fraud rate 从 0.10% 涨到了约 0.15%。但新用户的 fraud rate 一直是 0.40%，老用户一直是 0.05%，都没变。新用户占交易的比例从 15% 涨到了 28%。",
    q1: "Fraud rate 上涨的原因是什么？",
    types: ["人群结构变了（mix shift）：高风险的新用户变多了", "新用户变得更危险了", "模型失效了", "老用户被盗号了"],
    signalsLabel: "计算过程：",
    signals: ["之前：15% × 0.40% + 85% × 0.05% ≈ 0.10%", "现在：28% × 0.40% + 72% × 0.05% ≈ 0.15%", "每一组都没变，只是高风险组的占比变大了"],
    q2: "你会怎么跟团队汇报？",
    actions: [
      { t: "说明是人群结构的变化，不是风控变差；跟增长团队一起看新用户的来源，必要时给新用户单独的规则和阈值", ok: true, why: "找对原因才能找对负责的人。这里问题在获客结构，不在模型。" },
      { t: "报告：风控失效，要紧急重训模型", ok: false, why: "每一组的 fraud rate 都没变，模型没有失效。" },
      { t: "收紧所有用户的规则", ok: false, why: "老用户的 fraud rate 很低，收紧只会误伤他们。" },
      { t: "只报告整体数字", ok: false, why: "整体数字掩盖了真正的原因。" }
    ],
    english: "Each segment's fraud rate is flat. The overall rate rose because new users grew from 15% to 28% of volume. So it's a mix shift, and I'd look at new-user acquisition with the growth team.",
    section: "§8.1"
  },
  {
    id: 35, level: "计算题",
    scenario: "过去 8 周，每日 fraud rate 的平均值是 0.10%，标准差是 0.01%。今天是 0.13%。",
    q1: "今天偏离了平均值几个标准差？",
    types: ["3 个", "0.3 个", "13 个", "30 个"],
    signalsLabel: "计算过程：",
    signals: ["z = (0.13% − 0.10%) ÷ 0.01% = 3", "超过 2–3 个标准差，一般就要报警"],
    q2: "报警以后，第一步做什么？",
    actions: [
      { t: "先确认数据没问题（延迟、重复、分母变化），再按商户、国家、发卡行、产品拆开，找集中在哪里", ok: true, why: "很多报警其实是数据问题。确认是真的以后，问题通常集中在一个 segment。" },
      { t: "马上收紧全站规则", ok: false, why: "还不知道问题在哪里，全站收紧会误伤大量好人。" },
      { t: "等明天看看会不会自己降下来", ok: false, why: "3 个标准差已经很少见，可能是一次攻击的开始。" },
      { t: "重新训练模型", ok: false, why: "还没找到原因，而且新数据的 label 还没成熟。" }
    ],
    english: "Today is three standard deviations above the eight-week average, so it's worth an alert. First I'd rule out a data issue. Then I'd split by merchant, country and issuer to find where it's concentrated.",
    section: "§3.6"
  },
  {
    id: 36, level: "综合题",
    scenario: "商户 A：上月 20 笔交易，2 笔 chargeback（10%）。商户 B：上月 50,000 笔交易，600 笔 chargeback（1.2%）。你今天只有时间处理一个。",
    q1: "先处理哪一个？",
    types: ["商户 B", "商户 A，因为比例高得多", "两个一样紧急", "都不用处理"],
    signalsLabel: "思路：",
    signals: ["A 的样本只有 20 笔，多 1 笔 chargeback 比例就变 5 个百分点，很不稳定", "B 的 1.2% 是很可靠的数字，已经超过警戒线", "B 的金额和被 card network 罚款的风险都大得多"],
    q2: "对商户 A 这种小商户，以后怎么设报警？",
    actions: [
      { t: "设一个最低交易量，或者用更长的时间窗口，量够了才看比例", ok: true, why: "小样本的比例波动很大，直接报警会产生大量假警报。" },
      { t: "比例超过 5% 就马上冻结", ok: false, why: "对小商户来说，1–2 笔就可能超过 5%，会误伤很多正常商户。" },
      { t: "小商户都不用监控", ok: false, why: "收钱跑路的商户一开始往往也是小商户。" },
      { t: "用和大商户一样的规则", ok: false, why: "同样的比例，在小样本和大样本上的可信度完全不同。" }
    ],
    english: "I'd start with merchant B. Its 1.2% is based on 50,000 transactions, so it's reliable, and the dollars are much bigger. For tiny merchants, I'd require a minimum volume before alerting.",
    section: "§3.6、§5.6"
  },
  {
    id: 37, level: "计算题",
    scenario: "一笔 $80 的 friendly fraud chargeback。如果提交 representment，赢的概率是 30%；处理成本是每单 $15。",
    q1: "去反驳这一单的期望收益是多少？",
    types: ["+$9", "+$24", "−$15", "+$65"],
    signalsLabel: "计算过程：",
    signals: ["期望追回：30% × $80 = $24", "减去成本：$24 − $15 = +$9", "Break-even 金额：$15 ÷ 30% = $50"],
    q2: "应该定什么政策？",
    actions: [
      { t: "金额超过约 $50 才去反驳；更好的是预测每单赢的概率，按 概率 × 金额 − 成本 来决定", ok: true, why: "小额的反驳不值得。用模型预测胜率，能把人力用在最值得的单子上。" },
      { t: "所有 chargeback 都去反驳", ok: false, why: "$30 的单子期望收益是 30% × $30 − $15 = −$6，反驳是亏的。" },
      { t: "都不反驳，太麻烦", ok: false, why: "大额的单子期望收益是正的，放弃就是白白亏钱。" },
      { t: "只反驳赢的概率超过 90% 的", ok: false, why: "太严了，会错过很多期望收益为正的大额单子。" }
    ],
    english: "Fighting this one is worth about $9 in expectation: 30% of $80, minus $15. The break-even is about $50. So I'd fight chargebacks above that, or better, predict the win rate for each case.",
    section: "§1.5.6"
  },
  {
    id: 38, level: "计算题",
    scenario: "推荐奖励每人 $10。每 100 个推荐里，30 个是作弊的小号，70 个是真用户。一个真用户的长期价值（LTV）是 $50。",
    q1: "每 100 个推荐，这个活动的净价值是多少？",
    types: ["+$2,500", "−$1,000", "+$3,500", "−$300"],
    signalsLabel: "计算过程：",
    signals: ["奖励成本：100 × $10 = $1,000", "真用户价值：70 × $50 = $3,500", "净价值：$3,500 − $1,000 = +$2,500", "作弊浪费的部分：30 × $10 = $300"],
    q2: "你会建议怎么做？",
    actions: [
      { t: "保留活动，但按设备和手机号限制奖励，并且等被推荐的人完成第一笔真实交易再发奖励", ok: true, why: "活动整体是赚钱的，要做的是把作弊的 $300 堵上，而不是砍掉整个活动。" },
      { t: "取消活动，因为 30% 在作弊", ok: false, why: "取消会失去每 100 个推荐 $2,500 的净价值。" },
      { t: "把奖励提高到 $20，吸引更多真用户", ok: false, why: "作弊的人也会拿到更多，先堵漏洞再说。" },
      { t: "不用管，反正是赚钱的", ok: false, why: "能堵上的漏洞就应该堵，而且作弊的比例可能越来越高。" }
    ],
    english: "Per 100 referrals, the program costs $1,000 but brings $3,500 in value. So it's worth keeping. I'd cap rewards per device and phone, and pay only after a real first transaction.",
    section: "§1.6 F1"
  },
  {
    id: 39, level: "综合题",
    scenario: "新模型的 PR-AUC 是 0.42，旧模型是 0.38。但在实际使用的阈值（decline 0.5% 的交易）上，新模型按金额只抓到 31% 的 fraud，旧模型抓到 34%。",
    q1: "做上线决定时，哪个数字更重要？",
    types: ["实际阈值上的表现（按金额的 recall）", "PR-AUC，因为它看的是整体", "两个一样重要", "都不重要，看 accuracy"],
    signalsLabel: "思路：",
    signals: ["PR-AUC 是所有阈值的平均表现", "但业务只在一个阈值上运行", "在这个阈值上，新模型反而更差"],
    q2: "你的建议是什么？",
    actions: [
      { t: "先不替换。看看新模型在其他阈值上是不是更好，比如只用在 step-up 那一段，或者调整后在同样的 decline rate 下再比较", ok: true, why: "上线比的是业务实际用到的那个点，在同样的 decline rate 下比较才公平。" },
      { t: "PR-AUC 更高，直接上线", ok: false, why: "整体更好，不代表在你用的那个阈值上更好。" },
      { t: "放弃新模型", ok: false, why: "它在别的阈值上可能更好，可以考虑用在别的地方。" },
      { t: "改用 accuracy 比较", ok: false, why: "Accuracy 在极度不平衡的数据上没有意义。" }
    ],
    english: "PR-AUC averages over all thresholds, but we operate at one. At our 0.5% decline rate, the new model catches fewer fraud dollars. So I wouldn't swap it yet, but I'd check where it does win.",
    section: "§6.1、§8.3"
  },
  {
    id: 40, level: "综合题",
    scenario: "一个新同事说：我的 fraud 模型 accuracy 是 99.9%，非常好！已知 fraud 只占交易的 0.1%。",
    q1: "这个模型的 recall 最可能是多少？",
    types: ["可能接近 0：它可能把所有交易都判成好人", "99.9%", "大约 50%", "没法判断，但肯定很好"],
    signalsLabel: "思路：",
    signals: ["把所有交易都判成好人，accuracy 就是 99.9%", "所以 99.9% 的 accuracy 完全说明不了模型有没有抓到 fraud"],
    q2: "你会建议他怎么评估？",
    actions: [
      { t: "看 recall、precision、PR-AUC，以及在实际阈值上按金额抓到多少；训练时用 class weight 处理不平衡", ok: true, why: "这些指标只关注少数的 fraud，才能看出模型真正的能力。" },
      { t: "看 ROC-AUC 就够了", ok: false, why: "极度不平衡时，ROC-AUC 也会看起来很高，PR-AUC 更敏感。" },
      { t: "提高到 99.99% accuracy", ok: false, why: "方向错了，accuracy 本身就不是对的指标。" },
      { t: "用更大的模型", ok: false, why: "问题在评估方法，不在模型大小。" }
    ],
    english: "With 0.1% fraud, predicting everyone as good already gives 99.9% accuracy. So accuracy tells us nothing. I'd look at precision, recall and PR-AUC, and dollars caught at our threshold.",
    section: "§3.1、§6.1"
  },
  {
    id: 41, level: "综合题",
    scenario: "检查模型时发现：分数在 0.8–0.9 之间的交易，实际只有 20% 是 fraud。你准备用分数直接算每笔交易的期望损失（分数 × 金额）。",
    q1: "这说明模型有什么问题？",
    types: ["没有校准（calibration）：分数不能直接当概率用", "模型排序能力很差", "有 leakage", "Label 还没成熟"],
    signalsLabel: "思路：",
    signals: ["如果分数是准的概率，0.8–0.9 这一段应该有 80–90% 是 fraud", "实际只有 20%，说明分数偏高（过度自信）", "排序可能还是对的，但数值不能直接当概率"],
    q2: "怎么办？",
    actions: [
      { t: "先做校准（比如 isotonic regression 或 Platt scaling），用 calibration curve 和 Brier score 检查，再用来算期望损失", ok: true, why: "EV 计算需要真实的概率。校准不改变排序，只修正数值。" },
      { t: "直接用原始分数算期望损失", ok: false, why: "会把期望损失高估好几倍，导致拒绝过多。" },
      { t: "丢掉这个模型", ok: false, why: "排序能力可能还很好，校准一下就能用。" },
      { t: "把阈值调到 0.95", ok: false, why: "没有解决分数和真实概率对不上的问题。" }
    ],
    english: "Scores of 0.8 to 0.9 are only 20% fraud, so the model isn't calibrated. The ranking may still be fine. But before I use scores in an expected-loss formula, I'd calibrate them and check a calibration curve.",
    section: "§6.1"
  },
  {
    id: 42, level: "综合题",
    scenario: "一个新模型的 AUC 是 0.99，好得不正常。看特征重要性，排第一的是「账户是否被冻结」。",
    q1: "最可能的问题是什么？",
    types: ["Leakage：账户通常是发现 fraud 之后才被冻结的", "模型非常好，可以上线", "样本太少", "Concept drift"],
    signalsLabel: "思路：",
    signals: ["「被冻结」通常发生在 fraud 被发现之后", "交易发生的那一刻，这个信息还不存在", "用了未来的信息，所以线下表现好得不真实"],
    q2: "怎么修？",
    actions: [
      { t: "去掉交易时刻还不知道的特征，所有特征都按交易时刻的状态（point-in-time）重新生成，再用按时间切分的数据重新评估", ok: true, why: "特征只能用交易那一刻已知的信息，否则上线后表现会大幅下降。" },
      { t: "保留，因为它预测能力最强", ok: false, why: "上线后这个特征在交易时刻永远是「没冻结」，模型会完全失效。" },
      { t: "只把它的权重调低", ok: false, why: "未来的信息不能用，调低权重也还是 leakage。" },
      { t: "换一个更复杂的模型", ok: false, why: "问题在数据，不在模型。" }
    ],
    english: "An AUC of 0.99 with account-frozen as the top feature is leakage. Accounts get frozen after fraud is found. So I'd rebuild every feature as of transaction time and re-evaluate on an out-of-time split.",
    section: "§4.4"
  },
  {
    id: 43, level: "综合题",
    scenario: "同一个模型：随机切分测试集，AUC 是 0.95；按时间切分（用前 9 个月训练、第 10 个月测试），AUC 是 0.82。",
    q1: "为什么差这么多？",
    types: ["随机切分让未来的信息和同一批用户混进了训练集，而且坏人随时间在变", "按时间切分有 bug", "第 10 个月的数据有问题", "随机切分的样本更多"],
    signalsLabel: "思路：",
    signals: ["随机切分：训练集里有测试期之后的数据，同一个坏人也可能两边都有", "按时间切分：跟真实上线一样，只能用过去预测未来", "Fraud 模式会变，所以时间上越远，表现越差"],
    q2: "应该相信哪个数字？",
    actions: [
      { t: "相信 0.82。汇报时只用按时间切分的结果，并且看看哪些模式在新的月份里变了", ok: true, why: "上线后模型面对的就是未来的数据，0.82 才是真实的预期。" },
      { t: "相信 0.95，因为样本更随机", ok: false, why: "随机切分在有时间趋势的数据上会高估表现。" },
      { t: "取平均，0.885", ok: false, why: "平均两个口径没有意义。" },
      { t: "两个都不信，换模型", ok: false, why: "0.82 是可靠的估计，问题不在模型。" }
    ],
    english: "The random split leaks future patterns and the same users into training. The out-of-time split matches real deployment. So I'd report 0.82, and check what changed in the latest month.",
    section: "§6.1"
  },
  {
    id: 44, level: "综合题",
    scenario: "一条规则：分数 ≥ 700 就 step-up。规则已经全量上线，没有 holdout。你想知道它到底挡住了多少 fraud。",
    q1: "最适合的评估方法是什么？",
    types: ["Regression discontinuity：比较分数 695–699 和 700–704 的交易", "比较上线前后整体的 fraud rate", "比较分数 ≥ 700 和 < 700 的所有交易", "没法评估"],
    signalsLabel: "思路：",
    signals: ["分数刚好在 700 上下的交易，本身几乎一样", "唯一的差别是有没有被 step-up", "所以两边的差别，可以估计为规则的效果"],
    q2: "做这个分析时要注意什么？",
    actions: [
      { t: "检查 700 两边的交易特征是不是真的相近、有没有人能操纵分数；同时看 fraud 损失和转化率；结论只适用于阈值附近", ok: true, why: "RDD 的前提是阈值两边可比，而且它估计的是阈值附近的效果。" },
      { t: "比较所有高分和低分的交易", ok: false, why: "高分和低分的人本来就差很多，差别不能都算在规则头上。" },
      { t: "直接把结论推广到所有分数段", ok: false, why: "RDD 只能说明阈值附近的效果。" },
      { t: "只看 fraud 损失，不看转化率", ok: false, why: "Step-up 也有成本，要两边都看。" }
    ],
    english: "Transactions just above and below 700 are nearly identical, except for the step-up. So I'd compare 695 to 699 with 700 to 704. I'd check that both sides look similar, and remember it's a local effect.",
    section: "§7、§8.5"
  },
  {
    id: 45, level: "计算题",
    scenario: "一条新规则只在美国上线，加拿大没上。美国的 fraud rate 从 0.12% 降到 0.08%，加拿大同期从 0.11% 降到 0.10%。",
    q1: "用 DiD 估计，这条规则让美国的 fraud rate 降了多少？",
    types: ["约 0.03 个百分点", "0.04 个百分点", "0.01 个百分点", "0.02 个百分点"],
    signalsLabel: "计算过程：",
    signals: ["美国变化：0.08% − 0.12% = −0.04", "加拿大变化（共同趋势）：0.10% − 0.11% = −0.01", "DiD = −0.04 − (−0.01) = −0.03 个百分点"],
    q2: "这个结论要成立，最需要检查什么？",
    actions: [
      { t: "上线前，美国和加拿大的 fraud rate 是不是走势平行；同期美国有没有其他变化（比如别的规则、节假日）", ok: true, why: "DiD 的前提是：没有这条规则的话，两边会一起变。要用上线前的数据检查。" },
      { t: "美国和加拿大的 fraud rate 是不是一样高", ok: false, why: "DiD 不需要两边水平一样，只需要趋势一样。" },
      { t: "样本是不是随机分配的", ok: false, why: "DiD 本来就是用在没法随机的情况。" },
      { t: "不用检查，DiD 的结果就是因果效果", ok: false, why: "前提不成立的话，估计会有偏差。" }
    ],
    english: "The US dropped 0.04 points and Canada dropped 0.01. So the estimated effect is about 0.03 points. That holds only if both countries were trending together before launch, so I'd check the pre-period.",
    section: "§7、§8.5"
  },
  {
    id: 46, level: "综合题",
    scenario: "一个 A/B test 按交易随机分组：每笔交易有 50% 的概率用新规则。",
    q1: "这个设计有什么问题？",
    types: ["同一个人会同时在两组，坏人被拦了还能重试，结果被污染", "样本量不够", "没有问题", "应该按天随机"],
    signalsLabel: "思路：",
    signals: ["坏人在新规则组被拦了，重试一次就可能落到旧规则组", "好人的体验也一会儿是新规则，一会儿是旧规则", "两组不再独立"],
    q2: "应该怎么改？",
    actions: [
      { t: "按用户或账户随机（或者按卡），让同一个人永远在同一组", ok: true, why: "这样两组才互不干扰，测出来的才是规则的真实效果。" },
      { t: "按交易随机，但把样本量加倍", ok: false, why: "样本再多，污染问题也还在。" },
      { t: "按小时轮流开关新规则", ok: false, why: "坏人可以等到规则关掉的时候再来，时间也会混进别的因素。" },
      { t: "不做实验，直接全量上线", ok: false, why: "那就没法知道规则真实的效果了。" }
    ],
    english: "Randomizing by transaction lets the same user land in both arms. A blocked fraudster can just retry. So I'd randomize by user or account, so each person always sees one version.",
    section: "§7"
  },
  {
    id: 47, level: "计算题",
    scenario: "每月 TPV 是 $50M，fraud 损失是 10 bps（$50,000）。新规则能让 fraud 损失下降 15%，但会让 approval rate 下降 2 个百分点（被拒的基本是好人）。平台的收入是交易额的 2.5%。",
    q1: "这条规则每月的净影响大概是多少？",
    types: ["约 −$17,500", "约 +$7,500", "约 +$32,500", "约 −$1,000,000"],
    signalsLabel: "计算过程：",
    signals: ["省下的 fraud：$50,000 × 15% = $7,500", "多拒掉的好交易：$50M × 2% = $1M", "损失的收入：$1M × 2.5% = $25,000", "净影响：$7,500 − $25,000 = −$17,500"],
    q2: "你的建议是什么？",
    actions: [
      { t: "不上线。看看规则拦下的是哪些好人，缩小范围或改成 step-up，再重新评估", ok: true, why: "Approval rate 的 guardrail 被打破了，损失的收入是省下 fraud 的 3 倍多。" },
      { t: "上线，fraud 下降 15% 是很好的结果", ok: false, why: "只看了 primary metric，没看 guardrail。" },
      { t: "上线，因为 2 个百分点很小", ok: false, why: "乘上 $50M 的 TPV，就是每月 $1M 的好交易被拒。" },
      { t: "把 fraud 下降的目标提高到 50%", ok: false, why: "规则越严，被拒的好人越多，亏得更多。" }
    ],
    english: "The rule saves about $7,500 in fraud, but it declines about $1M of good volume. At a 2.5% take rate, that's $25,000 in lost revenue. So it's net negative, and I'd narrow it or switch to a step-up.",
    section: "§3.4、§7"
  },
  {
    id: 48, level: "计算题",
    scenario: "12 月的 fraud 损失比 11 月多了 30%。老板很紧张。但 12 月的 TPV 也比 11 月多了 35%。",
    q1: "按 TPV 算，fraud 损失率其实变了多少？",
    types: ["大约下降了 4%", "上升了 30%", "上升了 5%", "没变"],
    signalsLabel: "计算过程：",
    signals: ["损失率 = 损失 ÷ TPV", "变化：1.30 ÷ 1.35 ≈ 0.963", "也就是损失率大约下降了 3.7%"],
    q2: "你怎么回应老板？",
    actions: [
      { t: "说明交易量涨得比损失更快，损失率其实略有下降；再跟去年 12 月同比，排除季节因素", ok: true, why: "绝对金额会跟着交易量涨，要看比率，并且跟同一季节比较。" },
      { t: "马上收紧规则", ok: false, why: "损失率在下降，收紧只会在旺季误伤更多好人。" },
      { t: "说 30% 的上涨是正常的，不用解释", ok: false, why: "要用数据说明为什么正常。" },
      { t: "只报告绝对金额", ok: false, why: "绝对金额会让人误以为风控变差了。" }
    ],
    english: "Losses rose 30%, but volume rose 35%. So the loss rate actually fell about 4%. I'd also compare with last December to rule out seasonality.",
    section: "§3.6"
  },
  {
    id: 49, level: "计算题",
    scenario: "规则 A 单独每月能挡住 $40K 的 fraud，规则 B 单独能挡住 $30K。两条一起用，总共挡住 $50K。规则 B 每月的误伤成本是 $15K。",
    q1: "规则 B 带来的增量（incremental）是多少？",
    types: ["$10K", "$30K", "$20K", "$50K"],
    signalsLabel: "计算过程：",
    signals: ["只用 A：$40K", "A + B：$50K", "B 的增量 = $50K − $40K = $10K", "B 和 A 重叠的部分 = $30K − $10K = $20K"],
    q2: "要不要保留规则 B？",
    actions: [
      { t: "下线或修改规则 B：它的增量只有 $10K，但误伤成本是 $15K", ok: true, why: "评估规则要看增量，不是看它单独能抓多少。B 抓的大部分 A 已经抓了。" },
      { t: "保留，因为它单独能抓 $30K", ok: false, why: "那 $30K 里有 $20K 是 A 已经挡住的，重复计算了。" },
      { t: "下线规则 A，保留 B", ok: false, why: "A 的增量是 $50K − $30K = $20K，比 B 更有价值。" },
      { t: "再加一条规则 C", ok: false, why: "规则越加越多、互相重叠，正是要避免的问题。" }
    ],
    english: "Rule B catches $30K alone, but only $10K on top of rule A. Its false-positive cost is $15K. So its incremental value is negative, and I'd retire or rework it.",
    section: "§1.4"
  },
  {
    id: 50, level: "计算题",
    scenario: "审核团队每周审 2,000 单，hit rate 是 4%，fraud 平均 $250。每审一单的成本是 $8。",
    q1: "人工审核每周的净收益是多少？",
    types: ["+$4,000", "+$20,000", "−$16,000", "+$12,000"],
    signalsLabel: "计算过程：",
    signals: ["抓到的 fraud：2,000 × 4% = 80 单 × $250 = $20,000", "审核成本：2,000 × $8 = $16,000", "净收益：+$4,000", "而且有 1,920 个好人被耽误了"],
    q2: "怎么优化？",
    actions: [
      { t: "提高送审的门槛，只送风险更高、金额更大的单子；风险最低的那些直接放行或用 step-up", ok: true, why: "Hit rate 只有 4%，审核员大部分时间花在好人身上。送得更准，每单的价值就更高。" },
      { t: "招更多审核员", ok: false, why: "问题是送审不准，人多了只会审更多好人。" },
      { t: "取消人工审核", ok: false, why: "净收益是正的，而且高额、模糊的单子需要人判断。" },
      { t: "让审核员审快一点", ok: false, why: "可能降低审核质量，没有解决送审不准的问题。" }
    ],
    english: "Review catches about $20,000 a week but costs $16,000, with a 4% hit rate. So most reviewer time goes to good users. I'd raise the bar for sending cases, and step up the lowest-risk ones.",
    section: "§3.0、§1.5.5"
  }
]);
