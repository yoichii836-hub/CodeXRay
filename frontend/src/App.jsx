import { lazy, Suspense } from 'react'
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'framer-motion'
import { Route, Routes, useLocation } from 'react-router-dom'
import Loading from './components/Loading/Loading'
import Navbar from './components/Navbar/Navbar'
import About from './pages/About'
import Dashboard from './pages/Dashboard'
import ExecutionHistory from './pages/ExecutionHistory'
import Home from './pages/Home'
import NotFound from './pages/NotFound'

const CodeVisualizer = lazy(() => import('./pages/CodeVisualizer'))
const CodebaseScan = lazy(() => import('./pages/CodebaseScan'))
const CodebaseReview = lazy(() => import('./pages/CodebaseReview'))
const Learn = lazy(() => import('./pages/Learn'))

export default function App() {
  const location = useLocation()
  const reduceMotion = useReducedMotion()

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <Navbar />
        <main className="app-main">
          <Suspense fallback={<Loading />}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <Routes location={location}>
                  <Route path="/" element={<Home />} />
                  <Route path="/scan" element={<CodebaseScan />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/review" element={<CodebaseReview />} />
                  <Route path="/visualizer" element={<CodeVisualizer />} />
                  <Route path="/history" element={<ExecutionHistory />} />
                  <Route path="/learn" element={<Learn />} />
                  <Route path="/about" element={<About />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
        <footer className="app-footer">
          <span>CodeXRay</span>
          <span>Local execution · No API key required</span>
          <span>Made by Samir Ubhare</span>
          <a href="https://github.com/yoichii836-hub" target="_blank" rel="noopener noreferrer">GitHub</a>
        </footer>
      </div>
    </MotionConfig>
  )
}
