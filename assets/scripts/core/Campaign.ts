import type { Lang } from './I18n';

export type StarRating = 1 | 2 | 3;

export const CHAPTER_SIZE = 10;

export const CHAPTER_NAMES: readonly { readonly zh: string; readonly en: string }[] = [
    { zh: '初试果摊', en: 'Fresh Stand' },
    { zh: '巧穿连消', en: 'Sweet Chains' },
    { zh: '纵横交错', en: 'Crossroads' },
    { zh: '留果成双', en: 'Tip Tactics' },
    { zh: '险中求胜', en: 'Tight Squeeze' },
    { zh: '步步为营', en: 'Master Plan' },
    { zh: '果摊之巅', en: 'Grand Finale' },
];

// 70 levels organized as 7 chapters x 10 levels on a sawtooth difficulty curve.
// Each tuple: [board, exactMinSteps, tipZh, tipEn]. Verify edits with npm test.
const LEVELS: readonly (readonly [string, number, string, string])[] = [
    // ==================== Chapter 1 (Levels 1-10) ====================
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
    // ==================== Chapter 2 (Levels 11-20) ====================
    ['SSSSSSPPPPPPOOOOOOSPPPSSOOOPPPOSSOSO', 7, '新章节开场！先找能连消的整行或整列热热身', 'New chapter! Warm up with a line that pops twice'], // 11 (1.78)
    ['SPPSPSSSPPPSOOOOOOSSSPPPSPPSPSOOOOOO', 7, '注意水果的排列顺序，换一头穿串往往更顺手', 'Watch the fruit order—skewering from the other side can be smoother'], // 12 (2.10)
    ['SPPSPSSSSOOOOOOPPPBBBBBBOOBBBOPPSSPS', 7, '先清空好消的行或列，再把零散水果一次串走', 'Clear easy lines first, then sweep up the remaining fruits'], // 13 (2.35)
    ['POPPOOBBBBBBPSPPSSSSSBBBPPPOOOOOOSSS', 7, '试着在 7 签内清盘，拿下三星评价！', 'Try clearing the tray in 7 skewers for 3 stars!'], // 14 (2.67)
    ['OOOOOOBBPPPBPSPPSSSSSBBBSPPSPSBBBOOO', 7, '注意水果的排列顺序，换一头穿串往往更顺手', 'Watch the fruit order—skewering from the other side can be smoother'], // 15 (2.98)
    ['SPOOPSOPSSPSOPOOOSSPSSOPOPSOOPSPOSPP', 8, '从另一头穿，签尾留下的水果也会变', 'Skewering from the opposite end changes what stays on the tip'], // 16 (3.27)
    ['BBSOSBPPSOSOPPSOSOPBPOSBBPPOSBBBPOSO', 7, '试着在 7 签内清盘，拿下三星评价！', 'Try clearing the tray in 7 skewers for 3 stars!'], // 17 (3.51)
    ['OOOOOOSSSSSSGPGGPPBBBBBBOOGGGOSPPSSP', 7, '别怕有一签没消除，它是在给下一串搭桥', 'A non-popping skewer is fine—use it to bridge the next match'], // 18 (3.79)
    ['OPSPSOOOOPPPOPPSPSOSSSSSOPOSPSOSOPOP', 8, '横竖至少切换两次，留意交叉处的水果', 'Switch row and column at least twice—watch the intersections'], // 19 (4.05)
    ['SPPSOOOSPSOOOPSOPPOSPOPPSPSOOOSSSSPP', 8, '留在签上的水果，可以和下一串一起消', 'Leftover fruits on the skewer can match with the next move'], // 20 (4.46)
    // ==================== Chapter 3 (Levels 21-30) ====================
    ['BBBOOOPBPPBBSSPSPPSSBBBSOOOOOOPSPPSS', 7, '第三章开始，轻松热身，顺便瞄准最少签数三星', 'Chapter 3 opens smooth—aim for 3 stars in minimum skewers'], // 21 (3.37)
    ['PBBOSBPPSOPBOPSOPSPPSOSSOBBOPSOBBOSB', 7, '从另一头反向穿串，签尾留下的顺序会完全不同', 'Skewering from the opposite end reverses what stays on the tip'], // 22 (3.76)
    ['POSPOSPOSPOBSBBPOSSBBPOBSOBPOBPBSPOS', 8, '先看哪一串能把签尾的水果顺手接上消除', 'Check which line connects directly to the tip of your skewer'], // 23 (4.15)
    ['OOSBPOOBSBPPBBPSPPBOPBSPOBPSSOBOSSSO', 7, '横竖交替穿串，别急着先清掉孤立的整行', 'Alternate rows and columns—do not clear isolated lines too early'], // 24 (4.49)
    ['SOBPSBSOPPSBOPBPSBSOBSOBOPPSOBOPPSOB', 7, '有一签只上果不消除，先替它留出足够空位', 'One setup skewer will not pop—save space on the stick for it'], // 25 (4.88)
    ['OOOPPPSSSSSSOBBBOOOPOOPPSBBSBSPPBPBB', 8, '先看看上半盘，哪几行能一签清空？', 'Check the top half first—which rows clear in one skewer?'], // 26 (5.22)
    ['PGBSOSPOSSOSBGSGOPBOSGOSBGBGOPPOBSOP', 8, '有一签只上果不消除，先替它留出足够空位', 'One setup skewer will not pop—save space on the stick for it'], // 27 (5.44)
    ['OBOPSSBOGSSGOOOSPSBBGSSGOOGPPGBBOPPS', 8, '一列能消两组，其他列可以留到后面', 'One column clears two sets; save the others for later'], // 28 (5.66)
    ['OPBSSSBOBOSPBOBSSPBPPOBSOPPOBPOOPSBS', 8, '横竖交替穿串，别急着先清掉孤立的整行', 'Alternate rows and columns—do not clear isolated lines too early'], // 29 (6.05)
    ['POOSSPSPSSPSPOOOPOSPOSPPSPSOPOOOSSOP', 8, '第一签消一组就够了，关键是留下哪三颗', 'One pop on move 1 is enough—mind which 3 stay behind'], // 30 (6.45)
    // ==================== Chapter 4 (Levels 31-40) ====================
    ['OPBSOOBSPSSOOSPPSBOSPPSBBPBSOBBPBPOO', 7, '进入第四章，先稳住节奏，观察横竖交叉的水果', 'Chapter 4 begins—find your rhythm at the intersections'], // 31 (5.10)
    ['SPOOSPBPOOBPBSOPSBSSOPBBSSOPBPBPOOSB', 8, '别怕有一签没消除，它是在给下一串搭桥', 'A non-popping skewer is fine—use it to bridge the next match'], // 32 (5.52)
    ['BSSBBSPPPBBBPOOPPOBBBOOOOOOSSSPPSPSS', 8, '先看哪一串能把签尾的水果顺手接上消除', 'Check which line connects directly to the tip of your skewer'], // 33 (5.91)
    ['SSSGGGSSSSSSBBOBOOBPBPPBOGGOGOPOOPOP', 9, '极限腾挪！第 6 颗上签后，下一颗要立刻三连', 'Tight squeeze—after fruit #6, the very next must trigger a pop'], // 34 (6.34)
    ['SBBPPPOPPOPBBOSBSSSPPBPSSOOOSSBBOOOB', 7, '最少只需 7 签，先找能引发连消的切入点', 'Minimum is 7 skewers—find an opener that chains cleanly'], // 35 (6.75)
    ['GBGSOOPBSPOOGBSSBOPSGSOOGSSPBOPSGPBO', 8, '有一签不会消除，先替它留好位置', 'One skewer will not pop—leave room on the stick for it'], // 36 (7.15)
    ['POSOPSPOSSBBPOSSBSPOBOPBPOBSPSPOBOBB', 9, '有一签只上果不消除，先替它留出足够空位', 'One setup skewer will not pop—save space on the stick for it'], // 37 (7.41)
    ['POSSOPOSPOPOOOSSOOPSSSPPSSSPPPSOOPOP', 8, '先看哪一串能把签尾的水果顺手接上消除', 'Check which line connects directly to the tip of your skewer'], // 38 (7.66)
    ['SOPPOSOOOSSPPPPSOOSPSPSOPSSOSPOPOPSO', 9, '从签尾倒着想，下一串要先碰到什么？', 'Think from the skewer tip—what should the next move hit first?'], // 39 (7.94)
    ['OPSPOPSSOSPSOPPOOSOPPSOOOPSPSPSOPOSS', 9, '同一行换个方向，可能只有一头能通关', 'Same line, opposite arrow—often only one direction wins'], // 40 (8.37)
    // ==================== Chapter 5 (Levels 41-50) ====================
    ['OSPGPSOOSOBSOSSGPGBOSOBGBSPOBGBOPGPS', 8, '第五章开篇，放松一下，试着用最少签数拿三星', 'Chapter 5 opener—breathe easy and go for a 3-star clear'], // 41 (6.80)
    ['POOGPOSOSGOOSBOGSPBBPGBPSBBGSPSOSGSO', 8, '从另一头反向穿串，签尾留下的顺序会完全不同', 'Skewering from the opposite end reverses what stays on the tip'], // 42 (6.96)
    ['OOPPOPSSSSSSOOPPPOBOBOOBPSPSPSBBBBBB', 8, '先看哪一串能把签尾的水果顺手接上消除', 'Check which line connects directly to the tip of your skewer'], // 43 (7.39)
    ['PBPOOOSSPOPSPBPOOPPPBBSSOSBBOSSSBBOB', 9, '横竖交替穿串，别急着先清掉孤立的整行', 'Alternate rows and columns—do not clear isolated lines too early'], // 44 (7.71)
    ['PBPPOOSPPPSSOBBBOOOOSBOBBBPPSPSBSOSS', 8, '最少只需 8 签，先找能引发连消的切入点', 'Minimum is 8 skewers—find an opener that chains cleanly'], // 45 (7.96)
    ['PBPBSBOBSPSBOOSPSOOOPPSOPBPBSBPOSBSO', 8, '别怕有一签没消除，它是在给下一串搭桥', 'A non-popping skewer is fine—use it to bridge the next match'], // 46 (8.31)
    ['OOSOOSPBPSBBSBSSOPOOPPPOBBSPSOSPBBBP', 9, '从另一头反向穿串，签尾留下的顺序会完全不同', 'Skewering from the opposite end reverses what stays on the tip'], // 47 (8.63)
    ['OOSSOSBBBBBBPOPOOPOOOSSSBPPBPBPSSPSP', 9, '签上会留到六颗，下一颗必须立刻消除', 'The skewer will reach 6—the next fruit must trigger a pop'], // 48 (8.92)
    ['SSSSSSSBPPBBBBOOPBPPOSOOSBPOPBOPOBPO', 9, '至少有两签不消除，别过早把竹签填满', 'At least 2 skewers will not pop—keep spare slots ready'], // 49 (9.26)
    ['OGPBOGSGSBOOOBSSPGOGSSPOSBPSOGSBPBPO', 9, '至少有两签不消除，别把空位全用完', 'At least two skewers will not pop—guard your free slots'], // 50 (9.59)
    // ==================== Chapter 6 (Levels 51-60) ====================
    ['OSBBPSSSPSOSSOPSOPOOPBBBOPBPPOBOBBSP', 9, '第六章启程！留好竹签空位，规划好前两签', 'Chapter 6 starts here—guard your slots and plan 2 moves ahead'], // 51 (8.29)
    ['SOOBBPOSSPPBBBBPPPOOSSPOPSBBOSPOSOBS', 9, '需要用两签蓄力铺垫，算好竹签剩余空位', 'Plan for 2 setup skewers without overflowing the stick'], // 52 (8.54)
    ['POSSOOSOSPPOSPOOOSOPPOSPSOSSSPPSOPPP', 9, '这一关没有直接双消，关键是把签尾留给下一串', 'No instant double pop here—set up the tip for move 2'], // 53 (8.85)
    ['SPBSSBOSBPPPPOBOPSSOBOPBSOBOSSBPBOOP', 9, '横竖交替穿串，别急着先清掉孤立的整行', 'Alternate rows and columns—do not clear isolated lines too early'], // 54 (9.17)
    ['OBPSBOOGPSSOGGSSBPOGSOSOGBPOBPGBSOSP', 9, '有一签只上果不消除，先替它留出足够空位', 'One setup skewer will not pop—save space on the stick for it'], // 55 (9.56)
    ['SPPPPPOSBBPBPBBSOPBSSSOSPOBOOSOOOSBB', 9, '这一关没有直接双消，关键是把签尾留给下一串', 'No instant double pop here—set up the tip for move 2'], // 56 (9.85)
    ['OBPPOOOOBPPSBPSOPSBBSSSBSPSOOPOBBSBP', 9, '别急着清空整行，先看交叉列会留下什么', 'Do not rush to clear a full row—check crossing columns first'], // 57 (10.18)
    ['BPOOSSBBBSSSOBOPSPOPBPOBPSBOSOPPBOPS', 9, '开局没有双消，挑留果最少的方向起手', 'No double pop at the start—open with the cleanest leftover'], // 58 (10.39)
    ['BBBBBBGOPPGOPSSGPOPOGOPOGSSSSSSSOOOG', 9, '有一签只上果不消除，先替它留出足够空位', 'One setup skewer will not pop—save space on the stick for it'], // 59 (10.68)
    ['BOPSOOSPSGOBBPPGGOSOSGGBSPPSOOBOSSGB', 9, '从两头都能开局，第二签要看剩下的行', 'Either end can open; pick move 2 by the remaining rows'], // 60 (10.90)
    // ==================== Chapter 7 (Levels 61-70) ====================
    ['OOBBBOPPSOSPBSSSBBSPPBOOPPPSSSOBPOOB', 9, '终章开启！稳扎稳打，向最终巅峰迈进', 'Final chapter! Stay steady on the road to the grand finale'], // 61 (9.45)
    ['BBPBPSBPPSSPOSOPBBOOPSOBOPOOSBBSPSOS', 10, '需要用两签蓄力铺垫，算好竹签剩余空位', 'Plan for 2 setup skewers without overflowing the stick'], // 62 (9.84)
    ['SBSOSPSBBBPSBPPPBSBPOOPBOPSOOSOBSPOO', 9, '先消一组做铺垫，让签上剩下的水果刚好凑对', 'Pop one set first so the leftover pairs with your next skewer'], // 63 (10.15)
    ['OOOPPPOOPBPBSBSSSOOBSSOPSPSBBPOSPBBB', 9, '极限腾挪！第 6 颗上签后，下一颗要立刻三连', 'Tight squeeze—after fruit #6, the very next must trigger a pop'], // 64 (10.55)
    ['PPOOPOSPPPSSBBSSSBOOBOBBSBSBSBPOOPPO', 9, '至少有两签不消除，别过早把竹签填满', 'At least 2 skewers will not pop—keep spare slots ready'], // 65 (10.92)
    ['OOSPSPOBBOPSOOPSPOBOPSPBBBBPSPBSSOBS', 9, '极限腾挪！第 6 颗上签后，下一颗要立刻三连', 'Tight squeeze—after fruit #6, the very next must trigger a pop'], // 66 (11.25)
    ['BPPBOSOSOSBPOBOSOOOSSBBPPPSSPPOBPBBS', 10, '开局没有双消，想好后两签再动手', 'No double pop at the start—plan two moves ahead'], // 67 (11.61)
    ['OBPPPSSPOOOBPPOOSPBPSBSSSBOPOOSBBSBB', 10, '行穿完接列、列穿完接行，留意留下的交点水果', 'Alternate rows and columns cleanly—watch the crossing fruits'], // 68 (11.96)
    ['SGSOBPBBSGSSOBOPBPOGOSBOGGOGOPPSSSPO', 8, '有一签只上果不消除，先替它留出足够空位', 'One setup skewer will not pop—save space on the stick for it'], // 69 (12.30)
    ['PSGSBGPOOPBOSOOSBOPSOPBGSOGSBGSSGPBO', 10, '最后一关，横竖至少要切换六次', 'Final stage! Switch between rows and columns at least 6 times'], // 70 (12.64)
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
