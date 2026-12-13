import { CAMPAIGN } from './Campaign';

export const LEVEL_COUNT = CAMPAIGN.length;

export function getLevelBoard(index: number): string {
    if (!Number.isInteger(index) || index < 0 || index >= LEVEL_COUNT) throw RangeError('Invalid level index');
    return CAMPAIGN[index];
}
