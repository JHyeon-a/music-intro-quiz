import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { PixelWipe } from './components/fx'
import { Toaster } from './components/ui'
import { AnswerSheetScreen } from './features/answers/AnswerSheetScreen'
import { CloudDialog } from './features/cloud/CloudDialog'
import { GameScreen } from './features/game/GameScreen'
import { IntroScreen } from './features/intro/IntroScreen'
import { MenuScreen } from './features/menu/MenuScreen'
import { AudienceScreen } from './features/presenter/AudienceScreen'
import { PresenterScreen } from './features/presenter/PresenterScreen'
import { SettingsScreen } from './features/settings/SettingsScreen'
import { SongsScreen } from './features/songs/SongsScreen'
import { useUi, type View } from './store/ui'
import { isAudienceWindow } from './sync/role'

/** START → 픽셀 블록 전환과 함께 메뉴로 (움직임 줄이기면 바로) */
const introDone = () => useUi.getState().transitionTo('menu')

function ScreenFor({ view }: { view: View }) {
  switch (view) {
    case 'intro':
      return <IntroScreen onDone={introDone} />
    case 'menu':
      return <MenuScreen />
    case 'game':
      return <GameScreen />
    case 'presenter':
      return <PresenterScreen />
    case 'songs':
      return <SongsScreen />
    case 'settings':
      return <SettingsScreen />
    case 'answers':
      return <AnswerSheetScreen />
  }
}

function MainApp() {
  const view = useUi((s) => s.view)
  const wipe = useUi((s) => s.wipe)
  const reduce = useReducedMotion()
  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.18 }}
        >
          <ScreenFor view={view} />
        </motion.div>
      </AnimatePresence>
      <CloudDialog />
      <Toaster />
      {/* 화면 전환 블록: 화면이 바뀌어도 남아 있도록 앱 맨 위에 둔다 (store/ui.ts transitionTo) */}
      <PixelWipe
        playing={wipe}
        onCovered={() => useUi.getState().commitTransition()}
        onDone={() => useUi.getState().endTransition()}
      />
    </>
  )
}

export default function App() {
  if (isAudienceWindow) {
    return (
      <>
        <AudienceScreen />
        <Toaster />
      </>
    )
  }
  return <MainApp />
}
