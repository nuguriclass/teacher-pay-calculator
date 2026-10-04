import { useState } from 'react'

/** 입력 화면 종류: '차례로 답하기'(단계 묶음) / '한 화면에 모두'(드롭다운 격자). 이 기기에만 기억한다 */
export type InputView = 'easy' | 'grid'
const KEY = 'teacher-pay:view'

export function useView(): [InputView, (v: InputView) => void] {
  const [view, setView] = useState<InputView>(() => {
    try {
      const v = localStorage.getItem(KEY)
      // 예전 이름('excel')으로 저장된 값도 '한 화면에 모두'로 읽는다
      return v === 'grid' || v === 'excel' ? 'grid' : 'easy'
    } catch {
      return 'easy'
    }
  })
  const set = (v: InputView) => {
    setView(v)
    try {
      localStorage.setItem(KEY, v)
    } catch {
      // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다
    }
  }
  return [view, set]
}
