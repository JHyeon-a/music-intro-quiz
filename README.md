<div align="center">

<img src="docs/screenshots/intro.png" alt="인트로 퀴즈 시작 화면: 밤하늘 아래 픽셀 마을과 '인트로 퀴즈' 타이틀" width="820">

# 🎄 인트로 퀴즈

**노래 앞부분만 듣고 제목을 맞히는 팀 대항 파티 게임**<br>
크리스마스 밤하늘 + 16비트 픽셀 게임 감성

[![Deploy](https://github.com/JHyeon-a/music-intro-quiz/actions/workflows/deploy.yml/badge.svg)](https://github.com/JHyeon-a/music-intro-quiz/actions/workflows/deploy.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)

### [▶ 바로 플레이하기](https://jhyeon-a.github.io/music-intro-quiz/)

</div>

---

## 목차

- [스크린샷](#-스크린샷)
- [주요 기능](#-주요-기능)
- [게임 방법](#-게임-방법)
- [진행 모드](#-진행-모드)
- [직접 실행하기](#-직접-실행하기)
- [배포](#-배포)
- [기술 스택](#-기술-스택)
- [프로젝트 구조](#-프로젝트-구조)
- [크레딧](#-크레딧)

## 📸 스크린샷

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/board.png" alt="게임판: 장르×연도 칸마다 크리스마스 물건과 남은 곡 수, 위에는 팀 점수판"></td>
    <td width="50%"><img src="docs/screenshots/question.png" alt="문제 창: 노래가 나오는 동안 루돌프가 끄는 썰매가 날아가는 애니메이션"></td>
  </tr>
  <tr>
    <td align="center"><b>게임판</b><br>칸을 고르면 그 칸의 곡 중 하나를 랜덤 출제</td>
    <td align="center"><b>문제 창</b><br>노래가 나오는 동안 크리스마스 애니메이션</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/presenter.png" alt="진행자 화면: 점수판, 작은 게임판, 다음 차례와 진행 팁"></td>
    <td><img src="docs/screenshots/tv.png" alt="게임 화면(TV): 모니터에 꽉 차는 점수판과 게임판"></td>
  </tr>
  <tr>
    <td align="center"><b>진행자 화면 (노트북)</b><br>정답과 조작 버튼은 진행자에게만 표시</td>
    <td align="center"><b>게임 화면 (TV·모니터)</b><br>관객용 화면, 음악도 여기서 재생</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/menu.png" alt="메인 메뉴: 트리와 산타 사이의 게임식 메뉴"></td>
    <td><img src="docs/screenshots/winner.png" alt="우승 화면: 불꽃놀이와 우승 팀 이름, 최종 순위"></td>
  </tr>
  <tr>
    <td align="center"><b>메인 메뉴</b></td>
    <td align="center"><b>우승 화면</b></td>
  </tr>
</table>

## ✨ 주요 기능

- **장르 × 연도 게임판**: 칸마다 여러 곡을 등록해 두면, 칸을 고를 때 아직 안 나온 곡 중 하나를 랜덤 출제. 한 게임 안에서 곡 중복 없음
- **공 뽑기 연출**: 곡이 여러 개인 칸은 유리 추첨기에서 번호 공(정답표 번호)이 나오는 2초짜리 연출로 출제. `건너뛰기` 버튼이나 `Space`로 바로 넘어가기
- **랜덤 뽑기**: 같은 칸에서 다시 랜덤으로 뽑기. 아직 안 들려준 곡이면 지금 곡도 다시 나올 수 있어서 몇 번이든 뽑을 수 있음 (이미 들려줬거나 정답을 본 곡은 빼고 뽑음)
- **3초 · 5초 · 10초 듣기**: 유튜브 영상의 원하는 지점(인트로 시작)부터 정해진 길이만 재생. 정답 점수와 듣기 길이는 설정에서 변경 가능
- **정답 하이라이트**: 곡마다 하이라이트 지점을 넣어 두면, 누가 맞혔을 때 그 부분을 재생 (길이는 설정, 기본 6초). 안 넣은 곡은 재생 없음
- **광고 미리 넘기기**: 문제가 열리면 선물 상자 덮개 밑에서 영상을 소리 없이 미리 재생. 유튜브 광고가 나오면 조용히 흘려보내고, 진짜 곡이 확인되면 시작 지점에 멈춘 뒤 소리 복구. 그동안 재생 버튼은 잠시 잠금 (보통 1~3초, 광고가 길면 `기다리지 않고 재생` 가능)
- **우승 조건**: 목표 점수에 먼저 닿은 팀이 바로 우승하는 **목표 점수**, 목표 없이 진행하다가 진행자가 `게임 끝내기`를 누를 때 1등이 우승하는 **직접 끝내기** 중 선택. 1등이 동점이면 공동 우승. 목표 점수 규칙에서도 `게임 끝내기`로 중간에 마무리 가능, 우승 화면의 `계속하기`로 이어서 진행 가능
- **점수 비공개**: 게임 화면의 점수를 **모두 공개 · 1등만 · 비공개** 중 선택. 숨기면 맞혀도 `+100점` 대신 `정답!`, 우승 화면도 점수·순위 없이 우승 팀만 표시. 진행자 화면 모드의 진행자 화면에는 늘 점수 표시, 게임 중에도 진행자 화면에서 바로 변경 가능
- **두 가지 진행 모드**: 화면 하나로 진행하는 **한 화면 모드**, 노트북과 TV를 나눠 쓰는 **진행자 화면 모드**. 두 창은 서버 없이 실시간 동기화
- **게임 화면 모양 2가지**: 설정에서 **크리스마스 마켓 · 클래식** 중 선택. 한 화면 모드와 게임 화면(TV) 창에 같이 적용 (진행자 화면은 그대로)
  - 크리스마스 마켓: 별밤 마켓 그림 무대 위 게임판. 한 화면 모드는 아래 진행 매대로 진행
  - 클래식: 밤하늘 배경에 점수판·게임판. 한 화면 모드는 칸을 누르면 문제 창 표시
- **한 화면 모드 진행 매대** (크리스마스 마켓 모양): 게임 화면(TV)과 같은 장면 아래 나무 매대에 진행 버튼 모음
  - 게임판: 선물 칸을 눌러 문제 열기, 팀 점수판에 마우스를 올려 `+100` · `-100`, 차례 리본을 눌러 차례 변경
  - 문제: 윗판의 사탕 막대를 끌어 곡 위치 이동, 버튼마다 단축키 표시, `다른 곡` 버튼에 남은 곡 수 표시
  - 팀이 많으면 매대가 두 줄로 늘어나고 그만큼 장면이 낮아짐
- **화면마다 주소**: `#/menu`, `#/game`처럼 화면마다 주소가 있어서 브라우저 뒤로·앞으로 가기로 앱 안의 화면을 오가고, 새로고침해도 그 화면 유지
- **실수 대응**
  - **되돌리기**: 칸 열기, 랜덤 뽑기, 정답 처리, 점수 조정을 한 단계씩 취소. 정답 처리를 되돌리면 그 문제가 다시 열림
  - **문제 취소**: 칸을 잘못 열었을 때 그 곡을 다시 뽑힐 수 있는 상태로 복구
  - **진행 기록**: 이후 진행은 그대로 둔 채 지난 문제의 맞힌 팀 변경·무효 처리
  - **차례 정하기**: 게임 중에도 차례와 팀 순서 변경 가능
- **곡 관리**: 유튜브 링크와 시작 지점으로 곡 등록, 즉시 미리듣기. 칸별 곡 수 지도로 빈 칸 확인
- **정답표**: 한 화면 모드용, 칸별 번호가 붙은 정답 목록 인쇄·캡처
- **저장과 공유**: 브라우저 자동 저장, 파일 내보내기·불러오기. Supabase 연결 시 **코드 + 비밀번호**로 다른 기기에서도 불러오기 가능. 곡 목록은 브라우저에서 암호화한 뒤 업로드하므로 서버에서도 내용 확인 불가
- **크리스마스 픽셀 연출**: 썰매가 날아가는 시작 애니메이션, 노래 재생 중 바뀌는 장면 6가지, 정답 공개 꽃가루, 우승 불꽃놀이, 8비트 효과음. 픽셀 그림과 효과음 모두 직접 제작

## 🎮 게임 방법

1. **곡 등록**: `곡 관리`에서 장르·연도를 고르고 유튜브 링크, 노래 제목, 가수 입력. `전곡 재생`으로 듣다가 노래가 시작되는 곳에서 멈춘 뒤 `지금 위치를 시작 지점으로`를 누르면 간편. 맞혔을 때 들려줄 부분이 있으면 같은 방법으로 `지금 위치를 하이라이트로` (선택)
2. **팀 설정**: `설정`에서 팀 이름·순서, 정답 점수(기본 100점), 하이라이트 길이(기본 6초), 우승 조건(기본 목표 점수 1,000점), 점수 공개 범위(기본 모두 공개), 게임 화면 모양(기본 크리스마스 마켓) 지정
3. **게임 시작**: `게임 시작` → 진행 모드 선택
4. **문제 풀기**
   - 차례인 팀이 칸을 고르면 그 칸의 곡 중 하나를 랜덤 출제 (곡이 여러 개면 공 뽑기 연출)
   - 다른 곡으로 바꾸고 싶으면 `랜덤 뽑기` (한 화면 모드 마켓 모양은 `다른 곡`)
   - 곡 준비(광고 미리 넘기기)가 끝나면 진행자가 `3초 듣기` · `5초 듣기` · `10초 듣기`로 인트로 재생
   - 맞힌 팀을 고르면 점수 반영, 차례는 다음 팀으로. 하이라이트를 넣은 곡은 하이라이트 재생 (한 화면 모드 마켓 모양은 `정답 공개` 뒤에 맞힌 팀 버튼 표시)
   - 아무도 못 맞히면 `정답 공개` → `아무도 못 맞힘`
   - 결과는 저절로 닫히지 않음. 준비되면 `다음 문제`
5. **우승**: 목표 점수에 먼저 도달한 팀이 우승 🎆
   - 목표 전에 끝내거나 우승 조건이 `직접 끝내기`면 `게임 끝내기` → 그때 1등이 우승 (동점이면 공동 우승)
   - 우승 화면에서 `계속하기`로 이어서 진행, `새 게임`으로 처음부터

> 단축키 (문제 진행 중): `1`~`3` 듣기 · `Space` 재생/정지 (공 뽑기 중에는 건너뛰기) · `R` 정답 공개 · `Esc` 닫기

## 📺 진행 모드

| | 한 화면 모드 | 진행자 화면 모드 |
| --- | --- | --- |
| 화면 | 노트북 하나 (또는 화면 복제) | 노트북 + TV·모니터 (화면 **확장**) |
| 정답 확인 | 문제 화면의 `장르 · 연도 · 번호`로 미리 캡처해 둔 **정답표** 확인 | 노트북의 진행자 화면에만 정답 표시 |
| 음악 | 노트북에서 재생 | TV 쪽 게임 화면 창에서 재생 |

**진행자 화면 모드 준비**

1. 윈도우에서 <kbd>Win</kbd> + <kbd>P</kbd> → **확장** 선택
2. 진행자 화면에서 `게임 화면 열기` → 열린 창을 TV·모니터로 이동
3. 그 창을 한 번 클릭하면 전체 화면 전환 + 소리 재생 준비 완료

> 게임 화면 창이 다른 창에 완전히 가려지거나 최소화되면 브라우저 절전 기능 때문에 소리가 늦거나 안 날 수 있음. 진행자 화면 위쪽에 `게임 화면 가려짐`이 뜨면 게임 화면을 TV로 옮기거나, 화면이 하나일 때는 두 창을 나란히 배치

> 두 창은 같은 브라우저 안에서 [`BroadcastChannel`](https://developer.mozilla.org/docs/Web/API/BroadcastChannel)로 상태를 주고받으므로 별도 서버 불필요

## 🚀 직접 실행하기

**요구 사항**: [Node.js](https://nodejs.org) 20.19 이상 (권장: 26 LTS)

```bash
git clone https://github.com/JHyeon-a/music-intro-quiz.git
cd music-intro-quiz
npm install
npm run dev      # 개발 서버 → http://localhost:5173
```

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 (수정 사항 즉시 반영) |
| `npm run build` | 타입 검사 후 배포용 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과 미리보기 |
| `npm run lint` | Oxlint 검사 |

### 코드로 저장하기 (선택)

코드 + 비밀번호 저장 기능은 [Supabase](https://supabase.com) 무료 프로젝트 연결 시 활성화. 연결하지 않아도 나머지 기능은 모두 동작.

1. Supabase 프로젝트 생성 후 SQL Editor에서 [`supabase/migrations/0001_song_sets.sql`](supabase/migrations/0001_song_sets.sql) 실행
2. `.env.example`을 복사해 `.env.local` 생성 후 Project URL과 publishable 키 입력

자세한 순서와 보안 구조: [docs/supabase-setup.md](docs/supabase-setup.md)

## 📦 배포

`main` 브랜치에 push하면 [GitHub Actions](.github/workflows/deploy.yml)가 빌드 후 **GitHub Pages**로 자동 배포.

- 최초 1회: 저장소 **Settings → Pages → Source**를 `GitHub Actions`로 변경
- 코드로 저장하기 사용 시: **Settings → Secrets and variables → Actions → Variables**에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` 등록
- 하위 경로(`/music-intro-quiz/`)는 빌드 시 `BASE_PATH`로 자동 설정

## 🧰 기술 스택

| 분야 | 사용 기술 |
| --- | --- |
| 화면 | [React 19](https://react.dev), [TypeScript 7](https://www.typescriptlang.org) |
| 빌드 | [Vite 8](https://vite.dev), [Oxlint](https://oxc.rs) |
| 스타일 | [Tailwind CSS 4](https://tailwindcss.com) |
| 애니메이션 | [Motion](https://motion.dev), [canvas-confetti](https://github.com/catdad/canvas-confetti), 캔버스·CSS 픽셀 효과 |
| 상태 관리 | [Zustand](https://zustand.docs.pmnd.rs) (localStorage 저장) |
| 음악 재생 | [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) |
| 창 동기화 | BroadcastChannel |
| 클라우드 저장 | [Supabase](https://supabase.com) (선택), Web Crypto (PBKDF2 · HKDF · AES-GCM) |
| 효과음 | Web Audio API로 직접 합성 (음원 파일 없음) |

## 📁 프로젝트 구조

```text
music-intro-quiz/
├─ src/
│  ├─ components/
│  │  ├─ pixel/      # 픽셀 그림(산타·루돌프·트리 등)과 그림 컴포넌트
│  │  ├─ fx/         # 눈, 전구, 불꽃놀이, 화면 전환 효과
│  │  └─ ui/         # 버튼, 패널, 대화창 등 공통 부품
│  ├─ features/
│  │  ├─ intro/      # 시작 화면 애니메이션
│  │  ├─ menu/       # 메인 메뉴
│  │  ├─ game/       # 게임판, 점수판, 문제 장면(마켓·클래식), 한 화면 모드 진행 매대·문제 창, 진행 기록, 우승 화면
│  │  ├─ presenter/  # 진행자 화면, 게임 화면(TV) 창
│  │  ├─ songs/      # 곡 관리
│  │  ├─ settings/   # 설정
│  │  ├─ answers/    # 정답표
│  │  └─ cloud/      # 코드로 저장·불러오기
│  ├─ store/         # 게임 규칙과 상태 (Zustand)
│  ├─ sync/          # 두 창 동기화, 재생 명령
│  └─ lib/           # 유튜브 제어, 효과음, 암호화, 저장 형식
├─ supabase/migrations/  # 코드 저장용 DB 테이블·함수
├─ docs/                 # 설정 안내, 스크린샷
└─ .github/workflows/    # GitHub Pages 자동 배포
```

## 🙏 크레딧

- 폰트: [갈무리 (Galmuri)](https://github.com/quiple/galmuri) by quiple, [Pretendard](https://github.com/orioncactus/pretendard) by orioncactus (모두 [SIL Open Font License 1.1](https://openfontlicense.org))
- 픽셀 그림, 효과음, 애니메이션: 이 프로젝트를 위해 직접 제작
- 노래 음원은 저장소에 포함되지 않음. 게임은 등록한 유튜브 영상을 재생만 하며, 각 곡의 저작권은 해당 권리자에게 있음
