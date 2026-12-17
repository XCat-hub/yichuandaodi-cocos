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
// Each tuple: [board, exactMinSteps]. Verify edits with npm test.
const LEVELS: readonly (readonly [string, number])[] = [
    // ==================== Chapter 1 (Levels 1-10: Classic) ====================
    ['SSSOOOSSSOOOSSSOOOOOOSSSOOOSSSOOOSSS', 6], // 1 (0.27)
    ['PBSOPSPBSOPSPBOBPOSBOBPOSBOBPOSBSOPS', 6], // 2 (0.56)
    ['BPBPOBOPBPOBOPBPOBOSSPBSOSSPBSOSSPOS', 6], // 3 (0.86)
    ['PPPPPPOOOOOOSSSSSSBBBPPPBBBBBBSSOSOO', 7], // 4 (1.45)
    ['PPSPOSPSOPSSOSOPSOPSOPSOOPSPOOOPSPOS', 7], // 5 (1.62)
    ['OSOSSOSSSPPPPPPPPPOOOOOOSSSSSSPPOOOP', 7], // 6 (1.80)
    ['BSOPSOBPOPPOBPOSPOBSOSPBBPOSSBBSOPSB', 7], // 7 (1.99)
    ['PSOOSPPSSSSPPOSSOPPOOOOPPSSSOPPOOOSP', 7], // 8 (2.14)
    ['OOBBBOGGBBBGSSSSSSPSSSPPOOOOOOGPGPGP', 8], // 9 (2.37)
    ['SOOSSOGGBBBGPPPPPPSOSOSOOSSSOOBBBGGG', 7], // 10 (2.66)
    // ==================== Chapter 2 (Levels 11-20: Wild Starfruit) ====================
    ['BSOPSOBPOPPOBPOSPOBSOSPBBPOSSBBSOPSW', 7], // 11 (2.02, full, W:1 #:0 _:0)
    ['SPPSPSSSPPPSOOWOOOSSSPPPSPPSPSOOOOOO', 7], // 12 (2.28, full, W:1 #:0 _:0)
    ['SPPSPSSSSWOOOOOPPPBBBBBBOOBBBOPPSSPS', 7], // 13 (2.45, full, W:1 #:0 _:0)
    ['SOOSSOGGBBBGPPPPPPSOSOSOOSSSOOBWBGGG', 7], // 14 (2.72, full, W:1 #:0 _:0)
    ['SOOSSOGGBBBGPPPPPPSOSOSOOWSSOOBBBGGW', 7], // 15 (3.00, full, W:2 #:0 _:0)
    ['OOOOOOBBPPPBPSPPSSSSSBBWSPPSPSBBBOOW', 7], // 16 (3.34, full, W:2 #:0 _:0)
    ['BBSOSBPPSOSOPPSOSOPBPOSBBPPOSBWBPOSO', 7], // 17 (3.57, full, W:1 #:0 _:0)
    ['OOOOOOSSSSSSGPGGPPBBWBBBOOGGGOSPPSSP', 7], // 18 (3.91, full, W:1 #:0 _:0)
    ['SWSOOOBPPBPBPPPPPPBBBSSSOOOBBBOSSOSO', 7], // 19 (4.16, full, W:1 #:0 _:0)
    ['OPSPSOOOOWPPOPPSPSOSSSSSOPOSPSOSOPOP', 8], // 20 (4.44, full, W:1 #:0 _:0)
    // ==================== Chapter 3 (Levels 21-30: Shaped Trays) ====================
    ['___OOOPBPPBBSSPSPPSSBBBSOOOOOOPSPPSS', 8], // 21 (3.42, terrace33, W:0 #:0 _:3)
    ['PBOSBP_BSSB__POSO__BOOO_PPSOOPPPSOBP', 8], // 22 (3.84, twinNotch, W:0 #:0 _:6)
    ['OOBOBBSBBBSSOPP___OPO___OOSSSOSPSSPP', 7], // 23 (4.48, cTray, W:0 #:0 _:6)
    ['OPBSSSBO__SPBO__SPBP__PSOPPSBPOOPSBS', 7], // 24 (4.67, hBridge, W:0 #:0 _:6)
    ['SPPSPSSS__OOOO__PPBB__PBOOBBBSPPSSPS', 7], // 25 (4.91, hBridge, W:0 #:0 _:6)
    ['__BPPP_PPOPBBOSBSSOPPBPBSOOOSSBBOOOB', 7], // 26 (5.20, bevel33, W:0 #:0 _:3)
    ['POSPOS_OSPO__PBPO__BBPO_SOBPOBPBSPOS', 8], // 27 (5.75, twinNotch, W:0 #:0 _:6)
    ['SP__SPBP__BPBS__SBSSPPBBSSOPBPBPOOSB', 8], // 28 (5.91, uBasket, W:0 #:0 _:6)
    ['PBPPOOSP__SSOB__OOOO__OBBBSPSPSBSOSS', 7], // 29 (6.07, hBridge, W:0 #:0 _:6)
    ['___GGGSSSSSSBBOBOOBPBPPBOGGOGOPOOPOP', 9], // 30 (6.38, terrace33, W:0 #:0 _:3)
    // ==================== Chapter 4 (Levels 31-40: Wood Blockers) ====================
    ['#SSOS#OOSSOSSGOGOSGSOSOOOOOSSSGGS#SG', 9], // 31 (4.74, edge3C, W:0 #:3 _:0)
    ['#SGGO#SSSGOSBSBSOSSOBGOGOOOGOOBOB#OB', 9], // 32 (5.30, edge3C, W:0 #:3 _:0)
    ['#OOSOSSSPSPGGPGOS#OOOOSSBBBOBBBP#SPP', 9], // 33 (5.84, edge3A, W:0 #:3 _:0)
    ['#SGSGSGOBOBBOGOGG#PGGGPPOOPPPPPP#BBB', 9], // 34 (6.19, edge3A, W:0 #:3 _:0)
    ['#SGSSGSGSSBPGPGGB#GPBGBPBBPGSPSS#SSS', 8], // 35 (6.51, edge3A, W:0 #:3 _:0)
    ['#SSSO#OOGSSGGSBGGBBGBOOOGGBBBGBBB#BB', 9], // 36 (6.69, edge3C, W:0 #:3 _:0)
    ['#PPSPGGGSSSBBSBSO#OOPGPPSGSGGGSO#GOO', 9], // 37 (7.06, edge3A, W:0 #:3 _:0)
    ['PP#GGGPPPBSB#PSSBOBGBOBOPGPOO#OGPGGG', 9], // 38 (7.43, edge3B, W:0 #:3 _:0)
    ['#SSSS#SSSOSOOOOOSPBPBPSBGGGGSGGPP#SP', 9], // 39 (7.62, edge3C, W:0 #:3 _:0)
    ['#OSOOSOSBOPPPBBOG#GGPSPPBOOSOBBS#SSS', 8], // 40 (7.89, edge3A, W:0 #:3 _:0)
    // ==================== Chapter 5 (Levels 41-50: Wild + Shaped) ====================
    ['__OSOB_POPSSBOOSOSSBOBPPOPWBP_OBOO__', 8], // 41 (6.57, diagCut, W:1 #:0 _:6)
    ['OOOOOO_PBOB__PBWP__BPSS_OOOOOSBSBPSP', 7], // 42 (7.01, twinNotch, W:1 #:0 _:6)
    ['__GGPS_PPSPGSSSBWBBBSBPSBSGGB_BGSP__', 8], // 43 (7.54, diagCut, W:1 #:0 _:6)
    ['___GBS__BBBS_SPSPSBGBSG_OPWG__OGO___', 8], // 44 (7.86, stepTerrace, W:1 #:0 _:12)
    ['___BOO__SOSP_SBOOBOBPBW_PBPP__SSS___', 9], // 45 (8.09, stepTerrace, W:1 #:0 _:12)
    ['GS__SGSB__OWBS__OBOBOSBSGGGBBSOBBSOS', 8], // 46 (8.39, uBasket, W:1 #:0 _:6)
    ['___WSS__PSPP_GOOBGOSOOG_PPPB__SOB___', 9], // 47 (8.74, stepTerrace, W:1 #:0 _:12)
    ['GPGBPG_BBSS__SPBS__GBBP_PWGGSSSSGPGS', 9], // 48 (9.00, twinNotch, W:1 #:0 _:6)
    ['OPS___OGO___OOO___SPOPPBSSGBPBOGOSWS', 9], // 49 (9.21, lStage, W:1 #:0 _:9)
    ['SGS___BBB___WOO___SBSOGBBGGPGSPPOOGO', 9], // 50 (9.60, lStage, W:1 #:0 _:9)
    // ==================== Chapter 6 (Levels 51-60: Blockers + Shaped) ====================
    ['GP#PPS_OGGS__POPS__PGGS_GGOOOG#GSSO#', 8], // 51 (7.56, notchEdge, W:0 #:3 _:6)
    ['_OBPG_OOOBBB#PSPGSGOGGS#GGBBBG_GOBB_', 9], // 52 (7.99, cornerEdge, W:0 #:2 _:4)
    ['BGPOSSBPSGOSB#__#OPO__BOPSBGBOPGPGGS', 10], // 53 (8.37, donut2, W:0 #:2 _:4)
    ['SO__BBOB__SBSO__OGOB##SOBS#GSGBBBBBB', 8], // 54 (8.68, uBar, W:0 #:3 _:6)
    ['SBSGB#GSSSGGPBP___SBG___#BSBGSGS#GPG', 10], // 55 (9.01, cEdge, W:0 #:3 _:6)
    ['BO__SGPP__SSSG__SS#OOOG#PSGSGSBOB#GO', 10], // 56 (9.32, uEdge, W:0 #:3 _:6)
    ['_GBGG_OOSBPPSS##GBPSOBSSOPPOGG_PBOB_', 9], // 57 (9.60, gate2x2, W:0 #:2 _:4)
    ['__PS__#BOGBBPBOGO#SGGSOSSG#PSBGO__OB', 9], // 58 (10.18, archEdge, W:0 #:3 _:6)
    ['SO#OBP_GGOP__GSPP__GOBP_SGGSOS#OSBP#', 8], // 59 (10.45, notchEdge, W:0 #:3 _:6)
    ['PO__PBBP__BBBO__SG#PGPG#SSGSOSGBS#GP', 10], // 60 (10.92, uEdge, W:0 #:3 _:6)
    // ==================== Chapter 7 (Levels 61-70: Grand Finale: All Mechanics) ====================
    ['PG__WGPBBSGP#OOGOGOGSOOOSSBSOPPSPWGG', 9], // 61 (9.52, topNotch33, W:2 #:1 _:2)
    ['__WB__#OSSBSPGPBS#PBBBPPBG#OGBSP__BO', 9], // 62 (10.04, archEdge27, W:1 #:3 _:6)
    ['GG__GGGSOSSO#PSPOGGGSSPPSPPSPPOWPOGS', 8], // 63 (10.21, topNotch33, W:1 #:1 _:2)
    ['_SGSG_SSGOOBOOSSO#OGGGOBGOWBBSSBOGSG', 9], // 64 (10.64, cornerStop33, W:1 #:1 _:2)
    ['_PPSO_GGOPGP#OOWSPGOBBS#OSGBBB_SGSP_', 9], // 65 (11.05, cornerEdge30, W:1 #:2 _:4)
    ['PP__BSOOSOOP#OPOSPPBSSBBBOBBSSSWBBOS', 9], // 66 (11.30, topNotch33, W:1 #:1 _:2)
    ['_OSBS_GOOBOW#PGPGSPOPBG#OPBBSP_GGSB_', 10], // 67 (11.81, cornerEdge30, W:1 #:2 _:4)
    ['POBPOP_PBBOG_BGOOGOGPOO#BGOGPWBPBBPP', 9], // 68 (12.21, sideNotch33, W:1 #:1 _:2)
    ['_GGGS_BBSPSGPGBWBSSP#PGBGBOWOPSOOGOO', 10], // 69 (12.63, trapezoidObs, W:2 #:1 _:2)
    ['_OPSG_BGGSGP#SGSOOOSOPO#BPBBSB_GPWB_', 11], // 70 (13.04, cornerEdge30, W:1 #:2 _:4)
];

// Milestone mechanic onboarding tips (shown only on step 0 of the 4 intro levels).
export const ONBOARDING_TIPS: Readonly<Record<number, { readonly zh: string; readonly en: string }>> = {
    0: {
        zh: '点亮起的箭头，或在果盘上滑动穿串',
        en: 'Tap the glowing arrow or swipe to skewer',
    },
    10: {
        zh: '新水果：彩虹星果可百搭任意水果三消！',
        en: 'New: Rainbow Starfruit matches any fruit!',
    },
    20: {
        zh: '新果盘：竹签会自动跳过木质缺口！',
        en: 'New: Skewer skips wooden tray cutouts!',
    },
    30: {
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
