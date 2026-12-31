import { useEffect, useState } from 'react'

export function usePlayer(count, index, setIndex) {
  const [playing, setPlaying] = useState(false)
  const [delay, setDelay] = useState(700)

  useEffect(() => {
    if (!playing) return
    if (index >= count - 1) { setPlaying(false); return }
    const timer = setTimeout(() => setIndex(index + 1), delay)
    return () => clearTimeout(timer)
  }, [playing, index, count, delay, setIndex])

  useEffect(() => { if (!count) setPlaying(false) }, [count])

  const go = (next) => { setPlaying(false); setIndex(Math.max(0, Math.min(count - 1, next))) }
  const toggle = () => {
    if (!playing && index >= count - 1) setIndex(0)
    setPlaying(!playing)
  }
  return { playing, delay, setDelay, go, toggle }
}
