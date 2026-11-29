import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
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

function ScreenFor({ view }: { view: View }) {
  const go = useUi((s) => s.go)
  switch (view) {
    case 'intro':
      return <IntroScreen onDone={() => go('menu')} />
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
