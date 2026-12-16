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

// 60 validated boards disjoint from the 70-level main campaign (20 classic + 40 wild/shaped/blocker/combo).
export const DAILY_POOL: readonly DailyPoolEntry[] = [
    { board: 'OSPOBPSSPOBPSSOOBPOSPBBPSSOBBPOSOBBP', minSteps: 7 }, // #1 (classic)
    { board: 'SOSSSBSOSPSPSOSBSPPBSBPOPSSOPWSPSBPB', minSteps: 8 }, // #2 (wild, 5.94)
    { board: '__GP___PGPP_OPGPBGBOPOOB_GPOG___PO__', minSteps: 6 }, // #3 (shaped, 5.01)
    { board: '#GOOG#OGGPGPGOGGGBOPGPGBPGOOGBGOO#GP', minSteps: 8 }, // #4 (obstacle, 6.58)
    { board: 'SS#BOS_GSGO__BBSO__BGOO_SOWGOB#GGBO#', minSteps: 9 }, // #5 (combo, 7.81)
    { board: 'SPBSOBSSOSOPSSOSOPPPBBOPPSOBOBPPBBOB', minSteps: 7 }, // #6 (classic)
    { board: 'SSSOOOBPPBPBPPPPPPBBBSSSOOOBBBOSSOSO', minSteps: 7 }, // #7 (classic)
    { board: 'PPPPPPBOOOBBOPGBGPBGOGGPBBOBOPBPWGOP', minSteps: 8 }, // #8 (wild, 6.54)
    { board: '__SS__OSSSOOPOSOSSPGGBSPPPPOOOBB__OG', minSteps: 8 }, // #9 (shaped, 6.60)
    { board: '#PPPG#OSGGGPOSSOGOSSPSOPSPOSOOGPS#OP', minSteps: 9 }, // #10 (obstacle, 6.97)
    { board: 'GP#OGB_WPBG__PBSG__GGSO_GGSOWO#GPPO#', minSteps: 8 }, // #11 (combo, 8.25)
    { board: 'BPOSPBSPSSPBSOSBOPBPSBOPSOOBOPBOOSPB', minSteps: 7 }, // #12 (classic)
    { board: 'POOPPOOOOOOOSSSSSSSPPPSSBBBBBBBPBPBP', minSteps: 8 }, // #13 (classic)
    { board: 'PBWSSPPPBSOOOOBSOBBPBOSPOOOOOOOOOBBB', minSteps: 8 }, // #14 (wild, 7.07)
    { board: 'GGOOBB_BOPO__BBOP__BBPP_GPBGGPGGOGGB', minSteps: 8 }, // #15 (shaped, 6.81)
    { board: '#BGBS#PPPBBBSPGBPPSBSSSGGBBGPPBBB#PG', minSteps: 9 }, // #16 (obstacle, 6.99)
    { board: 'BW#BBG_SBGO__POBO__SOGO_WGBPBP#GOGB#', minSteps: 8 }, // #17 (combo, 8.99)
    { board: 'PPPSSSSSPPPSOOPPPOBBSSBSBOBBOOOBOBOB', minSteps: 8 }, // #18 (classic)
    { board: 'PPBOOSPOBOBSPOBOOBPPSSBSPOSSOBPPSSBB', minSteps: 8 }, // #19 (classic)
    { board: 'PPBGPBPSSBSSBGBGPBGSSSBPBPWPBBSSBGBG', minSteps: 9 }, // #20 (wild, 7.68)
    { board: '__SP___SSPO_SPSOBPBBSOPO_OSOS___SP__', minSteps: 7 }, // #21 (shaped, 6.91)
    { board: 'BO#PPSOPSPPG#PPPBSGPGPOSOOSPO#BOSPOO', minSteps: 11 }, // #22 (obstacle, 8.39)
    { board: 'GP#PPO_BBOB__PBOB__BOPO_PWPOOO#PGGO#', minSteps: 8 }, // #23 (combo, 9.15)
    { board: 'GGBSSPOOBSSPGGOBSPOOOBPSGGBSPSOOOBPS', minSteps: 8 }, // #24 (classic)
    { board: 'PSPPSSSSOOOSSPPPSSBOOOBBBOBOOBPPBBPB', minSteps: 7 }, // #25 (classic)
    { board: 'SBSSSOGGGBBBOOOGOWBSGBGBGGGGGGBBGGGS', minSteps: 7 }, // #26 (wild, 8.21)
    { board: '__GO__OOOGGGGOSPSSPPPGGGSOOOGSOP__PS', minSteps: 8 }, // #27 (shaped, 7.28)
    { board: 'OS#BOSSSSSSS#GOBOBGGBSBSOBOSO#OSGGGO', minSteps: 10 }, // #28 (obstacle, 8.60)
    { board: 'SP#GGO_OPPG__WSPG__POPP_GBBBPS#SGSP#', minSteps: 9 }, // #29 (combo, 9.34)
    { board: 'SSOOSSBBBOSSOOGPSPBBSPGPGOBPGPOOGOGS', minSteps: 8 }, // #30 (classic)
    { board: 'BSSBSBPOOOPPOOOSSSBPBPBPOOBBBOSPPSSP', minSteps: 8 }, // #31 (classic)
    { board: 'OOWSSBSBPSBBPBPBPBPBOPOOOPOPOOOSOSBO', minSteps: 7 }, // #32 (wild, 8.70)
    { board: '__SO__SOGGGSGGGOBOGGGGGGBBBBBBBO__OB', minSteps: 7 }, // #33 (shaped, 7.55)
    { board: 'PP#BSPPPPPPP#SSSBPGGOOOGBPGOS#OGOGSP', minSteps: 9 }, // #34 (obstacle, 9.10)
    { board: 'SS#OGG_BPSB__OBWP__SWSB_GGGPPP#WOBP#', minSteps: 8 }, // #35 (combo, 10.04)
    { board: 'OSSPSSPOSOPSPSPOPPOOOSPOSOPOPSSOPOSP', minSteps: 8 }, // #36 (classic)
    { board: 'POPPSPSPOSOPSSOOPSSSOPPPOOSSSOPSOOOP', minSteps: 8 }, // #37 (classic)
    { board: 'SSOPSSOOOOGSSOSPPSSSSGGSPPSOGSOGOWPS', minSteps: 9 }, // #38 (wild, 8.72)
    { board: '__SS__BBBGGSSGSBPBSSPGGGPSGSPGPP__GB', minSteps: 8 }, // #39 (shaped, 8.23)
    { board: '#PBOOBOOPPPOPPBPS#PBOSBOPPPOBSPS#OSS', minSteps: 10 }, // #40 (obstacle, 9.18)
    { board: 'BB#GOW_PBSB__OOGG__BSOS_OWOGGG#PPOO#', minSteps: 9 }, // #41 (combo, 10.06)
    { board: 'PPSOPBPOBOPBPPBOPSBOSSOSBPSSOSBOBSOB', minSteps: 8 }, // #42 (classic)
    { board: 'OPPSPOBGPSGSBPPSOGBGBSSOOOBSSGOGBSOO', minSteps: 9 }, // #43 (classic)
    { board: 'GBBSPSPPGBGSPSGPSGBBBSSSSPPPSSBBPSBW', minSteps: 9 }, // #44 (wild, 8.94)
    { board: '__OS___BBSB_OBSSPSPGGGSB_GBGO___PG__', minSteps: 8 }, // #45 (shaped, 8.62)
    { board: '#GPOB#PGPPSGPGPPPSSBPGPSSBPBSOGBP#BO', minSteps: 10 }, // #46 (obstacle, 9.22)
    { board: 'BGSBP#GPSOOBPGS___SWS___#PGBBGBO#GPP', minSteps: 10 }, // #47 (combo, 10.07)
    { board: 'PPBOPOSOPBSOBPBPSSBOBOSSOOBOPSBPSBPS', minSteps: 8 }, // #48 (classic)
    { board: 'SSSOSOPOPOPOBBOSPPBBSBPBOBSPSPPBBOSO', minSteps: 9 }, // #49 (classic)
    { board: 'OGOWPBOOWGPOOOGOOPOGGBPBOPGGBPOGOGBO', minSteps: 9 }, // #50 (wild, 9.36)
    { board: '__PO__POOSBOBSSSPPOBPSBBBPPSSSPP__OS', minSteps: 8 }, // #51 (shaped, 8.94)
    { board: '#PPBO#GPGBPSGGGBGPSSGSPOGGPOPBBSP#SB', minSteps: 10 }, // #52 (obstacle, 9.73)
    { board: 'BP#PBB_OBOB__GBSS__PPOP_BBBOOO#GWPG#', minSteps: 9 }, // #53 (combo, 10.35)
    { board: 'BOPPOOBGGOGOBPSGPSBPSSGSBOSSGOBOSSPO', minSteps: 8 }, // #54 (classic)
    { board: 'OPPSSSOBPSPBOBPBBBSOPOBOSBPBSOSOPSOP', minSteps: 8 }, // #55 (classic)
    { board: 'BOWSPBOPPPOOOSSOSBPPPOOBBSOSPBOOOSSS', minSteps: 9 }, // #56 (wild, 9.57)
    { board: 'OB__BBSP__PBPB__SBBPPSOPOOSOBBPPOSSP', minSteps: 9 }, // #57 (shaped, 9.40)
    { board: 'GG#GPPPPPBBB#BSSBOSOSPBPGGGPB#SOBSBP', minSteps: 9 }, // #58 (obstacle, 9.79)
    { board: 'SB#PGP_GWOG__BOGG__GGSP_PSSGPS#OGBP#', minSteps: 10 }, // #59 (combo, 10.71)
    { board: 'OBPBSSBBBPOPSBPBSSOOOPOSOBSOPOSPBPPS', minSteps: 9 }, // #60 (classic)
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
