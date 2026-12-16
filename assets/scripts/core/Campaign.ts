import type { Lang } from './I18n';

export type StarRating = 1 | 2 | 3;

export const CHAPTER_SIZE = 10;

export const CHAPTER_NAMES: readonly { readonly zh: string; readonly en: string }[] = [
    { zh: '初试果摊', en: 'Fresh Stand' },
    { zh: '星果奇缘', en: 'Starfruit Magic' },
    { zh: '奇形果盘', en: 'Shaped Trays' },
    { zh: '木块拦路', en: 'Wood Blockers' },
    { zh: '星果巧盘', en: 'Wild & Shaped' },
    { zh: '木桩迷阵', en: 'Block & Shape' },
    { zh: '果摊之巅', en: 'Grand Finale' },
];

// 70 levels organized as 7 chapters x 10 levels on a sawtooth difficulty curve.
// Board cell codes: S/O/P/B/G fruits, W wild starfruit, _ tray cutout, # wooden blocker.
// Each tuple: [board, exactMinSteps, tipZh, tipEn]. Verify edits with npm test.
const LEVELS: readonly (readonly [string, number, string, string])[] = [
    // ==================== Chapter 1 (Levels 1-10: Classic) ====================
    ['SSSOOOSSSOOOSSSOOOOOOSSSOOOSSSOOOSSS', 6, '点亮起的箭头，试试一串双消！', 'Tap the glowing arrow for a double pop!'], // 1 (0.27)
    ['PBSOPSPBSOPSPBOBPOSBOBPOSBOBPOSBSOPS', 6, '先挑能直接双消的行或列，一串清掉六颗！', 'Pick a line that double-pops right away to clear 6 fruits!'], // 2 (0.56)
    ['BPBPOBOPBPOBOPBPOBOSSPBSOSSPBSOSSPOS', 6, '先找能消两组的竖列，再让剩下的两列接上', 'Start with a column that pops twice, then chain the rest'], // 3 (0.86)
    ['PPPPPPOOOOOOSSSSSSBBBPPPBBBBBBSSOSOO', 7, '横穿几行，再用竖列把零散的水果串起来', 'Sweep a few rows, then skewer leftovers vertically'], // 4 (1.45)
    ['PPSPOSPSOPSSOSOPSOPSOPSOOPSPOOOPSPOS', 7, '试着在 7 签内清盘，拿下三星评价！', 'Try clearing the tray in 7 skewers for 3 stars!'], // 5 (1.62)
    ['OSOSSOSSSPPPPPPPPPOOOOOOSSSSSSPPOOOP', 7, '注意水果的排列顺序，换一头穿串往往更顺手', 'Watch the fruit order—skewering from the other side can be smoother'], // 6 (1.80)
    ['BSOPSOBPOPPOBPOSPOBSOSPBBPOSSBBSOPSB', 7, '先清空好消的行或列，再把零散水果一次串走', 'Clear easy lines first, then sweep up the remaining fruits'], // 7 (1.99)
    ['PSOOSPPSSSSPPOSSOPPOOOOPPSSSOPPOOOSP', 7, '试试从两侧入手，给中间的水果腾出空位', 'Try starting from the edges to open up the middle'], // 8 (2.14)
    ['OOBBBOGGBBBGSSSSSSPSSSPPOOOOOOGPGPGP', 8, '有一签只上果不消除，先替它留出足够空位', 'One setup skewer will not pop—save space on the stick for it'], // 9 (2.37)
    ['SOOSSOGGBBBGPPPPPPSOSOSOOSSSOOBBBGGG', 7, '想一想，整行消掉以后，哪一列能接上？', 'After clearing a row, which column connects next?'], // 10 (2.66)
    // ==================== Chapter 2 (Levels 11-20: Wild Starfruit) ====================
    ['BSOPSOBPOPPOBPOSPOBSOSPBBPOSSBBSOPSW', 7, '新水果登场！彩虹星果是万能水果，可百搭任意水果三消！', 'Meet Rainbow Starfruit! It is wild and matches any fruit for a pop!'], // 11 (2.02, full, W:1 #:0 _:0)
    ['SPPSPSSSPPPSOOWOOOSSSPPPSPPSPSOOOOOO', 7, '把万能星果留在签尾，下一串任何成对水果都能直接触发消除', 'Leave a Starfruit on the tip to complete the next pair immediately'], // 12 (2.28, full, W:1 #:0 _:0)
    ['SPPSPSSSSWOOOOOPPPBBBBBBOOBBBOPPSSPS', 7, '注意观察缺少一颗的颜色，万能星果是凑齐它们的关键钥匙', 'Spot which color is one short—Starfruit is the key to complete it'], // 13 (2.45, full, W:1 #:0 _:0)
    ['SOOSSOGGBBBGPPPPPPSOSOSOOSSSOOBWBGGG', 7, '两颗不同水果夹着星果不会消，但下一颗再接上就能顺手三消', 'Starfruit between two different colors waits and bridges the next match'], // 14 (2.72, full, W:1 #:0 _:0)
    ['SOOSSOGGBBBGPPPPPPSOSOSOOWSSOOBBBGGW', 7, '两颗万能星果配对更灵活，别浪费在本来就能直接消的整行上', 'Save your Starfruits for tricky leftovers instead of easy full lines'], // 15 (3.00, full, W:2 #:0 _:0)
    ['OOOOOOBBPPPBPSPPSSSSSBBWSPPSPSBBBOOW', 7, '先消顺手的整行整列，再用星果给签尾的水果精准搭桥', 'Clear clean lines first, then let Starfruit bridge your tip leftovers'], // 16 (3.34, full, W:2 #:0 _:0)
    ['BBSOSBPPSOSOPPSOSOPBPOSBBPPOSBWBPOSO', 7, '换一头穿串会改变星果上签的时机，试着把星果留到最需要的时候', 'Reversing direction changes when Starfruit lands—time it for a clutch pop'], // 17 (3.57, full, W:1 #:0 _:0)
    ['OOOOOOSSSSSSGPGGPPBBWBBBOOGGGOSPPSSP', 7, '竹签快满时，一颗万能星果就能在第七格救场触发消除！', 'Running out of slots? A Starfruit on slot 7 can still trigger a rescue pop!'], // 18 (3.91, full, W:1 #:0 _:0)
    ['SWSOOOBPPBPBPPPPPPBBBSSSOOOBBBOSSOSO', 7, '提前数好每种水果的剩余数量，把万能星果留给落单的那一组', 'Count remaining colors ahead and save Starfruit for the odd group'], // 19 (4.16, full, W:1 #:0 _:0)
    ['OPSPSOOOOWPPOPPSPSOSSSSSOPOSPSOSOPOP', 8, '本关有三颗万能星果！大胆规划连消，争取最少签数拿下三星', 'Three Starfruits on deck! Chain combos cleanly to claim 3 stars'], // 20 (4.44, full, W:1 #:0 _:0)
    // ==================== Chapter 3 (Levels 21-30: Shaped Trays) ====================
    ['___OOOPBPPBBSSPSPPSSBBBSOOOOOOPSPPSS', 8, '新玩法登场！异形果盘的木质缺口会被竹签直接跳过', 'New! Shaped trays have wooden cutouts—your skewer skips right over them'], // 21 (3.42, terrace33, W:0 #:0 _:3)
    ['PBOSBP_BSSB__POSO__BOOO_PPSOOPPPSOBP', 8, '缺口让每行每列的水果数量不同，先挑短行或整排轻松热身', 'Cutouts create shorter lines—warm up by spotting clean matches first'], // 22 (3.84, twinNotch, W:0 #:0 _:6)
    ['OOBOBBSBBBSSOPP___OPO___OOSSSOSPSSPP', 7, 'C 形果盘中间少了一块，横穿和竖穿的长度差正是破局关键', 'Mind the C-shaped cutout—different row and column lengths open neat lines'], // 23 (4.48, cTray, W:0 #:0 _:6)
    ['OPBSSSBO__SPBO__SPBP__PSOPPSBPOOPSBS', 7, '中空果盘把水果分成两侧，穿串时会自动跨过中间的木台', 'Your skewer glides cleanly across the center wooden deck to pick both sides'], // 24 (4.67, hBridge, W:0 #:0 _:6)
    ['SPPSPSSS__OOOO__PPBB__PBOOBBBSPPSSPS', 7, '观察缺口边缘的交叉点，横竖交替才能避免留下孤果', 'Watch intersections around the cutouts—alternate rows and columns'], // 25 (4.91, hBridge, W:0 #:0 _:6)
    ['__BPPP_PPOPBBOSBSSOPPBPBSOOOSSBBOOOB', 7, '斜角切开的果盘改变了边缘顺序，反方向穿串往往更顺手', 'Cut corners shift edge order—try skewering from the opposite arrow'], // 26 (5.20, bevel33, W:0 #:0 _:3)
    ['POSPOS_OSPO__PBPO__BBPO_SOBPOBPBSPOS', 8, '双侧凹槽让中间几行更短，利用短行快速凑齐签尾成双的水果', 'Side notches shorten middle rows—use them to finish pairs on your tip'], // 27 (5.75, twinNotch, W:0 #:0 _:6)
    ['SP__SPBP__BPBS__SBSSPPBBSSOPBPBPOOSB', 8, 'U 形果篮上下不对称，先清理底部长行，再竖穿两侧短列', 'In the U-basket tray, clear long base lines then sweep the side pillars'], // 28 (5.91, uBasket, W:0 #:0 _:6)
    ['PBPPOOSP__SSOB__OOOO__OBBBSPSPSBSOSS', 7, '巧用异形短列微调签尾，别急着一次把长行全穿完', 'Use short shaped lines to fine-tune your skewer tip before long sweeps'], // 29 (6.07, hBridge, W:0 #:0 _:6)
    ['___GGGSSSSSSBBOBOOBPBPPBOGGOGOPOOPOP', 9, '第三章收官！纵横至少切换三次，看清缺口位置稳稳清盘', 'Chapter 3 finale! Switch axes at least 3 times around the tray cutouts'], // 30 (6.38, terrace33, W:0 #:0 _:3)
    // ==================== Chapter 4 (Levels 31-40: Wood Blockers) ====================
    ['#SSOS#OOSSOSSGOGOSGSOSOOOOOSSSGGS#SG', 9, '新机关登场！木块会挡住竹签去路，只能串起它前面的水果', 'New! Wooden blocks stop your skewer—you only pick fruits in front of them'], // 31 (4.74, edge3C, W:0 #:3 _:0)
    ['#SGGO#SSSGOSBSBSOSSOBGOGOOOGOOBOB#OB', 9, '同一行从左穿和从右穿会被木块隔开，挑出完全不同的水果！', 'Left and right arrows split at a wooden block, picking different fruits!'], // 32 (5.30, edge3C, W:0 #:3 _:0)
    ['#OOSOSSSPSPGGPGOS#OOOOSSBBBOBBBP#SPP', 9, '边缘有木块的方向无法直接穿入，试着从另一头或换个轴线绕行', 'Edge blocks seal that arrow—approach from the opposite end or crosswise'], // 33 (5.84, edge3A, W:0 #:3 _:0)
    ['#SGSGSGOBOBBOGOGG#PGGGPPOOPPPPPP#BBB', 9, '善用木块做“精准切割”，只取一行中的前半段而不打乱后半段', 'Use wooden blocks for surgical cuts—grab one half without disturbing the rest'], // 34 (6.19, edge3A, W:0 #:3 _:0)
    ['#SGSSGSGSSBPGPGGB#GPBGBPBBPGSPSS#SSS', 8, '遇到被木块挡住的箭头，顺着垂直方向往往能轻松切入', 'When an edge arrow is blocked, look for a clean perpendicular lane'], // 35 (6.51, edge3A, W:0 #:3 _:0)
    ['#SSSO#OOGSSGGSBGGBBGBOOOGGBBBGBBB#BB', 9, '算好木块前后分别剩下几颗水果，别让零散水果撑爆竹签', 'Check how many fruits sit on each side of a block to avoid overflow'], // 36 (6.69, edge3C, W:0 #:3 _:0)
    ['#PPSPGGGSSSBBSBSO#OOPGPPSGSGGGSO#GOO', 9, '先清掉木块一侧的整组，再把另一侧和签尾水果衔接起来', 'Clear one side of a blocker first, then chain the other side onto your tip'], // 37 (7.06, edge3A, W:0 #:3 _:0)
    ['PP#GGGPPPBSB#PSSBOBGBOBOPGPOO#OGPGGG', 9, '三处边沿木块组成单行道，顺着可通行方向一步步拆解', 'Three edge stoppers form one-way lanes—follow the open directions'], // 38 (7.43, edge3B, W:0 #:3 _:0)
    ['#SSSS#SSSOSOOOOOSPBPBPSBGGGGSGGPP#SP', 9, '至少有一签只上果不消除，替它预留竹签空位再穿向木块', 'Save spare slots for a setup skewer before approaching the blockers'], // 39 (7.62, edge3C, W:0 #:3 _:0)
    ['#OSOOSOSBOPPPBBOG#GGPSPPBOOSOBBS#SSS', 8, '第四章终极试炼！结合单向通道与签尾留果，向三星冲刺', 'Chapter 4 finale! Master one-way lanes and tip planning for 3 stars'], // 40 (7.89, edge3A, W:0 #:3 _:0)
    // ==================== Chapter 5 (Levels 41-50: Wild + Shaped) ====================
    ['__OSOB_POPSSBOOSOSSBOBPPOPWBP_OBOO__', 8, '第五章开启！异形果盘搭配万能星果，灵活串出华丽连消', 'Chapter 5 begins! Combine shaped trays with Wild Starfruit combos'], // 41 (6.57, diagCut, W:1 #:0 _:6)
    ['OOOOOO_PBOB__PBWP__BPSS_OOOOOSBSBPSP', 7, '先看万能星果落在哪条短行里，挑准时机把它接在签尾', 'Spot which shaped line holds the Starfruit and time its pickup'], // 42 (7.01, twinNotch, W:1 #:0 _:6)
    ['__GGPS_PPSPGSSSBWBBBSBPSBSGGB_BGSP__', 8, '斜切果盘里藏着关键星果，用它补齐少一颗的水果颜色', 'Use the Starfruit in this diagonal tray to complete the odd color'], // 43 (7.54, diagCut, W:1 #:0 _:6)
    ['___GBS__BBBS_SPSPSBGBSG_OPWG__OGO___', 8, '阶梯异形果盘长短错落，用短列铺垫、再用星果收尾三消', 'Use the short terrace lines to set up a Starfruit finishing pop'], // 44 (7.86, stepTerrace, W:1 #:0 _:12)
    ['___BOO__SOSP_SBOOBOBPBW_PBPP__SSS___', 9, '星果既能补对也能搭桥，先规划好它要拯救哪一种颜色', 'Starfruit can finish a pair or bridge two—decide which color needs it'], // 45 (8.09, stepTerrace, W:1 #:0 _:12)
    ['GS__SGSB__OWBS__OBOBOSBSGGGBBSOBBSOS', 8, 'U 形果篮里别急着先拿走星果，先清掉能自然三消的路线', 'Do not grab the Starfruit too early—clear natural matches first'], // 46 (8.39, uBasket, W:1 #:0 _:6)
    ['___WSS__PSPP_GOOBGOSOOG_PPPB__SOB___', 9, '在阶梯盘上反复横竖切换，小心别让竹签在第六格卡死', 'Switch axes carefully on the terrace tray and guard your last slots'], // 47 (8.74, stepTerrace, W:1 #:0 _:12)
    ['GPGBPG_BBSS__SPBS__GBBP_PWGGSSSSGPGS', 9, '留出足够空位做铺垫，让星果成为翻盘的关键一击', 'Leave room for setup skewers so Starfruit delivers the winning pop'], // 48 (9.00, twinNotch, W:1 #:0 _:6)
    ['OPS___OGO___OOO___SPOPPBSSGBPBOGOSWS', 9, 'L 形果台空间紧凑，先算好角上三颗水果的穿串顺序', 'Tight L-stage! Plan the corner trio before sweeping the long arms'], // 49 (9.21, lStage, W:1 #:0 _:9)
    ['SGS___BBB___WOO___SBSOGBBGGPGSPPOOGO', 9, '第五章收官！在 L 形果台上善用万能星果，拿下三星！', 'Chapter 5 finale! Time your Starfruit on the L-stage for 3 stars!'], // 50 (9.60, lStage, W:1 #:0 _:9)
    // ==================== Chapter 6 (Levels 51-60: Blockers + Shaped) ====================
    ['GP#PPS_OGGS__POPS__PGGS_GGOOOG#GSSO#', 8, '第六章启程！异形缺口与挡签木块同台，步步都要看清路线', 'Chapter 6 begins! Shaped cutouts and wooden blocks team up—plan ahead'], // 51 (7.56, notchEdge, W:0 #:3 _:6)
    ['_OBPG_OOOBBB#PSPGSGOGGS#GGBBBG_GOBB_', 9, '切角果盘加上两侧木块，先挑最干净的一段打开突破口', 'Corner cutouts plus side blockers—open with the cleanest segment'], // 52 (7.99, cornerEdge, W:0 #:2 _:4)
    ['BGPOSSBPSGOSB#__#OPO__BOPSBGBOPGPGGS', 10, '中空果盘嵌着木块屏障，横穿会被截断，多留意竖列通道', 'Wooden barriers flank the center cutout—look for clean vertical lanes'], // 53 (8.37, donut2, W:0 #:2 _:4)
    ['SO__BBOB__SBSO__OGOB##SOBS#GSGBBBBBB', 8, 'U 形果篮配木块立柱，把果盘分成数个小区块，逐个击破', 'The U-basket and wood pillar divide the tray into pockets—clear one by one'], // 54 (8.68, uBar, W:0 #:3 _:6)
    ['SBSGB#GSSSGGPBP___SBG___#BSBGSGS#GPG', 10, 'C 形果盘配单向木块，至少需要多次横竖切换才能全部清空', 'C-tray with one-way blockers—switch rows and columns rhythmically'], // 55 (9.01, cEdge, W:0 #:3 _:6)
    ['BO__SGPP__SSSG__SS#OOOG#PSGSGSBOB#GO', 10, '别急着把好消的短段全清光，留一两颗给签尾搭桥更有用', 'Save a short segment as a bridge for leftovers on your skewer tip'], // 56 (9.32, uEdge, W:0 #:3 _:6)
    ['_GBGG_OOSBPPSS##GBPSOBSSOPPOGG_PBOB_', 9, '中间双木块把盘面一分为二，左穿右穿各有妙用！', 'The twin center bar splits the board—left and right arrows do different jobs!'], // 57 (9.60, gate2x2, W:0 #:2 _:4)
    ['__PS__#BOGBBPBOGO#SGGSOSSG#PSBGO__OB', 9, '拱门果盘上有三处木块，先处理被封住一头的棘手行列', 'Three blockers guard the arch tray—tackle one-way lines early'], // 58 (10.18, archEdge, W:0 #:3 _:6)
    ['SO#OBP_GGOP__GSPP__GOBP_SGGSOS#OSBP#', 8, '高难度机关局！只有少数开局能通向胜利，看准再下签', 'Tough puzzle! Only a few openers win—read the blocker stops carefully'], // 59 (10.45, notchEdge, W:0 #:3 _:6)
    ['PO__PBBP__BBBO__SG#PGPG#SSGSOSGBS#GP', 10, '第六章终局！在 U 形木桩迷阵中沉着拆解，迈向最终章', 'Chapter 6 finale! Solve the blocked U-basket to reach the final chapter'], // 60 (10.92, uEdge, W:0 #:3 _:6)
    // ==================== Chapter 7 (Levels 61-70: Grand Finale: All Mechanics) ====================
    ['PG__WGPBBSGP#OOGOGOGSOOOSSBSOPPSPWGG', 9, '终章开启！异形盘、挡签木块与万能星果三大机制全面合流', 'Final chapter! Shaped trays, wood blockers, and Wild Starfruit unite!'], // 61 (9.52, topNotch33, W:2 #:1 _:2)
    ['__WB__#OSSBSPGPBS#PBBBPPBG#OGBSP__BO', 9, '先找木块截出的短段热身，再把万能星果留给最难凑的颜色', 'Use blocker-split segments to open, saving Starfruit for the odd color'], // 62 (10.04, archEdge27, W:1 #:3 _:6)
    ['GG__GGGSOSSO#PSPOGGGSSPPSPPSPPOWPOGS', 8, '缺口与木块交错，换一头穿串就能绕开挡板并拿到星果', 'Reverse your arrow to bypass the block and time the Starfruit pickup'], // 63 (10.21, topNotch33, W:1 #:1 _:2)
    ['_SGSG_SSGOOBOOSSO#OGGGOBGOWBBSSBOGSG', 9, '算清木块阻断后的水果顺序，别让星果过早消耗在普通三连上', 'Check the exact stop point so Starfruit is not wasted on an easy trio'], // 64 (10.64, cornerStop33, W:1 #:1 _:2)
    ['_PPSO_GGOPGP#OOWSPGOBBS#OSGBBB_SGSP_', 9, '四角切空配双木块，开局选择不多，先想好前两签的衔接', 'Cut corners and twin blockers—plan your first two moves together'], // 65 (11.05, cornerEdge30, W:1 #:2 _:4)
    ['PP__BSOOSOOP#OPOSPPBSSBBBOBBSSSWBBOS', 9, '保持竹签留有余地，让万能星果在最紧要关头救场连消', 'Keep spare slots ready so Starfruit triggers a clutch mid-game pop'], // 66 (11.30, topNotch33, W:1 #:1 _:2)
    ['_OSBS_GOOBOW#PGPGSPOPBG#OPBBSP_GGSB_', 10, '高压局！横竖交替穿插木块缝隙，每一步都要精准到位', 'High-tension stage! Thread through the blockers with precision'], // 67 (11.81, cornerEdge30, W:1 #:2 _:4)
    ['POBPOP_PBBOG_BGOOGOGPOO#BGOGPWBPBBPP', 9, '留心侧面缺口与边沿木块，倒着推演签尾最后三颗怎么收尾', 'Work backward from the endgame—plan how the final 3 fruits will pop'], // 68 (12.21, sideNotch33, W:1 #:1 _:2)
    ['_GGGS_BBSPSGPGBWBSSP#PGBGBOWOPSOOGOO', 10, '两颗万能星果是破局双翼，合理分配给不同颜色才能清盘', 'Two Starfruits are your twin keys—split them wisely across colors'], // 69 (12.63, trapezoidObs, W:2 #:1 _:2)
    ['_OPSG_BGGSGP#SGSOOOSOPO#BPBBSB_GPWB_', 11, '终极巅峰第 70 关！全机制合体，至少六次横竖切换，等你封神！', 'Grand Finale Lv. 70! All mechanics combined with 6+ axis switches—claim the crown!'], // 70 (13.04, cornerEdge30, W:1 #:2 _:4)
];

export const CAMPAIGN: readonly string[] = LEVELS.map(([board]) => board);
export const LEVEL_MIN_STEPS: readonly number[] = LEVELS.map(([, minSteps]) => minSteps);
export const LEVEL_TIPS: readonly string[] = LEVELS.map(([, , tipZh]) => tipZh);
export const LEVEL_TIPS_EN: readonly string[] = LEVELS.map(([, , , tipEn]) => tipEn);
export const CHAPTER_COUNT = Math.ceil(CAMPAIGN.length / CHAPTER_SIZE);

/** 3 stars for exact minimum skewers, 2 stars for +1 skewer, 1 star otherwise. */
export function computeStars(steps: number, minSteps: number): StarRating {
    if (steps <= minSteps) return 3;
    if (steps === minSteps + 1) return 2;
    return 1;
}

export function getLevelMinSteps(level: number): number {
    if (!Number.isInteger(level) || level < 0 || level >= LEVEL_MIN_STEPS.length) {
        throw RangeError('Invalid level index');
    }
    return LEVEL_MIN_STEPS[level];
}

export function getLevelStars(level: number, steps: number): StarRating {
    return computeStars(steps, getLevelMinSteps(level));
}

export function getLevelTip(level: number, lang: Lang): string {
    return (lang === 'en' ? LEVEL_TIPS_EN[level] : LEVEL_TIPS[level]) ?? '';
}

export function getChapterIndex(level: number): number {
    return Math.max(0, Math.min(CHAPTER_COUNT - 1, Math.floor(level / CHAPTER_SIZE)));
}

export function getChapterRange(chapter: number): { start: number; end: number } {
    const c = Math.max(0, Math.min(CHAPTER_COUNT - 1, chapter));
    const start = c * CHAPTER_SIZE;
    const end = Math.min(CAMPAIGN.length, start + CHAPTER_SIZE);
    return { start, end };
}

export function getChapterName(chapter: number, lang: Lang): string {
    const entry = CHAPTER_NAMES[chapter];
    if (!entry) return lang === 'en' ? `Chapter ${chapter + 1}` : `第 ${chapter + 1} 章`;
    return lang === 'en' ? entry.en : entry.zh;
}
