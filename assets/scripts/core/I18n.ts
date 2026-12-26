export type Lang = 'en' | 'zh';

/**
 * Detect preferred UI language from a BCP-47/Cocos language code.
 * Defaults to English ('en') for Google Play global release; selects Chinese ('zh') for zh-* locales.
 */
export function detectSystemLang(code?: string | null): Lang {
    const raw = (
        code ||
        (typeof navigator !== 'undefined' && (navigator.language || (navigator.languages && navigator.languages[0]))) ||
        ''
    )
        .toLowerCase()
        .trim();
    return raw.startsWith('zh') ? 'zh' : 'en';
}

export function isValidLang(value: unknown): value is Lang {
    return value === 'en' || value === 'zh';
}

export interface I18nStrings {
    appName: string;
    levelPill: (n: number) => string;
    clearTray: string;
    skewer: string;
    feedbackNormal: string;
    feedbackStepsTarget: (steps: number, minSteps: number) => string;
    btnLevels: string;
    btnUndo: string;
    btnReset: string;
    btnHint: string;
    tipSwipeHint: string;
    tipHintDeadEnd: string;
    tipRescued: string;
    tipAdLoading: string;
    tipAdUnavailable: string;
    tipAdDismissed: string;
    tipBlocked: string;
    popCombo: (combo: number) => string;
    popThree: string;
    backExitToast: string;

    // Dialogs
    winTitleLast: string;
    winTitle: string;
    winMessage: (level: number, steps: number, best: number) => string;
    winStarPerfect: string;
    winStarTarget: (minSteps: number) => string;
    winReplay: string;
    winSelectLevel: string;
    winNext: string;

    lossTitleFull: string;
    lossTitleClose: string;
    lossMessageSimple: string;
    lossMessageRescue: string;
    lossRestart: string;
    lossUndo: string;
    lossWatchAdRescue: string;

    hintConfirmTitle: string;
    hintConfirmMessage: string;
    hintConfirmWatchAd: string;
    hintConfirmCancel: string;

    undoConfirmTitle: string;
    undoConfirmMessage: (count: number) => string;
    undoConfirmWatchAd: (count: number) => string;
    tipUndoUnlocked: (count: number) => string;

    helpTitle: string;
    helpBody: string;
    helpGotIt: string;
    settingsLanguage: string;
    privacyPolicy: string;
    privacyOptions: string;

    // Monetization (Pro / Premium bundle backed by remove_ads SKU, restore, ad fallback)
    settingsRemoveAds: string;
    settingsProActive: string;
    settingsProShort: string;
    settingsRestorePurchases: string;
    proTitle: string;
    proSubtitle: string;
    proBenefitNoAdsTitle: string;
    proBenefitNoAdsDesc: string;
    proBenefitLevelsTitle: string;
    proBenefitLevelsDesc: (total: number) => string;
    proBuyButton: string;
    proOwnedBadge: string;
    proCancel: string;
    lossRescueFree: string;
    tipAdFallbackGranted: string;
    tipPurchaseSuccess: string;
    tipPurchaseRestored: string;
    tipNothingToRestore: string;
    tipPurchaseCancelled: string;
    tipPurchasePending: string;
    tipPurchaseFailed: string;
    tipStoreUnavailable: string;

    // Level picker
    pickerTitle: string;
    pickerHintUpgraded: (total: number) => string;
    pickerProBanner: string;
    pickerLockedProHint: (prev: number) => string;
    pickerContinue: (level: number) => string;
    pickerChaseThreeStar: (level: number) => string;
    pickerAllPerfect: (stars: number, level: number) => string;
    pickerProgressStars: (cleared: number, total: number, earnedStars: number, maxStars: number) => string;
    pickerChapterHeader: (chapterNum: number, name: string, earned: number, max: number) => string;
    pickerLockedHint: (prev: number) => string;
    pickerStatusCurrent: string;
    pickerStatusPaused: string;
    pickerStatusOpen: string;
    pickerStatusWithBest: (status: string, best: number) => string;
    pickerBestShort: (best: number) => string;

    // Debug UI
    debugComputing: string;
    debugCounting: string;
    debugCountingBtn: string;
    debugPickWay: string;
    debugStopDemo: string;
    debugDemoProgress: (label: string, step: number, total: number) => string;
    debugSummaryRemain: (total: string, rem: string) => string;
    debugSummaryTotal: (total: string) => string;
    debugDialogTitle: (level: number) => string;
    debugDialogSubtitle: (total: string, minSteps: number, openings: number) => string;
    debugFilterOpening: (moveShort: string, ways: string) => string;
    debugFilterAll: (openings: number) => string;
    debugRandPage: string;
    debugRandRun: string;
    debugWayItem: (idx: string, steps: number, stars?: number) => string;
    debugRunThis: string;
    debugFirstPage: string;
    debugPrevPage: string;
    debugNextPage: string;
    debugLastPage: string;
    debugPageIndicator: (cur: string, total: string) => string;
    debugClose: string;
    debugRunningTip: (label: string, step: number, total: number, moveDesc: string) => string;
}

const EN: I18nStrings = {
    appName: 'Fruit Skewer',
    levelPill: (n) => `Lv. ${n}`,
    clearTray: 'Clear Tray',
    skewer: 'Skewer',
    feedbackNormal: 'Match 3 in a row to pop',
    feedbackStepsTarget: (steps, minSteps) => `Skewers: ${steps}  ·  3★ ≤ ${minSteps}`,
    btnLevels: 'Levels',
    btnUndo: 'Undo',
    btnReset: 'Reset',
    btnHint: 'Hint',
    tipSwipeHint: 'Swipe fruits or tap an edge arrow',
    tipHintDeadEnd: 'No winning route — try Undo',
    tipRescued: 'Rewound to a solvable state!',
    tipAdLoading: 'Loading video ad...',
    tipAdUnavailable: 'Video ad not ready yet, please try again shortly',
    tipAdDismissed: 'Watch the full video to claim your reward',
    tipBlocked: 'Blocked by a wood block',
    popCombo: (combo) => `${combo}x COMBO!`,
    popThree: 'POP +3',
    backExitToast: 'Press Back again to exit',

    winTitleLast: 'All Levels Cleared!',
    winTitle: 'Tray Cleared!',
    winMessage: (level, steps, best) =>
        best < steps ? `Level ${level}  ·  ${steps} skewers (Best: ${best})` : `Level ${level}  ·  ${steps} skewers`,
    winStarPerfect: 'Perfect 3★!',
    winStarTarget: (minSteps) => `${minSteps} skewers for 3★`,
    winReplay: 'Replay',
    winSelectLevel: 'Levels',
    winNext: 'Next',

    lossTitleFull: 'Skewer Full!',
    lossTitleClose: 'So Close!',
    lossMessageSimple: 'Undo and try another direction.',
    lossMessageRescue: 'Watch a short video to rewind\nto a solvable state with a hint.',
    lossRestart: 'Restart',
    lossUndo: 'Undo',
    lossWatchAdRescue: 'Watch Ad · Rescue',

    hintConfirmTitle: 'Get a Hint',
    hintConfirmMessage: 'Watch a short video to reveal\nthe next winning move.',
    hintConfirmWatchAd: 'Watch Ad · Hint',
    hintConfirmCancel: 'Cancel',

    undoConfirmTitle: 'Unlock Undos',
    undoConfirmMessage: (count) => `Free undos used up for this round.\nWatch a short video to unlock ${count} undos.`,
    undoConfirmWatchAd: (count) => `Watch Ad · +${count} Undos`,
    tipUndoUnlocked: (count) => `Unlocked ${count} undos!`,

    helpTitle: 'How to Play',
    helpBody:
        '1. Tap an arrow or swipe to skewer a row or column (skips gaps & cutouts).\n\n' +
        '2. 3 matching fruits in a row pop automatically.\n\n' +
        '3. Wood blocks stop your skewer mid-line.\n\n' +
        '4. 7 unpopped fruits lose. Clear in min skewers for 3★.',
    helpGotIt: 'Got It',
    settingsLanguage: 'Language',
    privacyPolicy: 'Privacy Policy',
    privacyOptions: 'Privacy Settings',

    settingsRemoveAds: 'Upgrade to Pro',
    settingsProActive: 'Pro Active',
    settingsProShort: 'Go Pro',
    settingsRestorePurchases: 'Restore Purchases',
    proTitle: 'Fruit Skewer Pro',
    proSubtitle: 'One-time purchase · Yours forever',
    proBenefitNoAdsTitle: 'Remove All Ads',
    proBenefitNoAdsDesc: 'No banners, interstitials, or video ads — hints, undos & rescues are free.',
    proBenefitLevelsTitle: 'Unlock All Levels',
    proBenefitLevelsDesc: (total) => `Play all ${total} levels anytime, in any order.`,
    proBuyButton: 'Unlock Pro',
    proOwnedBadge: 'Pro Unlocked — Thank you!',
    proCancel: 'Not Now',
    lossRescueFree: 'Rescue',
    tipAdFallbackGranted: 'Ad unavailable, reward granted anyway',
    tipPurchaseSuccess: 'Welcome to Pro! Ads removed & all levels unlocked.',
    tipPurchaseRestored: 'Pro restored! Ads removed & all levels unlocked.',
    tipNothingToRestore: 'No purchase found to restore',
    tipPurchaseCancelled: 'Purchase cancelled',
    tipPurchasePending: 'Purchase pending approval',
    tipPurchaseFailed: 'Purchase failed, please try again',
    tipStoreUnavailable: 'Store unavailable, please check your connection',

    pickerTitle: 'Select Level',
    pickerHintUpgraded: (total) => `${total} levels: Shaped Trays & Wood Blockers!`,
    pickerProBanner: 'Go Pro: No Ads + All Levels',
    pickerLockedProHint: (prev) => `Clear Lv. ${prev} or Go Pro to unlock`,
    pickerContinue: (level) => `Continue Level ${level}`,
    pickerChaseThreeStar: (level) => `Chase 3★ · Level ${level}`,
    pickerAllPerfect: (stars, level) => `All Clear ★ ${stars} · Replay Lv. ${level}`,
    pickerProgressStars: (cleared, total, earnedStars, maxStars) =>
        `Cleared ${cleared} / ${total}  ·  ★ ${earnedStars} / ${maxStars}`,
    pickerChapterHeader: (chapterNum, name, earned, max) => `Ch.${chapterNum} ${name}  ·  ★ ${earned} / ${max}`,
    pickerLockedHint: (prev) => `Clear Lv. ${prev} to unlock`,
    pickerStatusCurrent: 'Now',
    pickerStatusPaused: 'Resume',
    pickerStatusOpen: 'Play',
    pickerStatusWithBest: (status, best) => `${status} · ${best}`,
    pickerBestShort: (best) => `${best} moves`,

    debugComputing: 'Routes: computing...',
    debugCounting: 'Routes: counting...',
    debugCountingBtn: 'Wait...',
    debugPickWay: 'Pick Route',
    debugStopDemo: 'Stop Demo',
    debugDemoProgress: (label, step, total) => `Demo ${label} · Step ${step}/${total}`,
    debugSummaryRemain: (total, rem) => `Total ${total} · Left ${rem}`,
    debugSummaryTotal: (total) => `${total} winning routes`,
    debugDialogTitle: (level) => `Level ${level} · Winning Routes`,
    debugDialogSubtitle: (total, minSteps, openings) => `${total} ways · Min ${minSteps} steps · ${openings} openings`,
    debugFilterOpening: (moveShort, ways) => `Start: ${moveShort} (${ways}) ▾`,
    debugFilterAll: (openings) => `Opening: All (${openings}) ▾`,
    debugRandPage: 'Rand Page',
    debugRandRun: 'Rand Play',
    debugWayItem: (idx, steps, stars) =>
        stars === 3
            ? `Route #${idx}  ·  ${steps} steps  ·  3★ Best`
            : stars
              ? `Route #${idx}  ·  ${steps} steps  ·  ${stars}★`
              : `Route #${idx}  ·  ${steps} steps`,
    debugRunThis: 'Play ▶',
    debugFirstPage: 'First',
    debugPrevPage: '◀ Prev',
    debugNextPage: 'Next ▶',
    debugLastPage: 'Last',
    debugPageIndicator: (cur, total) => `Page ${cur} / ${total}`,
    debugClose: 'Close',
    debugRunningTip: (label, step, total, moveDesc) => `[DEBUG] Route ${label} (${step}/${total}): ${moveDesc}`,
};

const ZH: I18nStrings = {
    appName: '一串到底',
    levelPill: (n) => `第 ${n} 关`,
    clearTray: '清空果盘',
    skewer: '竹签',
    feedbackNormal: '连续 3 个相同就消除',
    feedbackStepsTarget: (steps, minSteps) => `已用 ${steps} 签  ·  三星 ≤ ${minSteps} 签`,
    btnLevels: '选关',
    btnUndo: '撤销',
    btnReset: '重来',
    btnHint: '提示',
    tipSwipeHint: '滑动水果或点击边缘箭头',
    tipHintDeadEnd: '暂无清盘路线，试试撤销',
    tipRescued: '已回到可解状态！',
    tipAdLoading: '正在加载视频广告...',
    tipAdUnavailable: '广告暂未就绪，请稍后再试',
    tipAdDismissed: '完整观看视频即可获得奖励',
    tipBlocked: '木块挡住了去路',
    popCombo: (combo) => `${combo} 连消！`,
    popThree: '消除 +3',
    backExitToast: '再按一次返回键退出游戏',

    winTitleLast: '全关卡通关啦！',
    winTitle: '果盘清空啦！',
    winMessage: (level, steps, best) =>
        best < steps ? `第 ${level} 关 · 用了 ${steps} 签（最佳 ${best} 签）` : `第 ${level} 关 · 用了 ${steps} 签`,
    winStarPerfect: '完美三星！',
    winStarTarget: (minSteps) => `${minSteps} 签清盘得三星`,
    winReplay: '再玩本关',
    winSelectLevel: '选择关卡',
    winNext: '下一关',

    lossTitleFull: '竹签装满啦',
    lossTitleClose: '还差一点',
    lossMessageSimple: '撤销换个方向试试吧',
    lossMessageRescue: '看视频回到最近可解状态并提示下一步',
    lossRestart: '重来',
    lossUndo: '撤销一步',
    lossWatchAdRescue: '看广告救援',

    hintConfirmTitle: '获取提示',
    hintConfirmMessage: '观看短视频，获得下一步清盘指引',
    hintConfirmWatchAd: '看广告获取提示',
    hintConfirmCancel: '取消',

    undoConfirmTitle: '解锁撤销',
    undoConfirmMessage: (count) => `本局免费撤销已用完\n观看短视频可解锁 ${count} 次撤销`,
    undoConfirmWatchAd: (count) => `看广告 +${count} 次撤销`,
    tipUndoUnlocked: (count) => `已解锁 ${count} 次撤销`,

    helpTitle: '怎么玩？',
    helpBody:
        '① 点击边缘箭头或滑动，串起整行/整列（跳过空位与缺口）。\n\n' +
        '② 连续 3 颗相同水果自动消除。\n\n' +
        '③ 木块会挡住竹签，只能串其前方水果。\n\n' +
        '④ 装满 7 颗未消除则失败，最少签数清盘得三星。',
    helpGotIt: '知道了',
    settingsLanguage: '语言',
    privacyPolicy: '隐私政策',
    privacyOptions: '隐私设置',

    settingsRemoveAds: '升级 Pro',
    settingsProActive: 'Pro 已开通',
    settingsProShort: '升级 Pro',
    settingsRestorePurchases: '恢复购买',
    proTitle: '一串到底 Pro',
    proSubtitle: '一次购买 · 永久享有',
    proBenefitNoAdsTitle: '去除全部广告',
    proBenefitNoAdsDesc: '无横幅、无插屏、免视频广告，提示/撤销/救援直接用。',
    proBenefitLevelsTitle: '解锁全部关卡',
    proBenefitLevelsDesc: (total) => `畅玩全部 ${total} 关，随时自由选关。`,
    proBuyButton: '解锁 Pro',
    proOwnedBadge: '已开通 Pro，感谢支持！',
    proCancel: '暂不',
    lossRescueFree: '救援',
    tipAdFallbackGranted: '广告暂不可用，已直接发放奖励',
    tipPurchaseSuccess: '已开通 Pro！广告已去除，全部关卡已解锁',
    tipPurchaseRestored: '已恢复 Pro！广告已去除，全部关卡已解锁',
    tipNothingToRestore: '没有可恢复的购买',
    tipPurchaseCancelled: '已取消购买',
    tipPurchasePending: '购买待确认',
    tipPurchaseFailed: '购买失败，请稍后重试',
    tipStoreUnavailable: '商店暂不可用，请检查网络',

    pickerTitle: '选择关卡',
    pickerHintUpgraded: (total) => `新版 ${total} 关上线：新增异形果盘与挡签木块！`,
    pickerProBanner: '升级 Pro：去广告 + 解锁全关卡',
    pickerLockedProHint: (prev) => `通关第 ${prev} 关或升级 Pro 解锁`,
    pickerContinue: (level) => `继续第 ${level} 关`,
    pickerChaseThreeStar: (level) => `冲击第 ${level} 关三星`,
    pickerAllPerfect: (stars, level) => `完美全三星 ★ ${stars} · 重玩第 ${level} 关`,
    pickerProgressStars: (cleared, total, earnedStars, maxStars) =>
        `已通关 ${cleared} / ${total}　·　★ ${earnedStars} / ${maxStars}`,
    pickerChapterHeader: (chapterNum, name, earned, max) => `第 ${chapterNum} 章 ${name}　·　★ ${earned} / ${max}`,
    pickerLockedHint: (prev) => `通关第 ${prev} 关解锁`,
    pickerStatusCurrent: '当前',
    pickerStatusPaused: '继续',
    pickerStatusOpen: '挑战',
    pickerStatusWithBest: (status, best) => `${status} · ${best}签`,
    pickerBestShort: (best) => `${best}签`,

    debugComputing: '通关方式: 计算中...',
    debugCounting: '通关方式: 统计中...',
    debugCountingBtn: '统计中',
    debugPickWay: '选择方式',
    debugStopDemo: '停止演示',
    debugDemoProgress: (label, step, total) => `演示方式 ${label} · 步骤 ${step}/${total}`,
    debugSummaryRemain: (total, rem) => `本关 ${total} 种 · 当前剩 ${rem} 种`,
    debugSummaryTotal: (total) => `本关共 ${total} 种通关方式`,
    debugDialogTitle: (level) => `第 ${level} 关 · 通关方式选择`,
    debugDialogSubtitle: (total, minSteps, openings) => `共 ${total} 种完成方式 · 最少 ${minSteps} 步 · ${openings} 个可通关开局`,
    debugFilterOpening: (moveShort, ways) => `开局: ${moveShort} (${ways}种) ▾`,
    debugFilterAll: (openings) => `开局筛选: 全部 (${openings}个) ▾`,
    debugRandPage: '随机换页',
    debugRandRun: '随机执行',
    debugWayItem: (idx, steps, stars) =>
        stars === 3
            ? `方式 #${idx}  ·  ${steps} 步  ·  3★ 最佳`
            : stars
              ? `方式 #${idx}  ·  ${steps} 步  ·  ${stars}★`
              : `方式 #${idx}  ·  ${steps} 步`,
    debugRunThis: '按此完成 ▶',
    debugFirstPage: '首页',
    debugPrevPage: '◀ 上页',
    debugNextPage: '下页 ▶',
    debugLastPage: '末页',
    debugPageIndicator: (cur, total) => `${cur} / ${total} 页`,
    debugClose: '关闭',
    debugRunningTip: (label, step, total, moveDesc) => `[DEBUG] 方式 ${label} (${step}/${total})：${moveDesc}`,
};

const DICT: Record<Lang, I18nStrings> = { en: EN, zh: ZH };

export function getStrings(lang: Lang): I18nStrings {
    return DICT[lang] ?? EN;
}
