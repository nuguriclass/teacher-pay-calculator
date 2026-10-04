import { useEffect, useRef, useState } from 'react'

/** 숫자가 바뀔 때 굴러가며 바뀐다(0.65초). '동작 줄이기'를 켠 기기에서는 바로 바뀐다 */
export function useCountUp(target: number, from = 0): number {
  const [shown, setShown] = useState(from)
  const last = useRef(from)
  useEffect(() => {
    const start = last.current
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce || start === target || typeof requestAnimationFrame === 'undefined') {
      last.current = target
      setShown(target)
      return
    }
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 650)
      const v = start + (target - start) * (1 - Math.pow(1 - k, 3))
      last.current = v
      setShown(k < 1 ? Math.round(v / 10) * 10 : target)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return shown
}
