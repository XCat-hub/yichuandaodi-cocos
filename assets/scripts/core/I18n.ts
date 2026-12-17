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
    feedbackStepsTarget: (steps: number, minSteps: number) => string;
    btnDaily: string;
    btnMainline: string;
    btnUndo: string;
    btnReset: string;
    btnHint: string;
    adTag: string;
    tipSwipeHint: string;
    tipHintDeadEnd: string;
    tipRescued: string;
    tipAdLoading: string;
    tipAdUnavailable: string;
    tipAdDismissed: string;
    tipBlocked: string;
    tipDailyInfo: (dateKey: string, tags: string) => string;
    tipCampaignSaved: string;
    tipDailySaved: string;
    popCombo: (combo: number) => string;
    popThree: string;
    popWild: string;
    tagWild: string;
    tagShaped: string;
    tagObstacle: string;
    backExitToast: string;

    // Dialogs
    winTitleLast: string;
    winTitle: string;
    winDailyTitle: string;
    winMessage: (level: number, steps: number, best: number) => string;
    winDailyMessage: (steps: number, best: number, streak: number, completed: number) => string;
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

    // Daily overview dialog
    dailyDialogTitle: (dateKey: string) => string;
    dailyDialogClassic: string;
    dailyDialogStatusDone: (best: number, minSteps: number) => string;
    dailyDialogStatusPlaying: (steps: number, minSteps: number) => string;
    dailyDialogStatusOpen: (minSteps: number) => string;
    dailyDialogStats: (streak: number, completed: number) => string;
    dailyDialogContinue: string;

    // Level picker
    pickerTitle: string;
    pickerHintUpgraded: (total: number) => string;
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
    debugDialogTitleDaily: (dateKey: string) => string;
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
    dailyPill: 'Daily',
    clearTray: 'Clear Tray',
    skewer: 'Skewer',
    feedbackNormal: 'Match 3 in a row to pop',
    feedbackStepsTarget: (steps, minSteps) => `Skewers: ${steps}  ·  3★ ≤ ${minSteps}`,
    btnDaily: 'Daily',
    btnMainline: 'Main',
    btnUndo: 'Undo',
    btnReset: 'Reset',
    btnHint: 'Hint',
    adTag: 'AD',
    tipSwipeHint: 'Swipe fruits or tap an edge arrow',
    tipHintDeadEnd: 'No winning route — try Undo',
    tipRescued: 'Rewound to a solvable state!',
    tipAdLoading: 'Loading video ad...',
    tipAdUnavailable: 'Video ad not ready yet, please try again shortly',
    tipAdDismissed: 'Watch the full video to claim your reward',
    tipBlocked: 'Blocked by a wood block',
    tipDailyInfo: (dateKey, tags) => (tags ? `Daily · ${dateKey} · ${tags}` : `Daily Challenge · ${dateKey}`),
    tipCampaignSaved: 'Campaign progress saved',
    tipDailySaved: 'Daily progress saved',
    popCombo: (combo) => `${combo}x COMBO!`,
    popThree: 'POP +3',
    popWild: '★ WILD +3!',
    tagWild: 'Wild',
    tagShaped: 'Shaped',
    tagObstacle: 'Blocks',
    backExitToast: 'Press Back again to exit',

    winTitleLast: 'All Levels Cleared!',
    winTitle: 'Tray Cleared!',
    winDailyTitle: 'Daily Cleared!',
    winMessage: (level, steps, best) =>
        best < steps ? `Level ${level}  ·  ${steps} skewers (Best: ${best})` : `Level ${level}  ·  ${steps} skewers`,
    winDailyMessage: (steps, best, streak, completed) =>
        best < steps
            ? `${steps} skewers (Best: ${best})\nStreak: ${streak}d  ·  Total: ${completed}`
            : `Cleared in ${steps} skewers\nStreak: ${streak}d  ·  Total: ${completed}`,
    winStarPerfect: 'Perfect 3★!',
    winStarTarget: (minSteps) => `${minSteps} skewers for 3★`,
    winReplay: 'Replay',
    winSelectLevel: 'Levels',
    winNext: 'Next',
    winDailyBtn: 'Daily',
    winBackCampaign: 'Campaign',

    lossTitleFull: 'Skewer Full!',
    lossTitleClose: 'So Close!',
    lossMessageSimple: 'Undo and try another direction.',
    lossMessageRescue: 'Watch a short video to rewind\nto a solvable state with a hint.',
    lossRestart: 'Restart',
    lossUndo: 'Undo',
    lossWatchAdRescue: '▶ Watch Ad · Rescue',

    helpTitle: 'How to Play',
    helpBody:
        '1. Tap an arrow or swipe to skewer a row or column (skips gaps & cutouts).\n\n' +
        '2. 3 matching fruits pop; Rainbow Starfruit matches any fruit.\n\n' +
        '3. Wood blocks stop your skewer mid-line.\n\n' +
        '4. 7 unpopped fruits lose. Clear in min skewers for 3★.',
    helpGotIt: 'Got It',
    settingsLanguage: 'Language',
    privacyPolicy: 'Privacy Policy',
    privacyOptions: 'Privacy Settings',

    dailyDialogTitle: (dateKey) => `Daily · ${dateKey}`,
    dailyDialogClassic: 'Classic Tray',
    dailyDialogStatusDone: (best, minSteps) => `Cleared · Best ${best} skewers (3★ ≤ ${minSteps})`,
    dailyDialogStatusPlaying: (steps, minSteps) => `In progress · ${steps} used (3★ ≤ ${minSteps})`,
    dailyDialogStatusOpen: (minSteps) => `Not cleared yet · 3★ ≤ ${minSteps} skewers`,
    dailyDialogStats: (streak, completed) => `Streak: ${streak}d  ·  Total: ${completed}`,
    dailyDialogContinue: 'Keep Playing',

    pickerTitle: 'Select Level',
    pickerHintUpgraded: (total) => `${total} levels: Wild Starfruit, Shaped Trays & Wood Blockers!`,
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
    debugDialogTitleDaily: (dateKey) => `Daily ${dateKey} · Winning Routes`,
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
    dailyPill: '每日挑战',
    clearTray: '清空果盘',
    skewer: '竹签',
    feedbackNormal: '连续 3 个相同就消除',
    feedbackStepsTarget: (steps, minSteps) => `已用 ${steps} 签  ·  三星 ≤ ${minSteps} 签`,
    btnDaily: '每日',
    btnMainline: '主线',
    btnUndo: '撤销',
    btnReset: '重来',
    btnHint: '提示',
    adTag: '广告',
    tipSwipeHint: '滑动水果或点击边缘箭头',
    tipHintDeadEnd: '暂无清盘路线，试试撤销',
    tipRescued: '已回到可解状态！',
    tipAdLoading: '正在加载视频广告...',
    tipAdUnavailable: '广告暂未就绪，请稍后再试',
    tipAdDismissed: '完整观看视频即可获得奖励',
    tipBlocked: '木块挡住了去路',
    tipDailyInfo: (dateKey, tags) => (tags ? `今日挑战 · ${dateKey} · ${tags}` : `今日挑战 · ${dateKey}`),
    tipCampaignSaved: '已暂存主线进度',
    tipDailySaved: '已暂存今日进度',
    popCombo: (combo) => `${combo} 连消！`,
    popThree: '消除 +3',
    popWild: '★ 百搭 +3！',
    tagWild: '万能果',
    tagShaped: '异形盘',
    tagObstacle: '挡签木',
    backExitToast: '再按一次返回键退出游戏',

    winTitleLast: '全关卡通关啦！',
    winTitle: '果盘清空啦！',
    winDailyTitle: '今日挑战完成！',
    winMessage: (level, steps, best) =>
        best < steps ? `第 ${level} 关 · 用了 ${steps} 签（最佳 ${best} 签）` : `第 ${level} 关 · 用了 ${steps} 签`,
    winDailyMessage: (steps, best, streak, completed) =>
        best < steps
            ? `用了 ${steps} 签（最佳 ${best} 签）\n连胜 ${streak} 天 · 累计 ${completed} 次`
            : `${steps} 签通关\n连胜 ${streak} 天 · 累计 ${completed} 次`,
    winStarPerfect: '完美三星！',
    winStarTarget: (minSteps) => `${minSteps} 签清盘得三星`,
    winReplay: '再玩本关',
    winSelectLevel: '选择关卡',
    winNext: '下一关',
    winDailyBtn: '每日挑战',
    winBackCampaign: '返回主线',

    lossTitleFull: '竹签装满啦',
    lossTitleClose: '还差一点',
    lossMessageSimple: '撤销换个方向试试吧',
    lossMessageRescue: '看视频回到最近可解状态并提示下一步',
    lossRestart: '重来',
    lossUndo: '撤销一步',
    lossWatchAdRescue: '▶ 看广告救援',

    helpTitle: '怎么玩？',
    helpBody:
        '① 点击边缘箭头或滑动，串起整行/整列（跳过空位与缺口）。\n\n' +
        '② 连续 3 颗相同消除；彩虹星果可百搭任意水果。\n\n' +
        '③ 木块会挡住竹签，只能串其前方水果。\n\n' +
        '④ 装满 7 颗未消除则失败，最少签数清盘得三星。',
    helpGotIt: '知道了',
    settingsLanguage: '语言',
    privacyPolicy: '隐私政策',
    privacyOptions: '隐私设置',

    dailyDialogTitle: (dateKey) => `每日挑战 · ${dateKey}`,
    dailyDialogClassic: '经典果盘',
    dailyDialogStatusDone: (best, minSteps) => `今日已通关 · 最佳 ${best} 签（三星 ≤ ${minSteps} 签）`,
    dailyDialogStatusPlaying: (steps, minSteps) => `进行中 · 已用 ${steps} 签（三星 ≤ ${minSteps} 签）`,
    dailyDialogStatusOpen: (minSteps) => `今日尚未通关 · 三星 ≤ ${minSteps} 签`,
    dailyDialogStats: (streak, completed) => `连胜 ${streak} 天  ·  累计通关 ${completed} 次`,
    dailyDialogContinue: '继续挑战',

    pickerTitle: '选择关卡',
    pickerHintUpgraded: (total) => `新版 ${total} 关上线：新增万能星果、异形果盘与挡签木块！`,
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
    debugDialogTitleDaily: (dateKey) => `每日挑战 ${dateKey} · 通关方式`,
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
