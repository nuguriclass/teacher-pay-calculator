import { useState } from 'react'

/** 태어난 해·월('앞으로' 카드의 정년 계산용). 이 기기 브라우저에만 기억하고 공유 링크에는 넣지 않는다 */
export interface Birth {
  year: number
  month: number
}
export const BIRTH_KEY = 'teacher-pay:birth'

export function readBirth(raw: string | null, thisYear: number): Birth | null {
  if (!raw) return null
  try {
    const b = JSON.parse(raw) as Partial<Birth>
    const year = Number(b.year)
    const month = Number(b.month)
    if (!Number.isInteger(year) || !Number.isInteger(month)) return null
    if (year < thisYear - 80 || year > thisYear - 15 || month < 1 || month > 12) return null
    return { year, month }
  } catch {
    return null
  }
}

export function useBirth(thisYear: number): [Birth | null, (b: Birth | null) => void] {
  const [birth, setBirth] = useState<Birth | null>(() => {
    try {
      return readBirth(localStorage.getItem(BIRTH_KEY), thisYear)
    } catch {
      return null
    }
  })
  const set = (b: Birth | null) => {
    setBirth(b)
    try {
      if (b) localStorage.setItem(BIRTH_KEY, JSON.stringify(b))
      else localStorage.removeItem(BIRTH_KEY)
    } catch {
      // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다
    }
  }
  return [birth, set]
}
