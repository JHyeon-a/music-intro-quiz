/**
 * 픽셀 그림 모음 (16비트 느낌의 크리스마스 스프라이트).
 *
 * 규칙
 * - 프레임마다 h줄, 각 줄은 정확히 w글자. '.'은 투명, 나머지 글자는 palette에서 색을 찾는다.
 * - 색은 PX(palette.ts)만 쓴다. 외곽선은 K = PX.outline, 빛은 왼쪽 위에서 온다.
 * - PixelSprite의 colors로 팔레트 키를 바꿔 칠할 수 있다
 *   (예: gift/giftOpen/giftLid의 W·S·H → WRAP_COLORS, rudolph의 N → 코 색).
 */
import type { Sprite } from './PixelSprite'
import { PX } from './palette'

/** 선물 상자 3종(gift, giftOpen, giftLid)이 함께 쓰는 팔레트 */
const GIFT_PALETTE = {
  K: PX.outline,
  W: PX.berry,
  S: PX.berryDark,
  H: PX.berryLight,
  R: PX.gold,
  r: PX.goldDark,
}

/** 리본 매듭이 달린 뚜껑 6줄 (giftLid 전체 = gift의 위 6줄) */
const GIFT_LID_ROWS = [
  '..KKK......KKK..',
  '.KRrRK.KK.KRrRK.',
  '.KRRrRKRrKRrRRK.',
  'KKKKKKKRrKKKKKKK',
  'KHHHHHHRrHHHHHHK',
  'KSSSSSSrrSSSSSSK',
]

/* 선물 상자 */

/**
 * 선물 상자 16×16 (리본 매듭 + 뚜껑 + 상자).
 * 팔레트 키: K 외곽선, W 포장, S 포장 그림자, H 포장 하이라이트, R 리본, r 리본 그림자.
 * WRAP_COLORS로 W/S/H를 바꿔 포장색을 고른다. 위 6줄은 giftLid와 똑같다.
 */
export const gift: Sprite = {
  w: 16,
  h: 16,
  palette: GIFT_PALETTE,
  frames: [
    [
      ...GIFT_LID_ROWS,
      'KKKKKKKKKKKKKKKK',
      '.KSSSSSrrSSSSSK.',
      '.KHWWWWRrWWWWSK.',
      '.KHWWHWRrWWWWSK.',
      '.KHWWWWRrWWWWSK.',
      '.KWWWWWRrWWHWSK.',
      '.KWWWWWRrWWWWSK.',
      '.KWWWWWRrWWWWSK.',
      '.KSSSSSrrSSSSSK.',
      '.KKKKKKKKKKKKKK.',
    ],
  ],
}

/**
 * 뚜껑을 연 선물 상자 16×12 — 위에서 살짝 내려다본 모습, 안쪽에서 빛이 난다.
 * gift와 같은 팔레트 키 + D 안쪽 어둠, Y 빛(가장자리는 R). 상자 몸통 폭이 gift와 같아서
 * gift 자리에 아래끝을 맞춰 놓고 giftLid를 위로 날리면 열리는 장면이 된다.
 */
export const giftOpen: Sprite = {
  w: 16,
  h: 12,
  palette: {
    ...GIFT_PALETTE,
    D: PX.night800,
    Y: PX.goldLight,
  },
  frames: [
    [
      '.KKKKKKKKKKKKKK.',
      '.KSWWWWWWWWWWHK.',
      '.KSDDDRYYRDDDHK.',
      '.KSDDRYYYYRDDHK.',
      '.KHHHHHRrHHHHHK.',
      '.KHWWWWRrWWWWSK.',
      '.KHWWHWRrWWWWSK.',
      '.KWWWWWRrWWHWSK.',
      '.KWWWWWRrWWWWSK.',
      '.KWWWWWRrWWWWSK.',
      '.KSSSSSrrSSSSSK.',
      '.KKKKKKKKKKKKKK.',
    ],
  ],
}

/** 선물 상자 뚜껑 16×6 (리본 매듭 포함, gift의 위 6줄과 같다). gift와 같은 팔레트 키. */
export const giftLid: Sprite = {
  w: 16,
  h: 6,
  palette: GIFT_PALETTE,
  frames: [
    GIFT_LID_ROWS,
  ],
}

/* 게임판 칸 물건 (각 16×16, CELL_OBJECTS 순서로 장르 행에 돌려 쓴다) */

/** 트리 장식볼 16×16 — 초록 볼, 금색 띠와 꼭지·고리, 왼쪽 위 반짝임. */
export const ornament: Sprite = {
  w: 16,
  h: 16,
  palette: {
    K: PX.outline,
    g: PX.goldDark,
    G: PX.gold,
    Y: PX.goldLight,
    P: PX.pine,
    L: PX.pineLight,
    D: PX.pineDark,
    W: PX.cream,
  },
  frames: [
    [
      '.......gg.......',
      '......g..g......',
      '.....KKKKKK.....',
      '.....KYGGgK.....',
      '....KKKKKKKK....',
      '....KKLLPPKK....',
      '...KLWWLPPPPK...',
      '...KLWLPPPPDK...',
      '..KLLPPPPPPPDK..',
      '..KYYGGGGGGGgK..',
      '..KGgggggggggK..',
      '..KLPPPPPPPDDK..',
      '...KPPPPPPDDK...',
      '...KPPPPPDDDK...',
      '....KKDDDDKK....',
      '......KKKK......',
    ],
  ],
}

/** 크리스마스 양말 16×16 — 빨간 양말, 크림색 목·뒤꿈치·발끝, 호랑가시 장식, 금색 고리. */
export const stocking: Sprite = {
  w: 16,
  h: 16,
  palette: {
    K: PX.outline,
    R: PX.santaRed,
    r: PX.berry,
    L: PX.berryLight,
    C: PX.cream,
    c: PX.mist,
    G: PX.gold,
    P: PX.pine,
  },
  frames: [
    [
      '..........GG....',
      '.........G..G...',
      '..KKKKKKKKKKKK..',
      '..KCCPPCCCCCcK..',
      '..KCCPRPCCCCcK..',
      '..KccccccccccK..',
      '..KKKKKKKKKKKK..',
      '...KLRRRRRRrK...',
      '...KLRRRRRRrK...',
      '...KLRRRRRRrK...',
      '...KLRRRRRRRrK..',
      '...KLRRRRRRRRrK.',
      '...KCRRRRRRRRRrK',
      '...KCCRRRRRRCCcK',
      '....KCCrrrrrCCcK',
      '.....KKKKKKKKKK.',
    ],
  ],
}

/** 금색 종 16×16 — 호랑가시 잎과 열매 장식, 아래에 추. */
export const bell: Sprite = {
  w: 16,
  h: 16,
  palette: {
    K: PX.outline,
    L: PX.pineLight,
    P: PX.pine,
    p: PX.pineDark,
    R: PX.santaRed,
    Y: PX.goldLight,
    G: PX.gold,
    g: PX.goldDark,
  },
  frames: [
    [
      '.KLPK..KK..KPpK.',
      'KLPPPKKRRKKPPPpK',
      '.KKPPpRRRRpPPKK.',
      '...KKKKKKKKKK...',
      '.....KYYGgK.....',
      '....KYYGGGgK....',
      '....KYGGGGgK....',
      '....KYGGGGgK....',
      '...KYYGGGGGgK...',
      '...KYGGGGGGgK...',
      '..KYYGGGGGGGgK..',
      '.KYYGGGGGGGGGgK.',
      '.KKKKKKKKKKKKKK.',
      '.KYYYGGGGGGGggK.',
      '..KKKKKKKKKKKK..',
      '......KggK......',
    ],
  ],
}

/** 지팡이 사탕 16×16 — 크림·빨강 사선 줄무늬. */
export const candyCane: Sprite = {
  w: 16,
  h: 16,
  palette: {
    K: PX.outline,
    W: PX.white,
    C: PX.cream,
    c: PX.mist,
    L: PX.berryLight,
    R: PX.santaRed,
    r: PX.berry,
  },
  frames: [
    [
      '.....KKKKKK.....',
      '....KWWLLWCK....',
      '...KWWRRCCRRK...',
      '..KWWRRccRRCCK..',
      '..KWRRcKKRCCrK..',
      '..KLRcK..KWRrK..',
      '..KLCcK..KLRcK..',
      '...KKK...KLCcK..',
      '.........KWCrK..',
      '.........KWRrK..',
      '.........KLRcK..',
      '.........KLCcK..',
      '.........KWCrK..',
      '.........KWRrK..',
      '.........KLRcK..',
      '..........KKK...',
    ],
  ],
}

/** 트리 꼭대기 별 16×16 — 면마다 빛을 다르게 준 금색 별. */
export const star: Sprite = {
  w: 16,
  h: 16,
  palette: {
    K: PX.outline,
    W: PX.cream,
    Y: PX.goldLight,
    G: PX.gold,
    g: PX.goldDark,
  },
  frames: [
    [
      '................',
      '.......KK.......',
      '......KYGK......',
      '......KWGK......',
      '......KYGK......',
      '.KKKKKYYGGKKKKK.',
      'KYYYYWYYGGYYYYYK',
      '.KGGYYYYGYYYggK.',
      '..KGGGGYYggggK..',
      '...KGGYgGGggK...',
      '....KYYgGGGK....',
      '...KYYggGGGGK...',
      '...KYggKKGGGK...',
      '...KYgK..KGGK...',
      '..KYKK....KKGK..',
      '...K........K...',
    ],
  ],
}

/** 장난감 북 16×16 — 베리색 몸통, 금색 테, 크림색 지그재그 끈, 교차한 북채. */
export const drum: Sprite = {
  w: 16,
  h: 16,
  palette: {
    K: PX.outline,
    B: PX.berry,
    b: PX.berryDark,
    L: PX.berryLight,
    G: PX.gold,
    g: PX.goldDark,
    C: PX.cream,
    T: PX.brownLight,
  },
  frames: [
    [
      '..CT........TC..',
      '....TT....TT....',
      '......TTTT......',
      '......TTTT......',
      '....TT....TT....',
      '.KTTKKKKKKKKTTK.',
      'KGGGGGGGGGGGGGgK',
      'KggggggggggggggK',
      'KLCBBBBBCBBBBBbK',
      'KLBCBBBCBCBBBCbK',
      'KLBBCBCBBBCBCBbK',
      'KLBBBCBBBBBCBBbK',
      'KLBBBBBBBBBBBBbK',
      'KGGGGGGGGGGGGGgK',
      'KggggggggggggggK',
      '.KKKKKKKKKKKKKK.',
    ],
  ],
}

/** 진저브레드 쿠키맨 16×16 — 아이싱 장식과 단추. */
export const gingerbread: Sprite = {
  w: 16,
  h: 16,
  palette: {
    K: PX.outline,
    Y: PX.skinShade,
    L: PX.brownLight,
    B: PX.brown,
    C: PX.cream,
    p: PX.pink,
    R: PX.santaRed,
    G: PX.pineLight,
  },
  frames: [
    [
      '.....KKKKKKK....',
      '....KYLLLLLBK...',
      '....KLKLLLKBK...',
      '....KpLLLLLpK...',
      '....KLCLLLCBK...',
      '.....KLCCCLK....',
      '..KKKKLLLLLKKKK.',
      '.KYLLLLLRLLLLLBK',
      '.KCLLLLLLLLLLLCK',
      '..KKKKLLGLBKKKK.',
      '.....KLLLLBK....',
      '....KLLLRLLBK...',
      '...KLLLLLLLLBK..',
      '...KLLLKKKLLBK..',
      '..KCCLK...KLCCK.',
      '..KKKK.....KKKK.',
    ],
  ],
}

/* 캐릭터·배경 */

/** 크리스마스 트리 24×32 — 꼭대기 별, 빨간 장식볼. 프레임 2장: 금색 전구 두 묶음이 번갈아 켜진다(fps 2~3 권장). */
export const tree: Sprite = {
  w: 24,
  h: 32,
  palette: {
    K: PX.outline,
    L: PX.pineLight,
    P: PX.pine,
    D: PX.pineDark,
    Y: PX.goldLight,
    g: PX.goldDark,
    R: PX.santaRed,
    T: PX.brown,
  },
  frames: [
    [
      '..........KYgK..........',
      '.......KKKKYgKKKK.......',
      '......KYYYYYgggggK......',
      '.......KYYYYggggK.......',
      '........KYYYgggK........',
      '.......KYYKLDKggK.......',
      '........KKLPPDKK........',
      '.........KLPPDK.........',
      '........KLLYPDDK........',
      '.......KLLLPPPDDK.......',
      '......KPKPKDKgKDK.......',
      '.......KKPPDDDDK........',
      '.......KLLLPRPDDK.......',
      '......KLYLPPPPDDgK......',
      '.....KLLLLgPPPDDDDK.....',
      '....KLLRLPPPPPYDDDDK....',
      '...KPKPKPKDKDKDKDKRK....',
      '....K.KPPPDDDDDDDKK.....',
      '.....KLLLLPRPPDDDDK.....',
      '....KLYLLgPPPPPDDYDK....',
      '...KLLLLLPPPPPPgDDDDK...',
      '..KLLLLLLPPPYPPPDDDDDK..',
      '.KPKPRPKDKDKDKDKDKDKDK..',
      '..K.KPPPPDDDDDDDDDRKK...',
      '...KLLLgLPPPPPPDDDDDK...',
      '..KLYLLLLPPPPgPPYDDDDK..',
      '.KLLLLLLPPYPPPPPDDDgDDK.',
      'KLLLLLLLPPPPPPRPPDDDDDDK',
      'KPKPKPKPKDKDKDKDKDKDKDK.',
      '.K.K.K.K.KTTTTKK.K.K.K..',
      '.........KTTTTK.........',
      '..........KKKK..........',
    ],
    [
      '..........KYgK..........',
      '.......KKKKYgKKKK.......',
      '......KYYYYYgggggK......',
      '.......KYYYYggggK.......',
      '........KYYYgggK........',
      '.......KYYKLDKggK.......',
      '........KKLPPDKK........',
      '.........KLPPDK.........',
      '........KLLgPDDK........',
      '.......KLLLPPPDDK.......',
      '......KPKPKDKYKDK.......',
      '.......KKPPDDDDK........',
      '.......KLLLPRPDDK.......',
      '......KLgLPPPPDDYK......',
      '.....KLLLLYPPPDDDDK.....',
      '....KLLRLPPPPPgDDDDK....',
      '...KPKPKPKDKDKDKDKRK....',
      '....K.KPPPDDDDDDDKK.....',
      '.....KLLLLPRPPDDDDK.....',
      '....KLgLLYPPPPPDDgDK....',
      '...KLLLLLPPPPPPYDDDDK...',
      '..KLLLLLLPPPgPPPDDDDDK..',
      '.KPKPRPKDKDKDKDKDKDKDK..',
      '..K.KPPPPDDDDDDDDDRKK...',
      '...KLLLYLPPPPPPDDDDDK...',
      '..KLgLLLLPPPPYPPgDDDDK..',
      '.KLLLLLLPPgPPPPPDDDYDDK.',
      'KLLLLLLLPPPPPPRPPDDDDDDK',
      'KPKPKPKPKDKDKDKDKDKDKDK.',
      '.K.K.K.K.KTTTTKK.K.K.K..',
      '.........KTTTTK.........',
      '..........KKKK..........',
    ],
  ],
}

/** 서 있는 산타 16×24. 프레임 2장: 손을 위/아래로 흔든다(fps 3~4 권장). */
export const santa: Sprite = {
  w: 16,
  h: 24,
  palette: {
    K: PX.outline,
    R: PX.santaRed,
    r: PX.berry,
    W: PX.cream,
    w: PX.mist,
    S: PX.skin,
    B: PX.brownDark,
    G: PX.gold,
  },
  frames: [
    [
      '........KKK.KK..',
      '.......KRRRKWWK.',
      '......KRRRRrWwK.',
      '.KK..KRRRRRRrK..',
      'KBBKKRRRRRRRrK..',
      'KBBKWWWWWWWWWK..',
      'KWWKWWWWWWWWwK..',
      'KRRKKSSSSSSSK...',
      'KRRKKSKSSSKSK...',
      'KRRKWSSSRSSSWK..',
      'KrRKWWWWWWWWWKK.',
      'KRRRWWWWWWWWwRRK',
      '.KRRRWWWWWWwrRrK',
      '.KRRRRWWWWwRrRrK',
      '.KRRRRRWWwRRrRrK',
      '.KRRRRRRWRRRrRrK',
      '.KBBBBBGGGBBBWWK',
      '.KRRRRRRWRRRrBBK',
      '.KrRRRRRWRRRrBBK',
      '.KWWWWWWWWWWwKK.',
      '..KKRRrKKRRrK...',
      '..KBBBBKKBBBBK..',
      '..KBBBBKKBBBBK..',
      '...KKKK..KKKK...',
    ],
    [
      '........KKK.KK..',
      '.......KRRRKWWK.',
      '......KRRRRrWwK.',
      '.....KRRRRRRrK..',
      '....KRRRRRRRrK..',
      '...KWWWWWWWWWK..',
      '...KWWWWWWWWwK..',
      '.KK.KSSSSSSSK...',
      'KBBKKSKSSSKSK...',
      'KBBKWSSSRSSSWK..',
      'KWWKWWWWWWWWWKK.',
      'KRRRWWWWWWWWwRRK',
      '.KRRRWWWWWWwrRrK',
      '.KRRRRWWWWwRrRrK',
      '.KRRRRRWWwRRrRrK',
      '.KRRRRRRWRRRrRrK',
      '.KBBBBBGGGBBBWWK',
      '.KRRRRRRWRRRrBBK',
      '.KrRRRRRWRRRrBBK',
      '.KWWWWWWWWWWwKK.',
      '..KKRRrKKRRrK...',
      '..KBBBBKKBBBBK..',
      '..KBBBBKKBBBBK..',
      '...KKKK..KKKK...',
    ],
  ],
}

/** 썰매 탄 산타 32×20 — 옆모습, 오른쪽을 향한다(왼쪽→오른쪽으로 날아간다). 선물 자루를 싣고 손을 흔든다. */
export const sleigh: Sprite = {
  w: 32,
  h: 20,
  palette: {
    K: PX.outline,
    B: PX.berry,
    R: PX.santaRed,
    G: PX.gold,
    g: PX.goldDark,
    W: PX.cream,
    S: PX.skin,
    T: PX.brownLight,
  },
  frames: [
    [
      '...............KKKKKK...........',
      '........KK....KWWRRRBKKK..KK....',
      '.......KGgK.KKKWWRRRRRRBKKWWK...',
      '.....KKBGBBKWGWKWWWWWWWWWKWWK...',
      '....KTBGBBTWGWTKKSKSSSKSKKRRKKK.',
      '...KTgTTTTTTTTTKWSSSRSSSWKRRKBBK',
      '..KTggTTTTTTTTTKWWWWWWWWWRRKBGBK',
      '.KKTgTTTTTTTTTTRWWWWWWWWRRKKBBBK',
      'KBBTTTTTTTTTTTTRRWWWWWWRRRKBBKK.',
      'KBBTTTTTTTTTTTTRRRWWWWRRRRKBBK..',
      'KBRRRRRRRRRRRRRRRRRRRRRRRRRBBK..',
      'KBGGGGGGGGGGGGGGGGGGGGGGGGGGBK..',
      'KBBBBBBBBBBBBBBBBBBBBBBBBBBBBK..',
      '.KBBBggggggggggggggggggggBBBBK..',
      '.KBBBBBBBBBBBBBBBBBBBBBBBBBBKGK.',
      '..KKBBBBBBBBBBBBBBBBBBBBBBBK.KGK',
      '.K..KKKgKKKKKKKKKKKKKgKKKKK..KGK',
      'KGKKKKKgKKKKKKKKKKKKKgKKKKKKKGK.',
      '.KGGGGGGGGGGGGGGGGGGGGGGGGGGGK..',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKKK...',
    ],
  ],
}

/**
 * 날아가는 루돌프 24×16 — 옆모습, 오른쪽을 향한다. 프레임 2장: 다리를 뻗었다/모았다(fps 6 안팎 권장).
 * 팔레트 키 N = 빨간 코(PX.nose). 썰매 앞에 두면 썰매를 끄는 모습이 된다.
 */
export const rudolph: Sprite = {
  w: 24,
  h: 16,
  palette: {
    K: PX.outline,
    T: PX.brown,
    t: PX.brownDark,
    L: PX.brownLight,
    C: PX.cream,
    N: PX.nose,
    R: PX.berry,
    G: PX.gold,
  },
  frames: [
    [
      '..............K.K..K.K..',
      '.............KLKLKKLKLK.',
      '.............KLLLKKLLLK.',
      '..............KLK..KLK..',
      '.............KKLLKKLLK..',
      '............KtTTTTTTKK..',
      '...KK........KTTTTKTTTK.',
      '..KCCKKKKKKKKKTTTTTLLLNK',
      '...KCCTTTTTTTRRRTTLLLKK.',
      '....KTTTTTTTTTTGTTLKK...',
      '....KTTTTTTTTTTTTTK.....',
      '....KtTLLLLLLLLTTTK.....',
      '..KKtttKLLLLLLKKTTK.....',
      '.KttKKK.KKKKKK.KtTtK....',
      'KttK............KKttK...',
      '.KK...............KK....',
    ],
    [
      '..............K.K..K.K..',
      '.............KLKLKKLKLK.',
      '.............KLLLKKLLLK.',
      '..............KLK..KLK..',
      '.............KKLLKKLLK..',
      '............KtTTTTTTKK..',
      '...KK........KTTTTKTTTK.',
      '..KCCKKKKKKKKKTTTTTLLLNK',
      '...KCCTTTTTTTRRRTTLLLKK.',
      '....KTTTTTTTTTTGTTLKK...',
      '....KTTTTTTTTTTTTTK.....',
      '....KtTLLLLLLLLTTTK.....',
      '....KtTtKLLLLLKTTtK.....',
      '.....KtTtKKKKKtTtK......',
      '......KttK..KttKK.......',
      '.......KK....KK.........',
    ],
  ],
}

/** 루돌프 얼굴 12×12 (정면). 프레임 2장: 코가 밝게(N = PX.nose) / 어둡게(n = PX.berryLight) 깜빡인다. */
export const rudolphHead: Sprite = {
  w: 12,
  h: 12,
  palette: {
    K: PX.outline,
    T: PX.brown,
    t: PX.brownDark,
    L: PX.brownLight,
    C: PX.cream,
    N: PX.nose,
    n: PX.berryLight,
  },
  frames: [
    [
      'KLKLK..KLKLK',
      '.KLLK..KLLK.',
      '..KLKKKKLK..',
      '.KKTTTTTTKK.',
      'KtTTTTTTTTtK',
      '.KTTKTTKTTK.',
      '.KTTTTTTTtK.',
      '..KTLLLLtK..',
      '..KLLCNLLK..',
      '..KLNNNNLK..',
      '...KLNNLK...',
      '....KKKK....',
    ],
    [
      'KLKLK..KLKLK',
      '.KLLK..KLLK.',
      '..KLKKKKLK..',
      '.KKTTTTTTKK.',
      'KtTTTTTTTTtK',
      '.KTTKTTKTTK.',
      '.KTTTTTTTtK.',
      '..KTLLLLtK..',
      '..KLLCnLLK..',
      '..KLnnnnLK..',
      '...KLnnLK...',
      '....KKKK....',
    ],
  ],
}

/** 눈사람 16×20 — 실크햇, 베리색 목도리, 당근 코, 나뭇가지 팔. */
export const snowman: Sprite = {
  w: 16,
  h: 20,
  palette: {
    K: PX.outline,
    W: PX.white,
    C: PX.cream,
    c: PX.mist,
    O: PX.orange,
    B: PX.berry,
    H: PX.night400,
    T: PX.brown,
  },
  frames: [
    [
      '.....KKKKKK.....',
      '....KHHHHHHK....',
      '....KHHHHHHK....',
      '...KKBBBBBBKK...',
      '..KHHHHHHHHHHK..',
      '...KKWCCCCcKK...',
      '...KWCKCCKCcK...',
      '...KCCCOOOOcK...',
      '...KCKCCCCKcK...',
      '.K.KKCCKKCcKK.K.',
      'KTKBBBBBBBBBBKTK',
      'TKKWBBCCCCCCcKKT',
      'KTWCBBCCKCCCccTK',
      '.KCCBBCCCCCCccK.',
      'KCCCCCCCKCCCcccK',
      'KCCCCCCCCCCCcccK',
      'KCCCCCCCKCCCcccK',
      '.KcCCCCCCCCcccK.',
      '..KccccccccccK..',
      '...KKKKKKKKKK...',
    ],
  ],
}

/** 산타 모자 12×10 — 흰 털 테두리와 방울 (1위 팀 점수 카드에 얹는다). */
export const santaHat: Sprite = {
  w: 12,
  h: 10,
  palette: {
    K: PX.outline,
    R: PX.santaRed,
    r: PX.berry,
    L: PX.berryLight,
    W: PX.cream,
    w: PX.mist,
  },
  frames: [
    [
      '....KKKK....',
      '...KRRRrKKK.',
      '..KLRRRRrWWK',
      '..KLRRRRRWwK',
      '.KLRRRRRRrK.',
      '.KLRRRRRRRrK',
      'KLRRRRRRRRrK',
      'KWWWWWWWWWwK',
      'KwWWWWWWWwwK',
      '.KKKKKKKKKK.',
    ],
  ],
}

/** 작은 금 왕관 8×5 (외곽선 없음, 글자 옆에 쓰기 좋은 크기). */
export const crown: Sprite = {
  w: 8,
  h: 5,
  palette: {
    Y: PX.goldLight,
    G: PX.gold,
    g: PX.goldDark,
    R: PX.berryLight,
  },
  frames: [
    [
      'Y..YG..G',
      'YY.YG.Gg',
      'YGGGGGGg',
      'GRGGGGRg',
      'gggggggg',
    ],
  ],
}

/** 초승달 16×16 — 크림색, 안쪽 가장자리는 옅은 금색. */
export const moon: Sprite = {
  w: 16,
  h: 16,
  palette: {
    K: PX.outline,
    W: PX.white,
    C: PX.cream,
    Y: PX.goldLight,
  },
  frames: [
    [
      '.....KKKK.......',
      '...KKWWWYK......',
      '..KWWWYKK.......',
      '.KWWCYK.........',
      '.KWCCYK.........',
      'KWCCYK..........',
      'KWCCYK..........',
      'KWCCYK..........',
      'KWCCYK..........',
      'KWCYCYK.........',
      'KCCCCYK.........',
      '.KCCCCYK........',
      '.KCCCYYYKKKK....',
      '..KCCCCCYYYYK...',
      '...KKCCCCCKK....',
      '.....KKKKK......',
    ],
  ],
}

/** 눈 덮인 오두막 24×20 — 지붕과 굴뚝에 쌓인 눈, 금색으로 불 켜진 창, 문. */
export const house: Sprite = {
  w: 24,
  h: 20,
  palette: {
    K: PX.outline,
    C: PX.cream,
    c: PX.mist,
    B: PX.berry,
    T: PX.brownLight,
    t: PX.brown,
    Y: PX.goldLight,
    G: PX.gold,
  },
  frames: [
    [
      '...............KKKK.....',
      '..............KCCCCK....',
      '.....KKKKKKKKKKBBBtK....',
      '....KCCCCCCCCCCBBBtCK...',
      '...KCCCCCCCCCCCCCCCCCK..',
      '..KCCCCCCCCCCCCCCCCCCcK.',
      '.KcBBBBCCCBBBBBCCCBBBBcK',
      '.KBBBBBBBBBBBBBBBBBBBBBK',
      'KBBBBBBBBBBBBBBBBBBBBBBB',
      'KCcCCcCCcCCcCCcCCcCCcCCK',
      '.KKTTTTTTTTTTTTTTTTTtKK.',
      '..KTttttttttttttttttTK..',
      '..KTTYYYYTTTTTTYYYYTtK..',
      '..KTTYGYGTTtttTYGYGTtK..',
      '..KTTYYYYTTtYtTYYYYTtK..',
      '..KTTYGYGTTtttTYGYGTtK..',
      '..KTTTTTTTTtttTTTTTTtK..',
      '..KTtttttttttGtttttttK..',
      '.KKTTTTTTTTtttTTTTTTtKK.',
      'KCCCCCCCCCCCCCCCCCCCCCCK',
    ],
  ],
}

/* 음악 */

/** 8분음표 8×11 — 노래가 나오는 동안 둥둥 떠오른다. 팔레트 키: K 외곽선, G 음표, Y 하이라이트 (G·Y를 바꿔 칠할 수 있다) */
export const note: Sprite = {
  w: 8,
  h: 11,
  palette: { K: PX.outline, G: PX.gold, Y: PX.goldLight },
  frames: [
    [
      '....KK..',
      '....KYK.',
      '....KGYK',
      '....KGKK',
      '....KG..',
      '....KG..',
      '....KG..',
      '.KKKKG..',
      'KYYGGG..',
      'KGGGGK..',
      '.KKKK...',
    ],
  ],
}

export const SPRITES = {
  gift,
  giftOpen,
  giftLid,
  ornament,
  stocking,
  bell,
  candyCane,
  star,
  drum,
  gingerbread,
  tree,
  santa,
  sleigh,
  rudolph,
  rudolphHead,
  snowman,
  santaHat,
  crown,
  moon,
  house,
  note,
} satisfies Record<string, Sprite>

export type SpriteName = keyof typeof SPRITES

/** 게임판 칸에 장르(행) 순서대로 돌려 쓰는 크리스마스 물건 */
export const CELL_OBJECTS: SpriteName[] = ['gift', 'ornament', 'stocking', 'bell', 'candyCane', 'star', 'drum', 'gingerbread']
