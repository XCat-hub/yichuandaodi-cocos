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
    dailyPill: string;
    clearTray: string;
    skewer: string;
    feedbackNormal: string;
    feedbackWarn: string;
    feedbackStepsTarget: (steps: number, minSteps: number) => string;
    btnLevels: string;
    btnUndo: string;
    btnReset: string;
    btnHint: string;
    adTag: string;
    tipDefault: string;
    tipSwipeHint: string;
    tipDaily: (dateKey: string, minSteps: number) => string;
    tipGuide: (moveDesc: string) => string;
    tipLevel1DeadEnd: string;
    tipHintShown: (moveDesc: string) => string;
    tipHintDeadEnd: string;
    tipRescued: (moveDesc: string) => string;
    tipAdLoading: string;
    tipAdUnavailable: string;
    tipAdDismissed: string;
    tipCombo: (combo: number, fruits: number) => string;
    popCombo: (combo: number) => string;
    popThree: string;
    backExitToast: string;

    // Dialogs
    winTitleLast: string;
    winTitle: string;
    winDailyTitle: string;
    winMessage: (level: number, steps: number, best: number, total: number) => string;
    winDailyMessage: (dateKey: string, steps: number, best: number, streak: number, completed: number) => string;
    winStarPerfect: string;
    winStarTarget: (minSteps: number) => string;
    winReplay: string;
    winSelectLevel: string;
    winNext: string;
    winDailyBtn: string;
    winBackCampaign: string;

    lossTitleFull: string;
    lossTitleClose: string;
    lossMessageSimple: string;
    lossMessageRescue: string;
    lossRestart: string;
    lossUndo: string;
    lossWatchAdRescue: string;

    helpTitle: string;
    helpBody: string;
    helpGotIt: string;
    settingsLanguage: string;
    privacyPolicy: string;
    privacyOptions: string;

    // Level picker
    pickerTitle: string;
    pickerHintUpgraded: (total: number) => string;
    pickerHintNormal: string;
    pickerStarRule: string;
    pickerContinue: (level: number) => string;
    pickerProgress: (cleared: number, total: number, unlocked: number) => string;
    pickerProgressStars: (cleared: number, total: number, earnedStars: number, maxStars: number) => string;
    pickerChapterHeader: (chapterNum: number, name: string, earned: number, max: number) => string;
    pickerLockedHint: (prev: number, next: number) => string;
    pickerStatusCurrent: string;
    pickerStatusPaused: string;
    pickerStatusBest: string;
    pickerStatusOpen: string;
    pickerStatusWithBest: (status: string, best: number) => string;
    pickerBestShort: (best: number) => string;
    pickerDailyTitle: (dateKey: string) => string;
    pickerDailySubOpen: (streak: number, completed: number) => string;
    pickerDailySubDone: (best: number, streak: number, completed: number) => string;
    pickerDailyPlay: string;
    pickerDailyReplay: string;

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
    debugDialogTitleDaily: (dateKey: string) => string;
    debugDialogSubtitle: (total: string, minSteps: number, openings: number) => string;
    debugFilterOpening: (moveShort: string, ways: string) => string;
    debugFilterAll: (openings: number) => string;
    debugRandPage: string;
    debugRandRun: string;
    debugWayItem: (idx: string, steps: number) => string;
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
    dailyPill: 'Daily',
    clearTray: 'Clear Tray',
    skewer: 'Skewer',
    feedbackNormal: 'Match 3 in a row to pop',
    feedbackWarn: 'Watch out, almost full!',
    feedbackStepsTarget: (steps, minSteps) => `Skewers: ${steps}  ·  3★ ≤ ${minSteps}`,
    btnLevels: 'Levels',
    btnUndo: 'Undo',
    btnReset: 'Reset',
    btnHint: 'Hint',
    adTag: 'AD',
    tipDefault: 'Tap edge arrows or swipe across the tray',
    tipSwipeHint: 'Swipe across fruits or tap an edge arrow',
    tipDaily: (dateKey, minSteps) => `Daily ${dateKey} · Clear in ${minSteps} skewers for 3★!`,
    tipGuide: (moveDesc) => `Try ${moveDesc}, or pick your own`,
    tipLevel1DeadEnd: 'No winning route left — undo and try another way',
    tipHintShown: (moveDesc) => `Tap the glowing arrow: ${moveDesc}`,
    tipHintDeadEnd: 'No winning route here — try Undo',
    tipRescued: (moveDesc) => `Rescued! Follow the glowing arrow: ${moveDesc}`,
    tipAdLoading: 'Loading video ad...',
    tipAdUnavailable: 'Video ad not ready yet, please try again shortly',
    tipAdDismissed: 'Watch the full video to claim your reward',
    tipCombo: (combo, fruits) => `${combo}x Combo! Cleared ${fruits} fruits`,
    popCombo: (combo) => `${combo}x COMBO!`,
    popThree: 'POP +3',
    backExitToast: 'Press Back again to exit',

    winTitleLast: 'All Levels Cleared!',
    winTitle: 'Tray Cleared!',
    winDailyTitle: 'Daily Cleared!',
    winMessage: (level, steps, best, total) =>
        `Level ${level} cleared in ${steps} skewers (Best: ${best})\nAll ${total} fruits popped!`,
    winDailyMessage: (dateKey, steps, best, streak, completed) =>
        `Daily ${dateKey} cleared in ${steps} skewers (Best: ${best})\nStreak: ${streak}d  ·  Total Daily Clears: ${completed}`,
    winStarPerfect: 'Perfect minimum skewers!',
    winStarTarget: (minSteps) => `Clear in ${minSteps} skewers for 3★`,
    winReplay: 'Replay',
    winSelectLevel: 'Levels',
    winNext: 'Next',
    winDailyBtn: 'Daily',
    winBackCampaign: 'Campaign',

    lossTitleFull: 'Skewer Full!',
    lossTitleClose: 'So Close!',
    lossMessageSimple: 'Undo and try another direction,\nmatching the fruits at the end of the skewer.',
    lossMessageRescue: 'Watch a short video to rewind to a solvable\nstate with a hint, or undo a step.',
    lossRestart: 'Restart',
    lossUndo: 'Undo',
    lossWatchAdRescue: '▶ Watch Ad · Rescue',

    helpTitle: 'How to Play',
    helpBody:
        '1. Tap an arrow or swipe to skewer a whole row or column, skipping gaps.\n\n' +
        '2. 3 matching fruits in a row pop right away; leftovers stay on the skewer.\n\n' +
        '3. If 7 fruits fill the skewer without popping, you lose. Clear in minimum skewers for 3★!',
    helpGotIt: 'Got It',
    settingsLanguage: 'Language',
    privacyPolicy: 'Privacy Policy',
    privacyOptions: 'Privacy Settings',

    pickerTitle: 'Select Level',
    pickerHintUpgraded: (total) => `${total} new levels across 7 chapters! Continue or replay from Lv. 1.`,
    pickerHintNormal: 'Progress is auto-saved when switching levels',
    pickerStarRule: '3★ = min skewers  ·  2★ = +1 skewer  ·  1★ = cleared',
    pickerContinue: (level) => `Continue Level ${level}`,
    pickerProgress: (cleared, total, unlocked) => `Cleared ${cleared} / ${total}  ·  Unlocked Lv. ${unlocked}`,
    pickerProgressStars: (cleared, total, earnedStars, maxStars) =>
        `Cleared ${cleared} / ${total}  ·  ★ ${earnedStars} / ${maxStars}`,
    pickerChapterHeader: (chapterNum, name, earned, max) => `Ch.${chapterNum} ${name}  ·  ★ ${earned} / ${max}`,
    pickerLockedHint: (prev, next) => `Clear Level ${prev} to unlock Level ${next}`,
    pickerStatusCurrent: 'Now',
    pickerStatusPaused: 'Resume',
    pickerStatusBest: 'Best',
    pickerStatusOpen: 'Play',
    pickerStatusWithBest: (status, best) => `${status} · ${best}`,
    pickerBestShort: (best) => `${best} moves`,
    pickerDailyTitle: (dateKey) => `Daily Challenge · ${dateKey}`,
    pickerDailySubOpen: (streak, completed) =>
        completed > 0 ? `New puzzle today!  ·  Streak ${streak}d (${completed} done)` : 'A fresh verified puzzle every day!',
    pickerDailySubDone: (best, streak, completed) => `Cleared (${best})  ·  Streak ${streak}d  ·  Total ${completed}`,
    pickerDailyPlay: 'Play',
    pickerDailyReplay: 'Replay',

    debugComputing: 'Routes: computing...',
    debugCounting: 'Routes: counting...',
    debugCountingBtn: 'Wait...',
    debugPickWay: 'Pick Route',
    debugStopDemo: 'Stop Demo',
    debugDemoProgress: (label, step, total) => `Demo ${label} · Step ${step}/${total}`,
    debugSummaryRemain: (total, rem) => `Total ${total} · Left ${rem}`,
    debugSummaryTotal: (total) => `${total} winning routes`,
    debugDialogTitle: (level) => `Level ${level} · Winning Routes`,
    debugDialogTitleDaily: (dateKey) => `Daily ${dateKey} · Winning Routes`,
    debugDialogSubtitle: (total, minSteps, openings) => `${total} ways · Min ${minSteps} steps · ${openings} openings`,
    debugFilterOpening: (moveShort, ways) => `Start: ${moveShort} (${ways}) ▾`,
    debugFilterAll: (openings) => `Opening: All (${openings}) ▾`,
    debugRandPage: 'Rand Page',
    debugRandRun: 'Rand Play',
    debugWayItem: (idx, steps) => `Route #${idx}  ·  ${steps} steps`,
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
    dailyPill: '每日挑战',
    clearTray: '清空果盘',
    skewer: '竹签',
    feedbackNormal: '连续 3 个相同就消除',
    feedbackWarn: '小心，竹签快满了！',
    feedbackStepsTarget: (steps, minSteps) => `已用 ${steps} 签  ·  三星 ≤ ${minSteps} 签`,
    btnLevels: '选关',
    btnUndo: '撤销',
    btnReset: '重来',
    btnHint: '提示',
    adTag: '广告',
    tipDefault: '点击周围箭头，或在果盘上横滑、竖滑',
    tipSwipeHint: '从水果上滑动，或点击果盘四边的箭头',
    tipDaily: (dateKey, minSteps) => `每日挑战 ${dateKey} · ${minSteps} 签清盘赢三星！`,
    tipGuide: (moveDesc) => `试试${moveDesc}，也可以自己选方向`,
    tipLevel1DeadEnd: '没找到清盘路线，撤销后换个方向试试',
    tipHintShown: (moveDesc) => `点亮起的箭头，${moveDesc}`,
    tipHintDeadEnd: '暂时没找到清盘路线，试试撤销上一步',
    tipRescued: (moveDesc) => `已回到可解状态！点亮起的箭头，${moveDesc}`,
    tipAdLoading: '正在加载视频广告...',
    tipAdUnavailable: '广告暂未就绪，请稍后再试',
    tipAdDismissed: '完整观看视频即可获得奖励',
    tipCombo: (combo, fruits) => `一串 ${combo} 连消！这次消除了 ${fruits} 颗水果`,
    popCombo: (combo) => `${combo} 连消！`,
    popThree: '消除 +3',
    backExitToast: '再按一次返回键退出游戏',

    winTitleLast: '全关卡通关啦！',
    winTitle: '果盘清空啦！',
    winDailyTitle: '今日挑战完成！',
    winMessage: (level, steps, best, total) =>
        `第 ${level} 关用了 ${steps} 签（最佳 ${best} 签），\n消除了 ${total} 颗水果！`,
    winDailyMessage: (dateKey, steps, best, streak, completed) =>
        `每日挑战 ${dateKey} 用了 ${steps} 签（最佳 ${best} 签），\n已连胜 ${streak} 天 · 累计完成 ${completed} 次！`,
    winStarPerfect: '完美最少签数，三星达成！',
    winStarTarget: (minSteps) => `${minSteps} 签清盘即可获得三星`,
    winReplay: '再玩本关',
    winSelectLevel: '选择关卡',
    winNext: '下一关',
    winDailyBtn: '每日挑战',
    winBackCampaign: '返回主线',

    lossTitleFull: '竹签装满啦',
    lossTitleClose: '还差一点',
    lossMessageSimple: '撤销后换个方向试试，\n先把签尾的水果凑成三个。',
    lossMessageRescue: '看视频可回到最近可解状态并提示下一步，\n也可以免费撤销一步或重来。',
    lossRestart: '重来',
    lossUndo: '撤销一步',
    lossWatchAdRescue: '▶ 看广告救援',

    helpTitle: '怎么玩？',
    helpBody:
        '① 点击箭头或滑动，一次串起整行或整列，跳过空位。\n\n' +
        '② 水果依次上签。连续三个相同的立即消除，剩下的留到下一签。\n\n' +
        '③ 竹签装满 7 颗还没消掉就会失败。用最少签数清盘可获三星！',
    helpGotIt: '知道了',
    settingsLanguage: '语言',
    privacyPolicy: '隐私政策',
    privacyOptions: '隐私设置',

    pickerTitle: '选择关卡',
    pickerHintUpgraded: (total) => `新版共 ${total} 关（7 大章节），进度已自动衔接！`,
    pickerHintNormal: '切换关卡会自动保留进度',
    pickerStarRule: '三星：最少签数  ·  两星：多一签  ·  一星：通关',
    pickerContinue: (level) => `继续第 ${level} 关`,
    pickerProgress: (cleared, total, unlocked) => `已通关 ${cleared} / ${total}　·　已解锁至第 ${unlocked} 关`,
    pickerProgressStars: (cleared, total, earnedStars, maxStars) =>
        `已通关 ${cleared} / ${total}　·　★ ${earnedStars} / ${maxStars}`,
    pickerChapterHeader: (chapterNum, name, earned, max) => `第 ${chapterNum} 章 ${name}　·　★ ${earned} / ${max}`,
    pickerLockedHint: (prev, next) => `通关第 ${prev} 关即可解锁第 ${next} 关`,
    pickerStatusCurrent: '当前',
    pickerStatusPaused: '继续',
    pickerStatusBest: '最佳',
    pickerStatusOpen: '挑战',
    pickerStatusWithBest: (status, best) => `${status} · ${best}签`,
    pickerBestShort: (best) => `${best}签`,
    pickerDailyTitle: (dateKey) => `每日挑战 · ${dateKey}`,
    pickerDailySubOpen: (streak, completed) =>
        completed > 0 ? `今日新题等你挑战！ · 连胜 ${streak} 天（累计 ${completed} 次）` : '每天一题精选果盘，通关后也能天天玩！',
    pickerDailySubDone: (best, streak, completed) => `已通关 (${best}签)  ·  连胜 ${streak} 天  ·  累计 ${completed} 次`,
    pickerDailyPlay: '去挑战',
    pickerDailyReplay: '再挑战',

    debugComputing: '通关方式: 计算中...',
    debugCounting: '通关方式: 统计中...',
    debugCountingBtn: '统计中',
    debugPickWay: '选择方式',
    debugStopDemo: '停止演示',
    debugDemoProgress: (label, step, total) => `演示方式 ${label} · 步骤 ${step}/${total}`,
    debugSummaryRemain: (total, rem) => `本关 ${total} 种 · 当前剩 ${rem} 种`,
    debugSummaryTotal: (total) => `本关共 ${total} 种通关方式`,
    debugDialogTitle: (level) => `第 ${level} 关 · 通关方式选择`,
    debugDialogTitleDaily: (dateKey) => `每日挑战 ${dateKey} · 通关方式`,
    debugDialogSubtitle: (total, minSteps, openings) => `共 ${total} 种完成方式 · 最少 ${minSteps} 步 · ${openings} 个可通关开局`,
    debugFilterOpening: (moveShort, ways) => `开局: ${moveShort} (${ways}种) ▾`,
    debugFilterAll: (openings) => `开局筛选: 全部 (${openings}个) ▾`,
    debugRandPage: '随机换页',
    debugRandRun: '随机执行',
    debugWayItem: (idx, steps) => `方式 #${idx}  ·  ${steps} 步`,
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
