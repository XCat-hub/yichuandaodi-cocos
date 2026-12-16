import { MAX_STACK, remainingCount, simulateMove, TOTAL_MOVES } from './GameEngine';
import type { Pickup, Position } from './GameEngine';
import { getDailyChallenge, isValidDateKey } from './DailyChallenge';
import { getLevelBoard } from './LevelManager';
import { solveBoard } from './LevelSolver';

export interface ResumeState extends Position {
    level: number;
    history: Position[];
}

export interface DailyResumeState extends Position {
    dateKey: string;
    history: Position[];
}

export function outcome(state: Position): 'playing' | 'won' | 'lost' {
    if (state.stack.length >= MAX_STACK) return 'lost';
    if (remainingCount(state.board)) return 'playing';
    return state.stack ? 'lost' : 'won';
}

function validBoardResume<T extends Position & { history: Position[] }>(r: T | null | undefined, initialBoard: string): T | null {
    const maxHistory = Math.max(10, remainingCount(initialBoard) - 1);
    if (!r || !Array.isArray(r.history) || r.history.length > maxHistory) return null;
    // Each valid move removes at least one fruit, so history never exceeds initialFruits - 1.
    let prev: Position = { board: initialBoard, stack: '' };
    for (const [i, state] of [...r.history, r].entries()) {
        if (
            !state ||
            typeof state.board !== 'string' ||
            typeof state.stack !== 'string' ||
            state.board.length !== prev.board.length ||
            outcome(state) !== 'playing'
        ) {
            return null;
        }
        if (i === 0) {
            if (state.board !== prev.board || state.stack !== '') return null;
        } else {
            let found = false;
            for (let m = 0; m < TOTAL_MOVES; m++) {
                const next = simulateMove(prev.board, prev.stack, m);
                if (next && next.board === state.board && next.stack === state.stack) {
                    found = true;
                    break;
                }
            }
            if (!found) return null;
        }
        prev = state;
    }
    return r;
}

/** Only accept snapshots reachable from this edition's initial board, one full move at a time. */
export function validResume(value: unknown, level: number): ResumeState | null {
    const r = value as ResumeState;
    if (!r || r.level !== level) return null;
    return validBoardResume(r, getLevelBoard(level));
}

/** Validate a daily challenge resume snapshot against that calendar date's board. */
export function validDailyResume(value: unknown, expectedDateKey?: string): DailyResumeState | null {
    const r = value as DailyResumeState;
    if (!r || !isValidDateKey(r.dateKey)) return null;
    if (expectedDateKey !== undefined && r.dateKey !== expectedDateKey) return null;
    return validBoardResume(r, getDailyChallenge(r.dateKey).board);
}

/** The view animates a committed move, never a partially saved position. */
export class GameSession {
    readonly level: number;
    readonly dailyDateKey: string | null;
    readonly initialBoard: string;
    readonly totalFruits: number;
    private history: Position[];
    private current: Position;

    constructor(
        level: number,
        resume?: ResumeState | DailyResumeState | null,
        dailyOptions?: { dateKey: string; board: string },
    ) {
        this.level = level;
        this.dailyDateKey = dailyOptions ? dailyOptions.dateKey : null;
        this.initialBoard = dailyOptions ? dailyOptions.board : getLevelBoard(level);
        this.totalFruits = remainingCount(this.initialBoard);
        this.history = resume ? resume.history.slice() : [];
        this.current = {
            board: resume ? resume.board : this.initialBoard,
            stack: resume ? resume.stack : '',
        };
    }

    static forDaily(dateKey: string, resume?: DailyResumeState | null): GameSession {
        const info = getDailyChallenge(dateKey);
        return new GameSession(-1, resume ?? null, { dateKey: info.dateKey, board: info.board });
    }

    get isDaily(): boolean { return this.dailyDateKey !== null; }
    get position(): Readonly<Position> { return this.current; }
    get steps(): number { return this.history.length; }
    get status() { return outcome(this.current); }

    play(move: number, frames?: Pickup[]): boolean {
        if (this.status !== 'playing') return false;
        const result = simulateMove(this.current.board, this.current.stack, move, frames);
        if (!result) return false;
        this.history.push(this.current);
        this.current = { board: result.board, stack: result.stack };
        return true;
    }

    undo(): boolean {
        if (this.status === 'won' || !this.history.length) return false;
        this.current = this.history.pop()!;
        return true;
    }

    hint(): number {
        const path = solveBoard(this.current.board, this.current.stack, 2200);
        return path && path.length ? path[0] : -1;
    }

    /**
     * Rewind to the most recent solvable state in history (at least 1 undo when lost),
     * returning how many steps were rewound and the recommended next winning move.
     */
    rescue(): { stepsRewound: number; nextMove: number } | null {
        if (this.status === 'won') return null;
        let rewound = 0;
        if (this.status === 'playing') {
            const direct = this.hint();
            if (direct >= 0) return { stepsRewound: 0, nextMove: direct };
        }
        const savedHistory = this.history.slice();
        const savedCurrent = this.current;
        while (this.history.length > 0) {
            this.current = this.history.pop()!;
            rewound++;
            const move = this.hint();
            if (move >= 0) {
                return { stepsRewound: rewound, nextMove: move };
            }
        }
        // Fallback: initial board is always solvable, check with larger budget just in case
        const initialMove = solveBoard(this.current.board, this.current.stack, 8000);
        if (initialMove && initialMove.length > 0) {
            return { stepsRewound: rewound, nextMove: initialMove[0] };
        }
        this.history = savedHistory;
        this.current = savedCurrent;
        return null;
    }

    checkpoint(): ResumeState | null {
        if (this.isDaily || this.status === 'won') return null;
        const count = this.steps - (this.status === 'lost' ? 1 : 0);
        const position = this.history[count] || this.current;
        return { level: this.level, ...position, history: this.history.slice(0, count) };
    }

    dailyCheckpoint(): DailyResumeState | null {
        if (!this.isDaily || this.status === 'won') return null;
        const count = this.steps - (this.status === 'lost' ? 1 : 0);
        const position = this.history[count] || this.current;
        return { dateKey: this.dailyDateKey!, ...position, history: this.history.slice(0, count) };
    }
}
