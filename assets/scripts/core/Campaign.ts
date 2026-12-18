import type { Lang } from './I18n';

export type StarRating = 1 | 2 | 3;

export const CHAPTER_SIZE = 10;

export const CHAPTER_NAMES: readonly { readonly zh: string; readonly en: string }[] = [
    { zh: '初试果摊', en: 'Fresh Stand' },
    { zh: '奇形果盘', en: 'Shaped Trays' },
    { zh: '木块拦路', en: 'Wood Blockers' },
    { zh: '木桩迷阵', en: 'Block & Shape' },
    { zh: '果摊之巅', en: 'Grand Finale' },
];

// 50 levels organized as 5 chapters x 10 levels.
// Each chapter climbs to a mid-chapter peak, eases off for one breather level, then climbs to its hardest level.
// Board cell codes: S/O/P/B/G fruits, _ tray cutout, # wooden blocker.
// Each tuple: [board, exactMinSteps]. Verify edits with npm test.
const LEVELS: readonly (readonly [string, number])[] = [
    // ==================== Chapter 1 (Levels 1-10: Classic) ====================
    ['SSSOOOSSSOOOSSSOOOOOOSSSOOOSSSOOOSSS', 6], // 1 (0.27, full)
    ['PBSOPSPBSOPSPBOBPOSBOBPOSBOBPOSBSOPS', 6], // 2 (0.56, full)
    ['BPBPOBOPBPOBOPBPOBOSSPBSOSSPBSOSSPOS', 6], // 3 (0.86, full)
    ['PPPPPPOOOOOOSSSSSSBBBPPPBBBBBBSSOSOO', 7], // 4 (1.45, full)
    ['BSOPSOBPOPPOBPOSPOBSOSPBBPOSSBBSOPSB', 7], // 5 (1.99, full)
    ['SOOSSOGGBBBGPPPPPPSOSOSOOSSSOOBBBGGG', 7], // 6 (2.66, full)
    ['SPPSPSSSPPPSOOOOOOSSSPPPSPPSPSOOOOOO', 7], // 7 (2.10, full, breather)
    ['OOOOOOBBPPPBPSPPSSSSSBBBSPPSPSBBBOOO', 7], // 8 (2.98, full)
    ['OOOOOOSSSSSSGPGGPPBBBBBBOOGGGOSPPSSP', 7], // 9 (3.79, full)
    ['SPPSOOOSPSOOOPSOPPOSPOPPSPSOOOSSSSPP', 8], // 10 (4.46, full)
    // ==================== Chapter 2 (Levels 11-20: Shaped Trays) ====================
    ['___OOOPBPPBBSSPSPPSSBBBSOOOOOOPSPPSS', 8], // 11 (3.42, terrace33)
    ['PBOSBP_BSSB__POSO__BOOO_PPSOOPPPSOBP', 8], // 12 (3.84, twinNotch)
    ['OOBOBBSBBBSSOPP___OPO___OOSSSOSPSSPP', 7], // 13 (4.48, cTray)
    ['SPPSPSSS__OOOO__PPBB__PBOOBBBSPPSSPS', 7], // 14 (4.91, hBridge)
    ['POSPOS_OSPO__PBPO__BBPO_SOBPOBPBSPOS', 8], // 15 (5.75, twinNotch)
    ['OPBSSSBO__SPBO__SPBP__PSOPPSBPOOPSBS', 7], // 16 (4.67, hBridge, breather)
    ['__BPPP_PPOPBBOSBSSOPPBPBSOOOSSBBOOOB', 7], // 17 (5.20, bevel33)
    ['SP__SPBP__BPBS__SBSSPPBBSSOPBPBPOOSB', 8], // 18 (5.91, uBasket)
    ['PBPPOOSP__SSOB__OOOO__OBBBSPSPSBSOSS', 7], // 19 (6.07, hBridge)
    ['___GGGSSSSSSBBOBOOBPBPPBOGGOGOPOOPOP', 9], // 20 (6.38, terrace33)
    // ==================== Chapter 3 (Levels 21-30: Wood Blockers, first combos at 28 and 30) ====================
    ['#SSOS#OOSSOSSGOGOSGSOSOOOOOSSSGGS#SG', 9], // 21 (4.74, edge3C)
    ['#SGGO#SSSGOSBSBSOSSOBGOGOOOGOOBOB#OB', 9], // 22 (5.30, edge3C)
    ['#OOSOSSSPSPGGPGOS#OOOOSSBBBOBBBP#SPP', 9], // 23 (5.84, edge3A)
    ['#SGSSGSGSSBPGPGGB#GPBGBPBBPGSPSS#SSS', 8], // 24 (6.51, edge3A)
    ['#PPSPGGGSSSBBSBSO#OOPGPPSGSGGGSO#GOO', 9], // 25 (7.06, edge3A)
    ['#SGSGSGOBOBBOGOGG#PGGGPPOOPPPPPP#BBB', 9], // 26 (6.19, edge3A, breather)
    ['PP#GGGPPPBSB#PSSBOBGBOBOPGPOO#OGPGGG', 9], // 27 (7.43, edge3B)
    ['GP#PPS_OGGS__POPS__PGGS_GGOOOG#GSSO#', 8], // 28 (7.56, notchEdge)
    ['#OSOOSOSBOPPPBBOG#GGPSPPBOOSOBBS#SSS', 8], // 29 (7.89, edge3A)
    ['BGPOSSBPSGOSB#__#OPO__BOPSBGBOPGPGGS', 10], // 30 (8.37, donut2)
    // ==================== Chapter 4 (Levels 31-40: Shaped Trays alternating with Shaped + Blockers) ====================
    ['___GPGPGGOGPOOPOGOPOGOGGOOPGGOPGOPPO', 7], // 31 (6.61, terrace33)
    ['PBOOPBPOPBOOBPO___PPP___OBOBPOOBBOOB', 8], // 32 (7.24, cTray)
    ['_OBPG_OOOBBB#PSPGSGOGGS#GGBBBG_GOBB_', 9], // 33 (7.99, cornerEdge)
    ['__SGBP_BBBGSBPSGSPPBBSBBGSGSGSPGGPGS', 9], // 34 (8.25, bevel33)
    ['SO__BBOB__SBSO__OGOB##SOBS#GSGBBBBBB', 8], // 35 (8.68, uBar)
    ['SBSGB#GSSSGGPBP___SBG___#BSBGSGS#GPG', 10], // 36 (9.01, cEdge)
    ['__OO__BOBOSBOSBOSOBOBSBSSSBOSSOO__OB', 8], // 37 (7.59, stageArch, breather)
    ['PB__PGBP__PBBG__BPPPGBGGPGBPGGGPPBPB', 8], // 38 (9.28, uBasket)
    ['PPGBGB_GPSS__PGGB__GPPB_PSGSSPSGPBGB', 9], // 39 (9.65, twinNotch)
    ['__PS__#BOGBBPBOGO#SGGSOSSG#PSBGO__OB', 9], // 40 (10.18, archEdge)
    // ==================== Chapter 5 (Levels 41-50: Grand Finale: Shaped + Blockers) ====================
    ['BO__SGPP__SSSG__SS#OOOG#PSGSGSBOB#GO', 10], // 41 (9.32, uEdge)
    ['_PGSO_SPOOSGSOPGP#OOSOOOGGGGSSPGSSGP', 10], // 42 (9.83, cornerStop33)
    ['_PPSO_GGOPGP#OOBSPGOBBS#OSGBBB_SGSP_', 9], // 43 (10.58, cornerEdge30)
    ['PSSPBSPBSOGOG#__#SBP__GBPGSBOOOOBPGG', 11], // 44 (11.11, donut2)
    ['_GGGS_BBSPSGPGBPBSSP#PGBGBOGOPSOOGOO', 10], // 45 (12.00, trapezoidObs)
    ['PO__PBBP__BBBO__SG#PGPG#SSGSOSGBS#GP', 10], // 46 (10.92, uEdge, breather)
    ['BPBSB#GGSPPSGPP___SPP___#PBGPGSB#BSG', 10], // 47 (12.41, cEdge)
    ['SSBPBOGBBOSGS#__#OGP__OGPBPBPOSPSOGG', 12], // 48 (12.93, donut2)
    ['PG__OGPBBSGP#OOGOGOGSOOOSSBSOPPSPGGG', 10], // 49 (13.15, topNotch33)
    ['_OPSG_PGGSGP#SGSOOOSOPO#BPBBSB_GBPB_', 11], // 50 (13.75, cornerEdge30)
];

// Milestone mechanic onboarding tips (shown only on step 0 of the 3 intro levels).
export const ONBOARDING_TIPS: Readonly<Record<number, { readonly zh: string; readonly en: string }>> = {
    0: {
        zh: '点亮起的箭头，或在果盘上滑动穿串',
        en: 'Tap the glowing arrow or swipe to skewer',
    },
    10: {
        zh: '新果盘：竹签会自动跳过木质缺口！',
        en: 'New: Skewer skips wooden tray cutouts!',
    },
    20: {
        zh: '新机关：木块会挡住竹签，只能串它前面的水果！',
        en: 'New: Wood blocks stop your skewer mid-line!',
    },
};

export const CAMPAIGN: readonly string[] = LEVELS.map(([board]) => board);
export const LEVEL_MIN_STEPS: readonly number[] = LEVELS.map(([, minSteps]) => minSteps);
export const LEVEL_TIPS: readonly string[] = CAMPAIGN.map((_, i) => ONBOARDING_TIPS[i]?.zh ?? '');
export const LEVEL_TIPS_EN: readonly string[] = CAMPAIGN.map((_, i) => ONBOARDING_TIPS[i]?.en ?? '');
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
