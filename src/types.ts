/** 앱 전체에서 쓰는 데이터 구조 */

export type Id = string

/** 장르 또는 연도 구간. 이름을 바꿔도 곡이 따라가도록 id로 연결한다. */
export interface Category {
  id: Id
  name: string
}

export interface Team {
  id: Id
  name: string
}

export interface Song {
  id: Id
  genreId: Id
  eraId: Id
  /** 사용자가 붙여넣은 원래 링크 */
  url: string
  /** 유튜브 영상 id (11자) */
  videoId: string
  /** 인트로 시작 지점 (초) */
  start: number
  /** 하이라이트 시작 지점 (초). 있으면 누가 맞혔을 때 여기서부터 settings.highlightSeconds초 틀어 준다. */
  highlight?: number
  title: string
  artist: string
  /** 칸 안에서 정답표 번호를 매길 때 쓰는 등록 순서 */
  createdAt: number
}

/**
 * 모두가 보는 화면(게임 화면 창, 한 화면 모드)에 점수를 얼마나 보여 줄지.
 * all: 점수 공개, leader: 1등 팀만 표시 (점수는 숨김), hidden: 점수도 1등도 숨김.
 * 진행자 화면 모드의 진행자 창은 늘 다 보여 준다.
 */
export type ScoreVisibility = 'all' | 'leader' | 'hidden'

/**
 * 우승 조건. target: 목표 점수에 먼저 닿은 팀이 바로 우승,
 * host: 점수와 상관없이 계속하다가 진행자가 '게임 끝내기'를 누를 때 1등(동점이면 공동)이 우승.
 * 어느 쪽이든 '게임 끝내기'로 그때 1등을 우승으로 하고 끝낼 수 있다.
 */
export type WinRule = 'target' | 'host'

/**
 * 모두가 보는 게임 화면의 모양 (한 화면 모드 · 게임 화면(TV) 창에 같이 쓴다).
 * market: 크리스마스 마켓 그림 무대 (한 화면 모드는 아래 진행 매대로 진행),
 * classic: 밤하늘 배경의 게임판·점수판 (한 화면 모드는 문제를 창으로 띄워 진행).
 */
export type ScreenStyle = 'market' | 'classic'

export interface Settings {
  genres: Category[]
  eras: Category[]
  /** 재생 버튼 길이(초). 짧은 것부터 정렬해서 저장한다. */
  clipSeconds: number[]
  /** 정답 하나에 주는 점수 (몇 초를 듣고 맞혔는지와 상관없이 같다) */
  pointsPerAnswer: number
  /** 누가 맞혔을 때 하이라이트를 틀어 주는 길이(초). 하이라이트를 넣어 둔 곡만 튼다. */
  highlightSeconds: number
  /** 이 점수에 먼저 도달한 팀이 우승 (winRule이 'target'일 때) */
  targetScore: number
  /** 우승 조건 (예전 저장 데이터에는 없어서 불러올 때 'target'으로 채운다) */
  winRule: WinRule
  /** 모두가 보는 화면의 점수 공개 범위 (예전 저장 데이터에는 없어서 불러올 때 'all'로 채운다) */
  scoreVisibility: ScoreVisibility
  /** 게임 화면 모양 (예전 저장 데이터에는 없어서 불러올 때 'market'으로 채운다) */
  screenStyle: ScreenStyle
}

/** 저장·내보내기·클라우드 저장 단위 */
export interface Library {
  settings: Settings
  teams: Team[]
  songs: Song[]
}

/** single: 한 화면 모드, presenter: 진행자 화면(노트북) + 게임 화면(모니터) */
export type GameMode = 'single' | 'presenter'

export interface QuestionResult {
  teamId: Id | 'none'
  points: number
}

/** 문제를 열 때 칸에 뽑을 곡이 여러 개면 보여 주는 공 뽑기 연출 */
export interface DrawState {
  /** 추첨기에 넣은 곡 (뽑힌 곡 포함). 공에는 정답표 번호가 붙는다. */
  songIds: Id[]
}

/** 지금 열려 있는 문제 */
export interface QuestionState {
  songId: Id
  genreId: Id
  eraId: Id
  /**
   * 지금까지 누른 가장 긴 재생 버튼의 번호 (clipSeconds 인덱스). -1이면 아직 안 누름.
   * 점수와는 상관없고, 재생 버튼에 "들었음"을 표시하는 데 쓴다.
   */
  tier: number
  /** 재생 버튼·자유 재생·위치 이동으로 한 번이라도 소리를 들려줬는지 (예전 저장 상태에는 없을 수 있다) */
  played?: boolean
  revealed: boolean
  /** 맞힌 팀이 정해지면 채워진다. 이때 점수와 차례가 이미 반영돼 있다. */
  result: QuestionResult | null
  /** 문제를 열 때마다 1씩 오르는 번호 (애니메이션 트리거용) */
  seq: number
  /**
   * 공 뽑기 연출 중이면 채워진다 (곡은 이미 정해져 있고, 화면에서 공이 나오는 모습만 보여 준다).
   * 진행하는 창이 연출 시간이 지나거나 건너뛰면 지운다. 재생·정답 공개·정답 처리를 해도 지워진다.
   */
  draw?: DrawState | null
}

/** 점수가 바뀔 때마다 점수판 애니메이션을 띄우기 위한 이벤트 */
export interface ScoreEvent {
  nonce: number
  teamId: Id
  delta: number
}

/** 진행 기록 한 줄 */
export interface LogEntry {
  /** 게임 안에서 하나뿐인 번호 (1부터) */
  id: number
  /**
   * answer: 문제 결과 (맞힘·아무도 못 맞힘)
   * skip: 들려줬거나 정답을 본 뒤 "랜덤 뽑기"로 넘긴 곡 (아직 안 들려준 곡은 다시 뽑힐 수 있어서 기록하지 않는다)
   * adjust: 점수판에서 직접 고친 점수
   */
  kind: 'answer' | 'skip' | 'adjust'
  teamId: Id | 'none'
  /** answer: 받은 점수(못 맞히면 0), adjust: 더하거나 뺀 점수, skip: 0 */
  points: number
  songId: Id | null
  /** 그때의 곡 제목·가수 (곡이 지워져도 기록에 남게) */
  title: string
  artist: string
  genreId: Id | null
  eraId: Id | null
  /** 정답을 공개한 뒤 처리했는지 (아니면 한 화면 모드의 기록 창에서 제목을 가린다) */
  revealed: boolean
  /** 무효 처리됨: 받은 점수는 취소되고 곡은 다시 뽑힐 수 있다 */
  voided: boolean
}

/** 되돌리기로 돌아갈 게임 상태 */
export interface GameCore {
  scores: Record<Id, number>
  usedSongIds: Id[]
  turnIndex: number
  /** 그때 차례였던 팀 (그 뒤에 팀 순서가 바뀌어도 같은 팀으로 돌아가게) */
  turnTeamId: Id | null
  current: QuestionState | null
  /**
   * 그때 기록 길이. 기록 전체를 복사해 두면 저장 데이터가 금방 커지므로,
   * 되돌릴 때 이 길이 뒤로 붙은 줄만 떼어 낸다 (되돌리기는 늘 최근 것부터라 앞부분은 그대로다).
   */
  logLength: number
  /** 그 일이 고친 기록 한 줄의 원래 모습 (맞힌 팀 바꾸기·무효 처리만) */
  logEntryBefore: LogEntry | null
  winnerTeamId: Id | null
  winnerDismissed: boolean
}

/**
 * award: 맞힌 팀(또는 아무도 못 맞힘)을 골라 결과를 띄움 (정답이 공개된다)
 * pass: 들려준 문제를 그냥 닫으면서 "아무도 못 맞힘" 처리 (정답은 공개되지 않는다)
 */
export type UndoKind = 'open' | 'reroll' | 'cancel' | 'award' | 'pass' | 'adjust' | 'turn' | 'reassign' | 'void'

/** 되돌리기 한 칸: 무엇을 했는지 + 하기 직전의 게임 상태 */
export interface UndoEntry {
  kind: UndoKind
  /** 사람이 읽을 설명 ("정답 처리 (2팀 +100점)") */
  label: string
  /** 관련 곡 (문제 창의 되돌리기가 "이 문제의 정답 처리"인지 확인할 때) */
  songId: Id | null
  before: GameCore
}

export interface GameState {
  /** 진행 중인 게임이 있는지 (메뉴의 "이어하기") */
  active: boolean
  mode: GameMode
  scores: Record<Id, number>
  /** 이번 게임에서 이미 나온 곡 (다시 안 나옴) */
  usedSongIds: Id[]
  /** 칸을 고를 차례인 팀 (teams 배열 인덱스, teams.length로 나눈 나머지로 읽는다) */
  turnIndex: number
  current: QuestionState | null
  /** 진행 기록 (정답 처리, 넘긴 곡, 점수 조정) */
  log: LogEntry[]
  /** 기록 번호를 매기는 데 쓴다 (게임 안에서 줄지 않음) */
  logSeq: number
  /** 되돌리기 (최근 것이 끝). 게임 화면 창으로는 보내지 않는다. */
  undoStack: UndoEntry[]
  winnerTeamId: Id | null
  /** 우승 화면을 닫고 계속하는 중 */
  winnerDismissed: boolean
  /**
   * 진행자가 '게임 끝내기'로 끝냄: 그때 1등(동점이면 모두)이 우승 화면에 나온다.
   * 우승 화면의 '계속하기'로 풀린다. 되돌리기 대상은 아니다 (예전 저장 상태에는 없을 수 있다).
   */
  finished?: boolean
  lastScoreEvent: ScoreEvent | null
  /** 문제를 열 때마다 증가 */
  questionSeq: number
}

/** 게임 화면 창으로 보내는 게임 상태 (되돌리기 기록은 빼고) */
export type SyncedGameState = Omit<GameState, 'undoStack'>
