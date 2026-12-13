// Each board is paired with its opening advice. Verify edits with npm test.
const LEVELS = [
    ['SSSOOOSSSOOOSSSOOOOOOSSSOOOSSSOOOSSS', '点亮起的箭头，试试一串双消！'], // 1
    ['BPBPOBOPBPOBOPBPOBOSSPBSOSSPBSOSSPOS', '先找能消两组的竖列，再让剩下的两列接上'], // 2
    ['PPPPPPOOOOOOSSSSSSBBBPPPBBBBBBSSOSOO', '横穿几行，再用竖列把零散的水果串起来'], // 3
    ['PSOOSPPSSSSPPOSSOPPOOOOPPSSSOPPOOOSP', '试试从两侧入手，给中间的水果腾出空位'], // 4
    ['SOOSSOGGBBBGPPPPPPSOSOSOOSSSOOBBBGGG', '想一想，整行消掉以后，哪一列能接上？'], // 5
    ['SPOOPSOPSSPSOPOOOSSPSSOPOPSOOPSPOSPP', '从另一头穿，签尾留下的水果也会变'], // 6
    ['OPSPSOOOOPPPOPPSPSOSSSSSOPOSPSOSOPOP', '横竖至少切换两次，留意交叉处的水果'], // 7
    ['SPPSOOOSPSOOOPSOPPOSPOPPSPSOOOSSSSPP', '留在签上的水果，可以和下一串一起消'], // 8
    ['OOOPPPSSSSSSOBBBOOOPOOPPSBBSBSPPBPBB', '先看看上半盘，哪几行能一签清空？'], // 9
    ['OBOPSSBOGSSGOOOSPSBBGSSGOOGPPGBBOPPS', '一列能消两组，其他列可以留到后面'], // 10
    ['POOSSPSPSSPSPOOOPOSPOSPPSPSOPOOOSSOP', '第一签消一组就够了，关键是留下哪三颗'], // 11
    ['GBGSOOPBSPOOGBSSBOPSGSOOGSSPBOPSGPBO', '有一签不会消除，先替它留好位置'], // 12
    ['SOPPOSOOOSSPPPPSOOSPSPSOPSSOSPOPOPSO', '从签尾倒着想，下一串要先碰到什么？'], // 13
    ['OPSPOPSSOSPSOPPOOSOPPSOOOPSPSPSOPOSS', '同一行换个方向，可能只有一头能通关'], // 14
    ['OOSSOSBBBBBBPOPOOPOOOSSSBPPBPBPSSPSP', '签上会留到六颗，下一颗必须立刻消除'], // 15
    ['OGPBOGSGSBOOOBSSPGOGSSPOSBPSOGSBPBPO', '至少有两签不消除，别把空位全用完'], // 16
    ['OBPPOOOOBPPSBPSOPSBBSSSBSPSOOPOBBSBP', '别急着清空整行，先看交叉列会留下什么'], // 17
    ['BOPSOOSPSGOBBPPGGOSOSGGBSPPSOOBOSSGB', '从两头都能开局，第二签要看剩下的行'], // 18
    ['BPPBOSOSOSBPOBOSOOOSSBBPPPSSPPOBPBBS', '开局没有双消，想好后两签再动手'], // 19
    ['PSGSBGPOOPBOSOOSBOPSOPBGSOGSBGSSGPBO', '最后一关，横竖至少要切换六次'], // 20
] as const;

export const CAMPAIGN: readonly string[] = LEVELS.map(([board]) => board);
export const LEVEL_TIPS: readonly string[] = LEVELS.map(([, tip]) => tip);
