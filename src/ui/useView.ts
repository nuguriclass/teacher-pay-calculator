import { useState } from 'react'

/** 입력 화면 종류: '쉽게'(질문형) / '엑셀처럼'(엑셀 ver19와 같은 칸). 이 기기에만 기억한다 */
export type InputView = 'easy' | 'excel'
const KEY = 'teacher-pay:view'

export function useView(): [InputView, (v: InputView) => void] {
  const [view, setView] = useState<InputView>(() => {
    try {
      return localStorage.getItem(KEY) === 'excel' ? 'excel' : 'easy'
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
