import { computeStars } from './Campaign';
import type { StarRating } from './Campaign';

export interface DailyPoolEntry {
    readonly board: string;
    readonly minSteps: number;
}

export interface DailyChallengeInfo {
    readonly dateKey: string;
    readonly poolIndex: number;
    readonly board: string;
    readonly minSteps: number;
}

// 60 validated boards disjoint from the 70-level main campaign (scores ~3.1 to ~10.3).
export const DAILY_POOL: readonly DailyPoolEntry[] = [
    { board: 'OSPOBPSSPOBPSSOOBPOSPBBPSSOBBPOSOBBP', minSteps: 7 }, // #1 (3.09)
    { board: 'OPPSOPBBBSOPBPPSOSBBBSOSOPPSOPOBBSOS', minSteps: 8 }, // #2 (3.32)
    { board: 'PPPSSSBBOOBOOOOOOOBSBBSSPPPSSSBBBPPP', minSteps: 7 }, // #3 (3.63)
    { board: 'SPBSOBSSOSOPSSOSOPPPBBOPPSOBOBPPBBOB', minSteps: 7 }, // #4 (3.80)
    { board: 'PBOSBSBBSSBSBPOSOSBBOOOPPPSOOPPPSOBP', minSteps: 7 }, // #5 (3.89)
    { board: 'OSSOPOOOSOPOOOSSPPPSPSSPPSPOSOPOPSSP', minSteps: 7 }, // #6 (3.95)
    { board: 'SSSOOOBPPBPBPPPPPPBBBSSSOOOBBBOSSOSO', minSteps: 7 }, // #7 (4.04)
    { board: 'BPPPBBSSOOSOBOOOBBPSSSPPOBBOOBPPPSSS', minSteps: 7 }, // #8 (4.10)
    { board: 'OBSOSPOBSSSPBBPOPOOBPOSOBBPSPOBBSSPP', minSteps: 7 }, // #9 (4.23)
    { board: 'BPOSPBSPSSPBSOSBOPBPSBOPSOOBOPBOOSPB', minSteps: 7 }, // #10 (4.33)
    { board: 'OSSOPPPSSOPSOSPOOSPSPOOPPSSOOSOSPOPP', minSteps: 8 }, // #11 (4.46)
    { board: 'POBPBOPOSSBOPPSPBOSPBSBOSPSPBOSOBSBO', minSteps: 8 }, // #12 (4.58)
    { board: 'POOPPOOOOOOOSSSSSSSPPPSSBBBBBBBPBPBP', minSteps: 8 }, // #13 (4.60)
    { board: 'OOBOBBSBBBSSBPPPBBOPOOPPOOSSSOSPSSPP', minSteps: 8 }, // #14 (4.69)
    { board: 'SSOPOOSSOBPOBSOBOOSBPPPSBBPBPSBBPPOS', minSteps: 8 }, // #15 (4.76)
    { board: 'PPPSSSSSPPPSOOPPPOBBSSBSBOBBOOOBOBOB', minSteps: 8 }, // #16 (4.94)
    { board: 'SBBGPOSSBGPGSBOOPOSSBOPGSSOGPOSBOOPG', minSteps: 8 }, // #17 (5.08)
    { board: 'OPOPPOPSSPSOPPOSPOOSSSPOPPOSSOOSSPSO', minSteps: 8 }, // #18 (5.17)
    { board: 'PPBOOSPOBOBSPOBOOBPPSSBSPOSSOBPPSSBB', minSteps: 8 }, // #19 (5.26)
    { board: 'BOBOBOPPPGGGOOOSSSPOOOPPGGSGSSBBSSSB', minSteps: 8 }, // #20 (5.40)
    { board: 'SPPSPSPPOSOOOPPSOPSOPSSSPOOSOOPOSSPO', minSteps: 8 }, // #21 (5.58)
    { board: 'GGBSSPOOBSSPGGOBSPOOOBPSGGBSPSOOOBPS', minSteps: 8 }, // #22 (5.64)
    { board: 'OSOSOSSSBSBBSSSPPPPPBBBPOPPOPOBBOOOB', minSteps: 7 }, // #23 (5.78)
    { board: 'GPOOPSGGSSPBOGSSPSOGOSBBGPSOBBOPOOBS', minSteps: 8 }, // #24 (5.85)
    { board: 'PSPPSSSSOOOSSPPPSSBOOOBBBOBOOBPPBBPB', minSteps: 7 }, // #25 (5.91)
    { board: 'OOPPOPSOOSSOSSSBBBBBBPPPSPPPSSOBBOBO', minSteps: 7 }, // #26 (6.05)
    { board: 'SSSBBBBBPBPPSSOOSOPOOOPPOBOBOBPPPSSS', minSteps: 8 }, // #27 (6.12)
    { board: 'SSOOSSBBBOSSOOGPSPBBSPGPGOBPGPOOGOGS', minSteps: 8 }, // #28 (6.22)
    { board: 'SBSBBSSOOSOSBOBOBOPBBBPPPOOOPPPPPSSS', minSteps: 8 }, // #29 (6.32)
    { board: 'BSSSGGSSSOOOOBOPPGSBPOSSGBBBGGPPOOOP', minSteps: 8 }, // #30 (6.41)
    { board: 'BSSBSBPOOOPPOOOSSSBPBPBPOOBBBOSPPSSP', minSteps: 8 }, // #31 (6.48)
    { board: 'OPBSOOSSOSBBPSPPSBOSOPBBOPBPBBPPOSSO', minSteps: 9 }, // #32 (6.57)
    { board: 'OSSSOGOSGSOOBPGSPGBPSBPGOPGBPOBSSBOO', minSteps: 8 }, // #33 (6.71)
    { board: 'OSSPSSPOSOPSPSPOPPOOOSPOSOPOPSSOPOSP', minSteps: 8 }, // #34 (6.85)
    { board: 'OGOBSOPBOBGOPGSBSOPGSPGSOBOPGSOBSPSS', minSteps: 8 }, // #35 (6.93)
    { board: 'POBBOPSOBOOPPSPOSBSSPBSBPSPOOBSOBBSP', minSteps: 8 }, // #36 (7.10)
    { board: 'POPPSPSPOSOPSSOOPSSSOPPPOOSSSOPSOOOP', minSteps: 8 }, // #37 (7.19)
    { board: 'PPSPBSBPBBSSSPOSBSOPBOBSSPPBOOOPOBOO', minSteps: 9 }, // #38 (7.27)
    { board: 'PBOOSBSSSSSSPBOPSOBBOPPPOSBPBPOOBOPB', minSteps: 8 }, // #39 (7.33)
    { board: 'PPSOPBPOBOPBPPBOPSBOSSOSBPSSOSBOBSOB', minSteps: 8 }, // #40 (7.38)
    { board: 'SSSBBBSBSBSBOOOOOOOPOPOPBSSBSBPPPPPP', minSteps: 8 }, // #41 (7.52)
    { board: 'GBOSSOBOGSPOBBGSSOBOOSSPGBOSPPGOGSPP', minSteps: 9 }, // #42 (7.66)
    { board: 'OPPSPOBGPSGSBPPSOGBGBSSOOOBSSGOGBSOO', minSteps: 9 }, // #43 (7.81)
    { board: 'OPOSSSSPSPSPPSOOPOSOPPOOSOOPPPOPOSSS', minSteps: 8 }, // #44 (7.86)
    { board: 'PBOSOOPPPBBPSSBSBPPPBPBBOOSSSOBOSSOO', minSteps: 8 }, // #45 (8.07)
    { board: 'PPBOPOSOPBSOBPBPSSBOBOSSOOBOPSBPSBPS', minSteps: 8 }, // #46 (8.26)
    { board: 'SPSSPOBPPSSOOOPBSBSBSBPPOBBBOOSBPOPO', minSteps: 7 }, // #47 (8.39)
    { board: 'POOOPPSSSSSSBBOOBOPPBPBBPSPPSSOBOBOB', minSteps: 8 }, // #48 (8.52)
    { board: 'SSSOSOPOPOPOBBOSPPBBSBPBOBSPSPPBBOSO', minSteps: 9 }, // #49 (8.74)
    { board: 'SSOOPPSBBOPBSOOOBPOPBBPSOSSBOPBPPBSS', minSteps: 8 }, // #50 (8.85)
    { board: 'PBOBBSPPSBPSPPSOPOSOOOSBSBBOOSPPBBSO', minSteps: 9 }, // #51 (8.96)
    { board: 'BOPPOOBGGOGOBPSGPSBPSSGSBOSSGOBOSSPO', minSteps: 8 }, // #52 (9.08)
    { board: 'BOSPOOBPPSSBPBOPBBPPSSOSPPOOOSOSBBBS', minSteps: 9 }, // #53 (9.34)
    { board: 'OSOBBBOSBSPSBPBSOSOSBOSBPPPPPPOPBOSO', minSteps: 9 }, // #54 (9.41)
    { board: 'OPPSSSOBPSPBOBPBBBSOPOBOSBPBSOSOPSOP', minSteps: 8 }, // #55 (9.52)
    { board: 'BPOOOBOBPSPBPPOOOBPSSSSSOPBBSOPSBBPS', minSteps: 9 }, // #56 (9.76)
    { board: 'SBBPBPSPBPOOSOSPBOOOPSBBOPSSSPOBOSBP', minSteps: 9 }, // #57 (9.90)
    { board: 'OBPBSSBBBPOPSBPBSSOOOPOSOBSOPOSPBPPS', minSteps: 9 }, // #58 (10.14)
    { board: 'PBSBSBSPSBOOBOOPPBSSOOPOPBOOSPBBSSPP', minSteps: 9 }, // #59 (10.27)
    { board: 'OBPOOSOBOOPBOBOPSBBSSSSPPPSPBPOPBSBS', minSteps: 9 }, // #60 (10.31)
];

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const EPOCH_UTC_MS = Date.UTC(2026, 0, 1);
const MS_PER_DAY = 86_400_000;
// Coprime to 60 so every 60 consecutive days covers the entire pool with zero repeats.
const POOL_STRIDE = 23;
const POOL_OFFSET = 11;

export function formatDateKey(year: number, month: number, day: number): string {
    const m = (month < 10 ? '0' : '') + month;
    const d = (day < 10 ? '0' : '') + day;
    return `${year}-${m}-${d}`;
}

export function getTodayDateKey(now: Date = new Date()): string {
    return formatDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function isValidDateKey(value: unknown): value is string {
    if (typeof value !== 'string') return false;
    const match = DATE_KEY_RE.exec(value);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const check = new Date(Date.UTC(year, month - 1, day));
    return (
        check.getUTCFullYear() === year &&
        check.getUTCMonth() === month - 1 &&
        check.getUTCDate() === day
    );
}

export function dateKeyToDayIndex(dateKey: string): number {
    if (!isValidDateKey(dateKey)) {
        throw RangeError('Invalid daily date key: ' + dateKey);
    }
    const [year, month, day] = dateKey.split('-').map(Number);
    return Math.round((Date.UTC(year, month - 1, day) - EPOCH_UTC_MS) / MS_PER_DAY);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
    const dayIdx = dateKeyToDayIndex(dateKey) + deltaDays;
    const d = new Date(EPOCH_UTC_MS + dayIdx * MS_PER_DAY);
    return formatDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function getDailyChallenge(dateKey: string): DailyChallengeInfo {
    const dayIdx = dateKeyToDayIndex(dateKey);
    const len = DAILY_POOL.length;
    const poolIndex = (((dayIdx * POOL_STRIDE + POOL_OFFSET) % len) + len) % len;
    const entry = DAILY_POOL[poolIndex];
    return {
        dateKey,
        poolIndex,
        board: entry.board,
        minSteps: entry.minSteps,
    };
}

export function getDailyStars(dateKey: string, steps: number): StarRating {
    return computeStars(steps, getDailyChallenge(dateKey).minSteps);
}

/**
 * Compute current consecutive-day completion streak relative to `todayKey`.
 * If today is completed, counts backward from today; otherwise counts backward from yesterday.
 */
export function computeDailyStreak(completedDateKeys: Iterable<string>, todayKey: string): number {
    if (!isValidDateKey(todayKey)) return 0;
    const set = new Set<string>();
    for (const k of completedDateKeys) {
        if (isValidDateKey(k)) set.add(k);
    }
    let cursor = set.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
    let streak = 0;
    while (set.has(cursor)) {
        streak++;
        cursor = shiftDateKey(cursor, -1);
    }
    return streak;
}
