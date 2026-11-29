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
  title: string
  artist: string
  /** 칸 안에서 정답표 번호를 매길 때 쓰는 등록 순서 */
  createdAt: number
}

export interface Settings {
  genres: Category[]
  eras: Category[]
  /** 재생 버튼 길이(초). 짧은 것부터 정렬해서 저장한다. */
  clipSeconds: number[]
  /** 정답 하나에 주는 점수 (몇 초를 듣고 맞혔는지와 상관없이 같다) */
  pointsPerAnswer: number
  /** 이 점수에 먼저 도달한 팀이 우승 */
  targetScore: number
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
}

/** 점수가 바뀔 때마다 점수판 애니메이션을 띄우기 위한 이벤트 */
export interface ScoreEvent {
  nonce: number
  teamId: Id
  delta: number
}

export interface HistoryEntry {
  kind: 'answer' | 'adjust'
  teamId: Id | 'none'
  points: number
  songId: Id | null
  turnBefore: number
  winnerBefore: Id | null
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
  history: HistoryEntry[]
  winnerTeamId: Id | null
  /** 우승 화면을 닫고 계속하는 중 */
  winnerDismissed: boolean
  lastScoreEvent: ScoreEvent | null
  /** 문제를 열 때마다 증가 */
  questionSeq: number
}
