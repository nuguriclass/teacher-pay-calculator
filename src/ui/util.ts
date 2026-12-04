import { calculate, defaultInput, gradeLabel, man, TEACHER_TYPE_LABEL, won, MAX_GRADE, MIN_GRADE, monthHighlights, monthlyGrades, monthlyYears, monthlyYearsStandard, SPECIAL_CODE, specialAmount, type CalcMode, type SalaryInput, type SalaryResult, type SpecialAllowanceKind } from '../calc'
import type { YearData } from '../calc/data'
import { recurringDecember } from '../calc/monthly'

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

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)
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
  // 1) 승급월 해제 → 2) 승급월·1정 반영월 해제 순서로 맞춰 본다
  const candidates: Partial<SalaryInput>[] = [{ stepMonth: null }, { stepMonth: null, cert1Month: null }]
  for (const c of candidates) {
    if (Object.entries(c).every(([k, v]) => input[k as keyof SalaryInput] === v)) continue
    const next = { ...input, ...reanchor(input, c, cur, mode) }
    const p = tryWith(next)
    if (p) return { patch: { ...c, ...p }, stepCleared: true }
  }
  return null
}

/**
 * 새해 기준표가 나왔을 때 작년 입력을 올해로 넘긴다.
 * 1월 호봉 = 작년 12월 호봉, 재직년수 +1, 1정 반영은 이미 들어갔으므로 해제,
 * 작년 7~12월 근무 달 수 = 15일 이상 근무한 달, 근무 기간·명절 달·출근일수는 새해 기본값.
 */
export function rollToYear(input: SalaryInput, toYear: number): SalaryInput {
  const fresh = defaultInput(toYear)
  const dec = Math.min(MAX_GRADE, monthlyGrades(input)[11])
  const r = calculate(input, 'compat')
  const h2 = r.workDays.slice(6).filter((d) => d >= 15).length
  return {
    ...input,
    ...recurringDecember(input),
    year: toYear,
    grade: Number.isFinite(dec) ? dec : input.grade,
    years: input.years + 1,
    cert1Month: null,
    prevH2Months: h2,
    seolMonth: fresh.seolMonth,
    chuseokMonth: fresh.chuseokMonth,
    workStart: fresh.workStart,
    workEnd: fresh.workEnd,
    attendance: fresh.attendance,
    overtimeHours: fresh.overtimeHours,
    otherPay: fresh.otherPay,
    raiseRate: null,
    mealAllowance: input.mealAllowance === defaultInput(input.year).mealAllowance ? fresh.mealAllowance : input.mealAllowance,
    researchAllowance: input.researchAllowance === defaultInput(input.year).researchAllowance ? fresh.researchAllowance : input.researchAllowance,
  }
}

/**
 * 발령일을 바꿀 때 출근일수: 발령 달까지는 0 (시간외 정액분이 생기지 않도록).
 * 그 뒤 달이 0이면(앞서 더 늦은 발령일을 넣었다 고친 경우) 기본값으로 되돌린다. 그해 밖 날짜면 그대로.
 */
export function attendanceForStart(input: SalaryInput, start: string): number[] {
  if (start < `${input.year}-01-01` || start > `${input.year}-12-31`) return input.attendance
  const startIdx = Number(start.slice(5, 7)) - 1
  const def = defaultInput(input.year).attendance
  return input.attendance.map((a, i) => (i <= startIdx ? 0 : a === 0 ? def[i] : a))
}

/** m월에 근무하지 않았으면(본봉 0) 가장 가까운 근무한 달. 근무한 달이 없으면 m 그대로 */
export function nearestWorkedMonth(r: SalaryResult, m: number): number {
  const worked = (i: number) => r.grossPay.months[i] !== 0 || r.totalDeductions.months[i] !== 0
  if (worked(m)) return m
  for (let d = 1; d < 12; d++) {
    if (m - d >= 0 && worked(m - d)) return m - d
    if (m + d < 12 && worked(m + d)) return m + d
  }
  return m
}

/** 특수업무 수당 선택지 (자세히 설정·엑셀처럼 화면 공용) */
export function specialOptions(yd: YearData): { value: SpecialAllowanceKind; label: string }[] {
  const amounts = yd.allowance_codes.special_teacher_grade6_by_grade.map((t) => t.amount)
  return [
    { value: 'none', label: '해당 없음' },
    ...(['special', 'health', 'nutrition', 'counselor', 'librarian'] as const).map((k) => ({
      value: k,
      label: `${yd.allowance_codes.special_teacher[SPECIAL_CODE[k]].name} (${man(specialAmount(k, 0, yd))} 원)`,
    })),
    { value: 'practical', label: `실과 수당 (호봉별 ${man(Math.min(...amounts))}~${man(Math.max(...amounts))} 원)` },
  ]
}

const md = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`

/** 단계 제목 옆에 보이는 한 줄 요약 */
export function stepSummary(step: 1 | 2 | 3 | 4, input: SalaryInput): string {
  if (step === 1) return [TEACHER_TYPE_LABEL[input.teacherType], `1월 ${gradeLabel(input.grade)}`, `재직 ${input.years}년`, input.homeroom ? '담임' : '', input.departmentHead ? '부장' : ''].filter(Boolean).join(' · ')
  if (step === 2) return [input.familyAllowance ? `가족수당 ${won(input.familyAllowance)}` : '가족수당 없음', `급식비 ${won(input.mealAllowance)}`].join(' · ')
  if (step === 3) return [input.bonusGrade && input.bonusMonth ? `성과급 ${input.bonusGrade} ${input.bonusMonth}월` : '성과급 없음', `설 ${input.seolMonth}월·추석 ${input.chuseokMonth}월`, input.workStart.endsWith('-01-01') && input.workEnd.endsWith('-12-31') ? '1년 내내' : `${md(input.workStart)}~${md(input.workEnd)}`].join(' · ')
  return [`공제가족 ${input.taxDependents}명`, input.taxChildren ? `자녀 ${input.taxChildren}명` : '', `징수 ${Math.round(input.taxRate * 100)}%`].filter(Boolean).join(' · ')
}

/** 보통 달(목돈 없는 만근 달) 하나의 위치. 명세서 탭에서 '보통 달과 다른 항목'을 찾을 때 쓴다. 없으면 -1 */
export function typicalMonthIndex(r: SalaryResult): number {
  const target = typicalNet(r)
  const regular = r.netPay.months
    .map((v, i) => ({ v, i }))
    .filter(({ i }) => r.pay.base.months[i] > 0 && monthHighlights(r, i).length === 0 && r.workDays[i] >= r.fullDays[i])
  if (!regular.length) return -1
  return regular.reduce((best, x) => (Math.abs(x.v - target) < Math.abs(best.v - target) ? x : best)).i
}

/** 큰 금액을 '21억 4,356만 원'처럼 */
export function bigWon(n: number): string {
  if (!Number.isFinite(n)) return '-'
  const v = Math.round(n / 10000)
  const eok = Math.floor(v / 10000)
  const rest = v % 10000
  if (eok === 0) return `${rest.toLocaleString('ko-KR')}만 원`
  return rest ? `${eok}억 ${rest.toLocaleString('ko-KR')}만 원` : `${eok}억 원`
}
