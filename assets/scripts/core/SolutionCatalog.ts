import { MAX_STACK, remainingCount, simulateMove, TOTAL_MOVES } from './GameEngine';
import type { Lang } from './I18n';

export interface SolutionEntry {
    /** 0-based global index among all winning paths of the level. */
    index: number;
    /** Exact sequence of move indices (0..23) to clear the board & stack. */
    moves: number[];
}

export interface OpeningGroup {
    move: number;
    ways: number;
    /** Minimum total moves to win starting with this opening. */
    minSteps: number;
    /** Inclusive 0-based start index in the level's global solution space. */
    startIndex: number;
    /** Exclusive 0-based end index in the level's global solution space. */
    endIndex: number;
}

interface ChildBranch {
    move: number;
    board: string;
    stack: string;
    ways: number;
    minSteps: number;
}

interface NodeStats {
    ways: number;
    minSteps: number;
}

interface StackFrame {
    board: string;
    stack: string;
    key: string;
    move: number;
    ways: number;
    minSteps: number;
}

function stateKey(board: string, stack: string): string {
    return board + '|' + stack;
}

/**
 * Exact DAG of all winning move sequences for a level.
 * Supports O(1) remaining-way queries and O(steps * 24) unranking of any k-th solution
 * without ever materializing all paths in memory.
 */
export class LevelSolutions {
    readonly board: string;
    readonly stack: string;
    readonly totalWays: number;
    readonly minSteps: number;
    readonly stateCount: number;
    private readonly memo: Map<string, NodeStats>;
    private cachedOpenings: OpeningGroup[] | null = null;

    constructor(board: string, stack: string, memo: Map<string, NodeStats>) {
        this.board = board;
        this.stack = stack;
        this.memo = memo;
        this.stateCount = memo.size;
        const root = this.lookup(board, stack);
        this.totalWays = root.ways;
        this.minSteps = root.minSteps;
    }

    private lookup(board: string, stack: string): NodeStats {
        if (stack.length >= MAX_STACK) return { ways: 0, minSteps: Infinity };
        if (remainingCount(board) === 0) {
            return stack.length === 0 ? { ways: 1, minSteps: 0 } : { ways: 0, minSteps: Infinity };
        }
        return this.memo.get(stateKey(board, stack)) ?? { ways: 0, minSteps: Infinity };
    }

    /** Exact number of winning move sequences from a reachable (board, stack) state. */
    countFrom(board: string, stack = ''): number {
        return this.lookup(board, stack).ways;
    }

    /**
     * Collect winning child branches ordered by shortest remaining steps first (3-star optimal),
     * tie-breaking deterministically by move index.
     */
    private orderedChildren(board: string, stack: string): ChildBranch[] {
        const children: ChildBranch[] = [];
        for (let m = 0; m < TOTAL_MOVES; m++) {
            const r = simulateMove(board, stack, m);
            if (!r || r.stack.length >= MAX_STACK) continue;
            const stats = this.lookup(r.board, r.stack);
            if (stats.ways <= 0) continue;
            children.push({
                move: m,
                board: r.board,
                stack: r.stack,
                ways: stats.ways,
                minSteps: stats.minSteps,
            });
        }
        children.sort((a, b) => a.minSteps - b.minSteps || a.move - b.move);
        return children;
    }

    /**
     * Unrank the 0-based `index`-th winning move sequence from (board, stack).
     * Because child branches are ordered by minimum remaining steps first, `index = 0`
     * is guaranteed to be a shortest (3-star optimal) winning route.
     */
    getPath(index: number, board = this.board, stack = this.stack): number[] | null {
        const total = this.countFrom(board, stack);
        if (!Number.isInteger(index) || index < 0 || index >= total) return null;

        let rem = index;
        let curBoard = board;
        let curStack = stack;
        const moves: number[] = [];

        while (remainingCount(curBoard) > 0) {
            let picked = false;
            const children = this.orderedChildren(curBoard, curStack);
            for (const child of children) {
                if (rem < child.ways) {
                    moves.push(child.move);
                    curBoard = child.board;
                    curStack = child.stack;
                    picked = true;
                    break;
                }
                rem -= child.ways;
            }
            if (!picked) return null;
        }
        return curStack.length === 0 ? moves : null;
    }

    /** Fetch up to `count` consecutive winning solutions starting at `startIndex` (clamped to `rangeEnd`). */
    getPage(startIndex: number, count: number, rangeEnd = this.totalWays): SolutionEntry[] {
        const result: SolutionEntry[] = [];
        if (!Number.isInteger(startIndex) || count <= 0 || startIndex < 0 || startIndex >= rangeEnd) return result;
        const limit = Math.min(rangeEnd, this.totalWays);
        for (let i = 0, idx = startIndex; i < count && idx < limit; i++, idx++) {
            const moves = this.getPath(idx);
            if (!moves) break;
            result.push({ index: idx, moves });
        }
        return result;
    }

    /** Group all winning solutions by their first move, ordered with optimal (min-step) openings first. */
    getOpenings(): OpeningGroup[] {
        if (this.cachedOpenings) return this.cachedOpenings;
        const groups: OpeningGroup[] = [];
        let cursor = 0;
        for (const child of this.orderedChildren(this.board, this.stack)) {
            const end = cursor + child.ways;
            groups.push({
                move: child.move,
                ways: child.ways,
                minSteps: child.minSteps + 1,
                startIndex: cursor,
                endIndex: end,
            });
            cursor = end;
        }
        this.cachedOpenings = groups;
        return groups;
    }
}

/**
 * Incremental (time-sliceable) exact DAG builder so debug analysis never blocks the UI thread.
 */
export class SolutionBuilder {
    readonly board: string;
    readonly stack: string;
    private readonly memo = new Map<string, NodeStats>();
    private readonly frames: StackFrame[] = [];
    private built: LevelSolutions | null = null;

    constructor(board: string, stack = '') {
        this.board = board;
        this.stack = stack;
        if (stack.length >= MAX_STACK || remainingCount(board) === 0) {
            const root: NodeStats =
                stack.length === 0 && remainingCount(board) === 0
                    ? { ways: 1, minSteps: 0 }
                    : { ways: 0, minSteps: Infinity };
            this.memo.set(stateKey(board, stack), root);
            this.built = new LevelSolutions(board, stack, this.memo);
        } else {
            this.frames.push({
                board,
                stack,
                key: stateKey(board, stack),
                move: 0,
                ways: 0,
                minSteps: Infinity,
            });
        }
    }

    get done(): boolean {
        return this.built !== null;
    }

    get result(): LevelSolutions | null {
        return this.built;
    }

    get visitedStates(): number {
        return this.memo.size;
    }

    /**
     * Advance the DAG traversal by up to `maxOps` edge evaluations.
     * Returns true once the full LevelSolutions graph is ready.
     */
    step(maxOps = 600): boolean {
        if (this.built) return true;
        let ops = 0;
        while (this.frames.length > 0 && ops < maxOps) {
            const top = this.frames[this.frames.length - 1];
            if (top.move >= TOTAL_MOVES) {
                this.frames.pop();
                const stats: NodeStats = { ways: top.ways, minSteps: top.minSteps };
                this.memo.set(top.key, stats);
                if (this.frames.length > 0) {
                    const parent = this.frames[this.frames.length - 1];
                    parent.ways += stats.ways;
                    if (stats.ways > 0 && stats.minSteps + 1 < parent.minSteps) {
                        parent.minSteps = stats.minSteps + 1;
                    }
                }
                ops++;
                continue;
            }

            const m = top.move++;
            ops++;
            const r = simulateMove(top.board, top.stack, m);
            if (!r || r.stack.length >= MAX_STACK) continue;

            if (remainingCount(r.board) === 0) {
                if (r.stack.length === 0) {
                    top.ways += 1;
                    if (1 < top.minSteps) top.minSteps = 1;
                }
                continue;
            }

            const childKey = stateKey(r.board, r.stack);
            const cached = this.memo.get(childKey);
            if (cached) {
                top.ways += cached.ways;
                if (cached.ways > 0 && cached.minSteps + 1 < top.minSteps) {
                    top.minSteps = cached.minSteps + 1;
                }
            } else {
                this.frames.push({
                    board: r.board,
                    stack: r.stack,
                    key: childKey,
                    move: 0,
                    ways: 0,
                    minSteps: Infinity,
                });
            }
        }

        if (this.frames.length === 0) {
            this.built = new LevelSolutions(this.board, this.stack, this.memo);
            return true;
        }
        return false;
    }

    /** Run synchronously to completion (useful in tests and CLI tools). */
    finish(): LevelSolutions {
        while (!this.step(50000)) {
            // continue until DAG is complete
        }
        return this.built!;
    }
}

/** Synchronously compute the full LevelSolutions catalog for a board. */
export function buildLevelSolutions(board: string, stack = ''): LevelSolutions {
    return new SolutionBuilder(board, stack).finish();
}

/** Pick a random integer in [start, end). */
export function randomIntInRange(start: number, end: number, rng: () => number = Math.random): number {
    const span = end - start;
    if (span <= 1) return start;
    return start + Math.min(span - 1, Math.floor(rng() * span));
}

/** Format an integer with thousands separators, e.g. 42479889408 -> "42,479,889,408". */
export function formatWayCount(count: number): string {
    return Math.round(count)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Compact move label for solution lists, e.g. "1行→" (ZH) or "R1→" (EN). */
export function formatMoveShort(move: number, lang: Lang = 'zh'): string {
    const dir = Math.floor(move / 6);
    const arrows = ['→', '←', '↓', '↑'];
    if (lang === 'en') {
        return `${dir < 2 ? 'R' : 'C'}${(move % 6) + 1}${arrows[dir]}`;
    }
    return `${(move % 6) + 1}${dir < 2 ? '行' : '列'}${arrows[dir]}`;
}

/** Compact single-line summary of a full solution route. */
export function formatRouteShort(moves: readonly number[], lang: Lang = 'zh'): string {
    return moves.map((m) => formatMoveShort(m, lang)).join(' · ');
}
