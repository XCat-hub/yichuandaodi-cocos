import type { Lang } from './I18n';

// Each board is paired with its opening advice (ZH and EN). Verify edits with npm test.
const LEVELS = [
    [
        'SSSOOOSSSOOOSSSOOOOOOSSSOOOSSSOOOSSS',
        '点亮起的箭头，试试一串双消！',
        'Tap the glowing arrow for a double pop!',
    ], // 1
    [
        'BPBPOBOPBPOBOPBPOBOSSPBSOSSPBSOSSPOS',
        '先找能消两组的竖列，再让剩下的两列接上',
        'Start with a column that pops twice, then chain the rest',
    ], // 2
    [
        'PPPPPPOOOOOOSSSSSSBBBPPPBBBBBBSSOSOO',
        '横穿几行，再用竖列把零散的水果串起来',
        'Sweep a few rows, then skewer leftovers vertically',
    ], // 3
    [
        'PSOOSPPSSSSPPOSSOPPOOOOPPSSSOPPOOOSP',
        '试试从两侧入手，给中间的水果腾出空位',
        'Try starting from the edges to open up the middle',
    ], // 4
    [
        'SOOSSOGGBBBGPPPPPPSOSOSOOSSSOOBBBGGG',
        '想一想，整行消掉以后，哪一列能接上？',
        'After clearing a row, which column connects next?',
    ], // 5
    [
        'SPOOPSOPSSPSOPOOOSSPSSOPOPSOOPSPOSPP',
        '从另一头穿，签尾留下的水果也会变',
        'Skewering from the opposite end changes what stays on the tip',
    ], // 6
    [
        'OPSPSOOOOPPPOPPSPSOSSSSSOPOSPSOSOPOP',
        '横竖至少切换两次，留意交叉处的水果',
        'Switch row and column at least twice—watch the intersections',
    ], // 7
    [
        'SPPSOOOSPSOOOPSOPPOSPOPPSPSOOOSSSSPP',
        '留在签上的水果，可以和下一串一起消',
        'Leftover fruits on the skewer can match with the next move',
    ], // 8
    [
        'OOOPPPSSSSSSOBBBOOOPOOPPSBBSBSPPBPBB',
        '先看看上半盘，哪几行能一签清空？',
        'Check the top half first—which rows clear in one skewer?',
    ], // 9
    [
        'OBOPSSBOGSSGOOOSPSBBGSSGOOGPPGBBOPPS',
        '一列能消两组，其他列可以留到后面',
        'One column clears two sets; save the others for later',
    ], // 10
    [
        'POOSSPSPSSPSPOOOPOSPOSPPSPSOPOOOSSOP',
        '第一签消一组就够了，关键是留下哪三颗',
        'One pop on move 1 is enough—mind which 3 stay behind',
    ], // 11
    [
        'GBGSOOPBSPOOGBSSBOPSGSOOGSSPBOPSGPBO',
        '有一签不会消除，先替它留好位置',
        'One skewer will not pop—leave room on the stick for it',
    ], // 12
    [
        'SOPPOSOOOSSPPPPSOOSPSPSOPSSOSPOPOPSO',
        '从签尾倒着想，下一串要先碰到什么？',
        'Think from the skewer tip—what should the next move hit first?',
    ], // 13
    [
        'OPSPOPSSOSPSOPPOOSOPPSOOOPSPSPSOPOSS',
        '同一行换个方向，可能只有一头能通关',
        'Same line, opposite arrow—often only one direction wins',
    ], // 14
    [
        'OOSSOSBBBBBBPOPOOPOOOSSSBPPBPBPSSPSP',
        '签上会留到六颗，下一颗必须立刻消除',
        'The skewer will reach 6—the next fruit must trigger a pop',
    ], // 15
    [
        'OGPBOGSGSBOOOBSSPGOGSSPOSBPSOGSBPBPO',
        '至少有两签不消除，别把空位全用完',
        'At least two skewers will not pop—guard your free slots',
    ], // 16
    [
        'OBPPOOOOBPPSBPSOPSBBSSSBSPSOOPOBBSBP',
        '别急着清空整行，先看交叉列会留下什么',
        'Do not rush to clear a full row—check crossing columns first',
    ], // 17
    [
        'BOPSOOSPSGOBBPPGGOSOSGGBSPPSOOBOSSGB',
        '从两头都能开局，第二签要看剩下的行',
        'Either end can open; pick move 2 by the remaining rows',
    ], // 18
    [
        'BPPBOSOSOSBPOBOSOOOSSBBPPPSSPPOBPBBS',
        '开局没有双消，想好后两签再动手',
        'No double pop at the start—plan two moves ahead',
    ], // 19
    [
        'PSGSBGPOOPBOSOOSBOPSOPBGSOGSBGSSGPBO',
        '最后一关，横竖至少要切换六次',
        'Final stage! Switch between rows and columns at least 6 times',
    ], // 20
] as const;

export const CAMPAIGN: readonly string[] = LEVELS.map(([board]) => board);
export const LEVEL_TIPS: readonly string[] = LEVELS.map(([, tipZh]) => tipZh);
export const LEVEL_TIPS_EN: readonly string[] = LEVELS.map(([, , tipEn]) => tipEn);

export function getLevelTip(level: number, lang: Lang): string {
    return (lang === 'en' ? LEVEL_TIPS_EN[level] : LEVEL_TIPS[level]) ?? '';
}
