/** 앱 전체에서 쓰는 데이터 구조 */

export type Id = string

/** 장르 또는 연도 구간. 이름을 바꿔도 곡이 따라가도록 id로 연결한다. */
export interface Category {
  id: Id
  name: string
}

/** 재생 버튼 한 개: N초 듣고 맞히면 points점 */
export interface ClipRule {
  seconds: number
  points: number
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
  /** 짧은 것부터 정렬해서 저장한다. 첫 번째가 가장 높은 점수. */
  clips: ClipRule[]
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
   * 지금까지 들려준 가장 긴 재생 버튼의 번호 (clips 배열 인덱스).
   * -1이면 아직 안 들려줌 → 첫 번째(최고) 점수.
   * 재생 버튼 말고 자유 재생·탐색을 하면 마지막(최저) 점수로 내려간다.
   * 정답 공개 뒤에는 바뀌지 않는다.
   */
  tier: number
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
