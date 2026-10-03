import { MAX_GRADE, MIN_GRADE, monthHighlights, monthlyGrades, monthlyYears, monthlyYearsStandard, type CalcMode, type SalaryInput, type SalaryResult } from '../calc'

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


/** 계산 방식에 맞는 월별 재직년수 */
export function yearsFor(input: SalaryInput, mode: CalcMode): number[] {
  return mode === 'compat' ? monthlyYears(input, monthlyGrades(input)) : monthlyYearsStandard(input)
}

/** cur 달의 호봉이 target이 되는 1월 호봉 (가장 가까운 값). 없으면 null */
export function janGradeFor(input: SalaryInput, cur: number, target: number): number | null {
  let best: number | null = null
  for (let g0 = MIN_GRADE; g0 <= MAX_GRADE; g0++) {
    if (monthlyGrades({ ...input, grade: g0 })[cur] !== target) continue
    if (best === null || Math.abs(g0 - input.grade) < Math.abs(best - input.grade)) best = g0
  }
  return best
}

/** cur 달의 재직년수가 target이 되는 1월 재직년수. 없으면 null */
export function janYearsFor(input: SalaryInput, cur: number, target: number, mode: CalcMode): number | null {
  for (let y0 = Math.max(0, target - 2); y0 <= target + 2; y0++) {
    if (yearsFor({ ...input, years: y0 }, mode)[cur] === target) return y0
  }
  return null
}

/** 지금 달에 고를 수 있는 호봉 목록 */
export function reachableGrades(input: SalaryInput, cur: number): number[] {
  const out = new Set<number>()
  for (let g0 = MIN_GRADE; g0 <= MAX_GRADE; g0++) out.add(monthlyGrades({ ...input, grade: g0 })[cur])
  return [...out].filter((g) => g >= MIN_GRADE && g <= MAX_GRADE).sort((a, b) => a - b)
}

/**
 * 승급월·1정 반영월처럼 호봉 흐름을 바꾸는 값을 고칠 때, '지금 호봉·지금 재직년수'는 그대로 두고 1월 값을 다시 맞춘다.
 * 맞출 수 없으면(범위 밖) 1월 값을 그대로 둔다.
 */
export function reanchor(input: SalaryInput, patch: Partial<SalaryInput>, cur: number, mode: CalcMode): Partial<SalaryInput> {
  const curGrade = monthlyGrades(input)[cur]
  const curYears = yearsFor(input, mode)[cur]
  const next = { ...input, ...patch }
  const g0 = janGradeFor(next, cur, curGrade)
  const withG = { ...next, grade: g0 ?? next.grade }
  const y0 = janYearsFor(withG, cur, curYears, mode)
  return { ...patch, grade: withG.grade, years: y0 ?? next.years }
}

/**
 * '지금 호봉'·'지금 재직년수'를 바꾸는 값을 만든다 (1월 값으로 변환).
 * 지금 승급월로는 나올 수 없는 값이면(예: 3월에 오른 뒤인데 지금 8호봉·0년 = 올해 임용) 승급월을 '올해는 오르지 않음'으로 바꿔 맞춘다.
 * 그래도 안 되면 null.
 */
export function setCurrentValues(
  input: SalaryInput,
  cur: number,
  mode: CalcMode,
  target: { grade?: number; years?: number },
): { patch: Partial<SalaryInput>; stepCleared: boolean } | null {
  const tryWith = (base: SalaryInput): Partial<SalaryInput> | null => {
    let next = base
    if (target.grade !== undefined) {
      const g0 = janGradeFor(next, cur, target.grade)
      if (g0 === null) return null
      next = { ...next, grade: g0 }
    }
    if (target.years !== undefined) {
      const y0 = janYearsFor(next, cur, target.years, mode)
      if (y0 === null) return null
      next = { ...next, years: y0 }
    }
    return { grade: next.grade, years: next.years, stepMonth: next.stepMonth }
  }
  const direct = tryWith(input)
  if (direct) return { patch: direct, stepCleared: false }
  if (input.stepMonth === null) return null
  const noStep = { ...input, ...reanchor(input, { stepMonth: null }, cur, mode) }
  const p = tryWith(noStep)
  return p ? { patch: p, stepCleared: true } : null
}
