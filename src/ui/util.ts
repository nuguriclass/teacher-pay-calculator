import { monthHighlights, type SalaryResult } from '../calc'

/** 오늘이 계산 연도 안이면 이번 달, 아니면 1월 */
export function currentMonthIndex(year: number): number {
  const now = new Date()
  return now.getFullYear() === year ? now.getMonth() : 0
}

/** 보통 달(상여가 붙지 않는 만근 달)의 실수령액: 그런 달들의 중앙값 */
export function typicalNet(r: SalaryResult): number {
  const regular = r.netPay.months.filter((_, i) => r.pay.base.months[i] > 0 && monthHighlights(r, i).length === 0 && r.workDays[i] >= r.fullDays[i])
  if (!regular.length) return r.averageNetPay
  const sorted = [...regular].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

export const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)
export function monthOptions(none?: string) {
  const opts: { value: number; label: string }[] = MONTHS.map((m) => ({ value: m, label: `${m}월` }))
  return none ? [{ value: 0, label: none }, ...opts] : opts
}
