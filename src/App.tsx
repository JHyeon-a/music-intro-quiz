import confetti from 'canvas-confetti'
import { motion } from 'motion/react'

function App() {
  return (
    <main className="grid min-h-dvh place-items-center bg-slate-950 text-white">
      <motion.button
        type="button"
        className="rounded-2xl bg-rose-600 px-8 py-5 text-2xl font-bold"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => confetti()}
      >
        인트로 퀴즈
      </motion.button>
    </main>
  )
}

export default App
