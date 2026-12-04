/**
 * 계산 엔진. 두 방식이 한 함수 calculateCore(input, d, excel)에 들어 있다.
 * - excel === true  → '엑셀과 같게'(compat): ver19 급여명세서 시트 C10:O49 수식을 1:1로 옮김.
 *   엑셀의 특이점도 그대로 재현하며, 각 특이점에는 [엑셀 특이점] 주석을 달았다.
 * - excel === false → '실제 방식(참고)'(standard): 특이점을 고치고 현행 규정을 쓴다. 근거는 docs/rules/계산규칙.md.
 * 엑셀 쪽을 고치면 tests/compat.test.ts(엑셀 정답지 1원 일치)가, 실제 방식 쪽을 고치면
 * tests/standard-snapshot.test.ts(결과 고정)가 바뀐 곳을 알려 준다. 의도한 변경이면 `npx vitest run -u`.
 * 행 번호 주석(// 15 정근수당 등)은 엑셀 급여명세서 시트의 행 번호다.
 */
import {
  baseSalary,
  CURRENT_YEAR,
  MAX_GRADE,
  rangeLookup,
  getYearData,
  overtimeUnit,
  pensionContribution,
  performanceBonus,
  simplifiedTax,
  standardSimplifiedTax,
  childTaxDeduction,
  withRaiseRate,
  type YearData,
} from './data'
import { round, roundDown, sum, xl } from './round'
import { monthSettings } from './monthly'
import {
  DEDUCTION_ITEMS,
  PAY_ITEMS,
  SETTLEMENT_ITEMS,
  type CalcWarning,
  type DeductionItem,
  type Monthly,
  type MonthlyRow,
  type PayItem,
  type SalaryInput,
  type SalaryResult,
} from './types'

const M = 12

// ── 엑셀 ver19에 박혀 있는 상수 (출전: 엑셀 수식. 실제 방식은 data/{연도}.json 값을 쓴다) ──
/** 한 달을 '근무한 달'로 치는 최소 일수 (정근수당 인정월, 시간외 정액분 상한) */
const MIN_RECOGNIZED_DAYS = 15 // data calendar.work_recognition_min_days와 같은 값 (정액분 상한에도 씀)
/** 4대보험 시트 7행: 기간제 국민연금 상한 (옛 기준소득월액 상한 486만 원 × 4.5%) */
const EXCEL_NP_CAP_INCOME = 4860000
const EXCEL_NP_CAP = 218700
/** 건강보험 근사식에서 기여금에 곱하는 비율 (엑셀 수식 그대로, 출전 불명) */
const EXCEL_HEALTH_BASIS_RATIO = 0.96
/** 고용보험을 건강보험료에서 거꾸로 구할 때 나누는 값 = 7.09% ÷ 2 (2025년 건강보험료율이 수식에 남은 것) */
const EXCEL_EMPLOYMENT_HEALTH_RATE = 0.03545
/** 초과근무 인정 시간 상한 (엑셀 수식의 MIN(…,114)) */
const OVERTIME_HOURS_CAP = 114

const zeros = (): Monthly => Array.from({ length: M }, () => 0)
const row = (months: Monthly): MonthlyRow => ({ months, total: sum(months) })

/** 날짜 문자열 → 일 단위 정수 (UTC) */
function dayNum(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86400000)
}
function firstDay(year: number, month: number): number {
  return Math.round(Date.UTC(year, month - 1, 1) / 86400000)
}
function lastDay(year: number, month: number): number {
  return Math.round(Date.UTC(year, month, 0) / 86400000)
}

/**
 * 월별 근무일수 (집계표 C83:N86).
 * [엑셀 특이점] 시작일이 그 달 안이면 종료일을 보지 않는다. 종료일이 그 달 1일이면 만근으로 본다.
 */
export function workDaysCompat(year: number, startIso: string, endIso: string): Monthly {
  const S = dayNum(startIso)
  const E = dayNum(endIso)
  const out = zeros()
  for (let i = 0; i < M; i++) {
    const F = firstDay(year, i + 1)
    const L = lastDay(year, i + 1)
    const a = Math.max(S, F)
    const b = S === a ? a : S < L ? E : 0
    let days: number
    if (a < b && b > L) days = L - a + 1
    else if (a === b) days = L - b + 1
    else days = b - a + 1
    out[i] = days
  }
  return out
}

/** 입력값 점검 — 계산은 계속하되 사용자에게 알린다 */
export function validateInput(input: SalaryInput): CalcWarning[] {
  const w: CalcWarning[] = []
  const y0 = `${input.year}-01-01`
  const y1 = `${input.year}-12-31`
  if (input.workStart > input.workEnd) w.push({ code: 'date-order', message: '근무 시작일이 종료일보다 늦습니다. 날짜를 확인해 주세요' })
  if (input.workStart < y0 || input.workStart > y1 || input.workEnd < y0 || input.workEnd > y1)
    w.push({ code: 'date-year', message: `근무 기간은 ${input.year}년 안의 날짜로 입력해 주세요` })
  if (input.stepMonth !== null && input.stepMonth === input.cert1Month)
    w.push({ code: 'step-cert1', message: `정기승급과 1정 호봉 반영이 같은 달(${input.stepMonth}월)이면 그 달 호봉이 2 오릅니다. 맞는지 확인해 주세요` })
  if (input.years > input.grade + 5) w.push({ code: 'years-grade', message: '재직년수가 호봉에 비해 많습니다. 1월 1일 기준 값인지 확인해 주세요' })
  if (input.bonusGrade && input.bonusMonth === null) w.push({ code: 'bonus-month', message: '성과상여금 등급은 골랐지만 지급되는 달이 없어 계산에 넣지 않았습니다' })
  // 성과상여금이 실제로 계산되는 경우(지급월이 발령 달 이후)에만 알린다
  if (input.bonusGrade && input.bonusMonth !== null && input.workStart > `${input.year}-01-01` && input.workStart <= y1 && Number(input.workStart.slice(5, 7)) <= input.bonusMonth)
    w.push({ code: 'bonus-midyear', message: '올해 중간에 발령받았다면 전년도 근무 기간에 따라 성과상여금이 없거나 줄 수 있습니다. 성과상여금 설정을 확인해 주세요' })
  const official = input.raiseRate !== null ? getYearData(input.year).raise_rate : 0
  if (input.raiseRate !== null && input.raiseRate !== official)
    w.push({ code: 'raise-rate', message: `보수인상률을 ${pctText(input.raiseRate)}로 바꿔 계산했습니다(${input.year}년 고시 ${pctText(official)}). 13호봉 이상 본봉과 초과근무 단가가 달라집니다` })
  return w
}

const pctText = (x: number) => `${Math.round(x * 10000) / 100}%`

/** 정근수당 지급률 (재직년수별, data allowances.longevity_rate_by_years) */
export function longevityRate(y: number, d: YearData = getYearData(CURRENT_YEAR)): number {
  return y < 0 ? 0 : rangeLookup(d.allowances.longevity_rate_by_years, y)
}

function tierAmount(tiers: { min_years: number; amount: number }[], y: number): number {
  let v = 0
  for (const t of tiers) if (y >= t.min_years) v = t.amount
  return v
}

/**
 * 명절휴가비 지급 기준: 설날·추석날 당일 재직자 (공무원수당 등에 관한 규정 제18조의3).
 * 데이터에 그해 명절 날짜가 있고 입력한 명절 달이 그 달이면 날짜로 판단, 아니면 그 달 근무 여부로 판단한다.
 */
function onHolidayDate(input: SalaryInput, d: YearData, month: number): boolean {
  const dates = d.official.holiday_dates
  const date = [dates?.seol, dates?.chuseok].find((x) => x && Number(x.slice(5, 7)) === month)
  return date ? input.workStart <= date && date <= input.workEnd : true
}

/** 특수교사 등 수당 종류 → 엑셀 코드 (data allowance_codes.special_teacher) */
export const SPECIAL_CODE: Record<SalaryInput['specialAllowance'], string> = {
  special: '1', counselor: '2', health: '3', nutrition: '4', librarian: '5', practical: '6', none: '7',
}

/** 특수교사 등 수당 월액. 실과수당(코드 6)은 호봉별 표 */
export function specialAmount(kind: SalaryInput['specialAllowance'], grade: number, d: YearData = getYearData(CURRENT_YEAR)): number {
  const code = SPECIAL_CODE[kind]
  if (code === '6') return d.allowance_codes.special_teacher_grade6_by_grade.find((t) => grade >= t.min_grade)?.amount ?? 0
  return d.allowance_codes.special_teacher[code]?.amount ?? 0
}

/** 월별 호봉 (급여명세서 C10:N10) */
export function monthlyGrades(input: SalaryInput): Monthly {
  const D3 = input.grade
  const D5 = input.stepMonth ?? 13
  const O5 = input.cert1Month ?? 13
  const g = zeros()
  g[0] = D3
  for (let i = 1; i < M; i++) {
    const m = i + 1
    let base: number
    if (D5 === 1) base = g[i - 1]
    else if (m < D5) base = D3
    else if (D3 + 1 > MAX_GRADE) base = MAX_GRADE
    else base = D3 + 1
    g[i] = base + (m >= O5 ? 1 : 0)
  }
  return g
}

/** 월별 재직년수 (급여명세서 C11:N11) */
export function monthlyYears(input: SalaryInput, g: Monthly): Monthly {
  const D5 = input.stepMonth ?? 13
  const O5 = input.cert1Month ?? 13
  const y = zeros()
  y[0] = input.years
  for (let i = 1; i < M; i++) {
    const m = i + 1
    let base: number
    if (g[i - 1] === g[i]) base = y[i - 1]
    else if (g[i - 1] < g[i]) base = y[i - 1] + 1
    else base = NaN
    y[i] = base + (m === O5 ? -1 : 0) + (D5 === O5 && O5 === m ? 1 : 0)
  }
  return y
}

/** 근무일수 — 시작·종료일과 그 달이 겹치는 날 수 (실제 방식) */
export function workDaysStandard(year: number, startIso: string, endIso: string): Monthly {
  const S = dayNum(startIso)
  const E = dayNum(endIso)
  return zeros().map((_, i) => Math.max(0, Math.min(E, lastDay(year, i + 1)) - Math.max(S, firstDay(year, i + 1)) + 1))
}

/** 비과세 한도 (소득세법 시행령 제12조: 식대 월 20만원, 교원 연구보조비 월 20만원) */
export const NONTAXABLE_MEAL_LIMIT = 200000
export const NONTAXABLE_RESEARCH_LIMIT = 200000

/** 월별 재직년수 (월별 실제 방식): 정기승급월에 1년 늘어난다. 호봉 상한(50)과 무관 */
export function monthlyYearsStandard(input: SalaryInput): Monthly {
  return zeros().map((_, i) => input.years + (input.stepMonth !== null && i + 1 >= input.stepMonth ? 1 : 0))
}

/** 입력에 맞는 기준 데이터 (보수인상률을 직접 넣었으면 본봉·초과근무 단가를 다시 계산) */
export function dataFor(input: SalaryInput, d: YearData = getYearData(input.year)): YearData {
  return withRaiseRate(d, input.raiseRate)
}

export function calculateCompat(input: SalaryInput, d: YearData = getYearData(input.year)): SalaryResult {
  return calculateCore(input, dataFor(input, d), true)
}

export function calculateStandard(input: SalaryInput, d: YearData = getYearData(input.year)): SalaryResult {
  return calculateCore(input, dataFor(input, d), false)
}

/**
 * excel = true  → 엑셀 ver19와 1원까지 같은 결과 (특이점 포함)
 * excel = false → 특이점을 고치고 소득세·건강보험을 월별 실제 방식으로 계산 (참고용)
 */
function calculateCore(input: SalaryInput, d: YearData, excel: boolean): SalaryResult {
  const warnings: CalcWarning[] = validateInput(input)
  const type = input.teacherType
  const g = monthlyGrades(input)
  // [엑셀 특이점] 재직년수는 호봉이 오른 달에만 늘어나 50호봉(근속가봉 10회)에서는 멈춘다
  const y = excel ? monthlyYears(input, g) : monthlyYearsStandard(input)
  // 만근일수: 엑셀은 데이터의 고정값(2월 28일), 월별 실제 방식은 실제 달력
  const full = excel ? d.calendar.days_in_month.slice(0, M) : zeros().map((_, i) => lastDay(input.year, i + 1) - firstDay(input.year, i + 1) + 1)
  const rawDays = excel ? workDaysCompat(input.year, input.workStart, input.workEnd) : workDaysStandard(input.year, input.workStart, input.workEnd)
  const w = rawDays.map((x) => Math.max(0, x))
  const ratio = (i: number) => w[i] / full[i]

  const pay = Object.fromEntries(PAY_ITEMS.map((k) => [k, zeros()])) as Record<PayItem, Monthly>
  const ded = Object.fromEntries(DEDUCTION_ITEMS.map((k) => [k, zeros()])) as Record<DeductionItem, Monthly>
  const A = d.allowances

  // 14 기본급 (반올림 없음)
  const b = zeros()
  for (let i = 0; i < M; i++) {
    const s = baseSalary(d, g[i])
    if (Number.isNaN(s)) warnings.push({ code: 'grade-range', message: `${i + 1}월 호봉 ${g[i]}은 호봉표 범위(8~50) 밖입니다`, month: i + 1 })
    b[i] = xl((Number.isNaN(s) ? 0 : s) * w[i] / full[i])
  }
  pay.base = b

  // 15 정근수당: 1월(C15)·7월(I15)
  if (input.prevH2Months !== null) {
    pay.longevity[0] = roundDown(b[0] * longevityRate(y[0], d) * (input.prevH2Months / 6), -1)
  }
  const recognizedH1 = rawDays.slice(0, 6).filter((x) => x >= d.calendar.work_recognition_min_days).length
  pay.longevity[6] = roundDown(b[6] * longevityRate(y[6], d) * recognizedH1 / 6, -1)

  for (let i = 0; i < M; i++) {
    const m = i + 1
    const r = ratio(i)
    // 16 정근수당 가산금
    if (b[i] !== 0) {
      if (excel) {
        // [엑셀 특이점] 재직 5~6년도 5만 원(현행 규정은 4만 원), 5년 미만·추가가산금은 일할 없음
        pay.longevityAddon[i] = y[i] < 5 ? rangeLookup(A.longevity_addon_by_years, y[i]) : roundDown(rangeLookup(A.longevity_addon_by_years, y[i]) * r, -1)
        // 17 추가가산금
        pay.longevityExtra[i] = rangeLookup(A.longevity_extra_addon, y[i])
      } else {
        pay.longevityAddon[i] = roundDown(tierAmount(d.official.longevity_addon, y[i]) * r, -1)
        pay.longevityExtra[i] = roundDown(tierAmount(d.official.longevity_extra, y[i]) * r, -1)
      }
    }
    // 18 성과급 — [엑셀 특이점] 지급 여부를 '전월' 본봉으로 판단 (1월은 항상 지급 가능)
    const prevBaseZero = excel ? i > 0 && b[i - 1] === 0 : b[i] === 0
    if (!prevBaseZero && input.bonusGrade && input.bonusMonth === m) {
      pay.performanceBonus[i] = performanceBonus(d, type, input.bonusGrade, input.bonusMonths)
    }
    // 19 정액급식비
    pay.meal[i] = roundDown(input.mealAllowance * r, -1)
    // 20 명절휴가비 — [엑셀 특이점] 1~6월은 설만, 7~12월은 추석만 본다
    if (!excel) {
      // 기준일 현재 재직자에게 월봉급액(일할 전)의 60%
      if (b[i] !== 0 && (m === input.seolMonth || m === input.chuseokMonth) && onHolidayDate(input, d, m))
        pay.holidayBonus[i] = roundDown(baseSalary(d, g[i]) * A.holiday_bonus_rate, -1)
    } else if (i < 6) {
      if (b[i] !== 0 && m === input.seolMonth) pay.holidayBonus[i] = xl(b[i] * A.holiday_bonus_rate)
    } else {
      if (w[i] !== 0 && m === input.chuseokMonth) pay.holidayBonus[i] = xl(b[i] * A.holiday_bonus_rate)
    }
    // 21 교직수당
    pay.teaching[i] = roundDown(A.teaching * r, -1)
    if (b[i] !== 0) {
      // 22 담임수당 / 교감·교장 직급보조비
      const pos =
        type === 'vicePrincipal' ? A.vice_principal_position : type === 'principal' ? A.principal_position : input.homeroom ? A.homeroom : 0
      pay.positionAllowance[i] = roundDown(pos * r, -1)
      // 23 부장수당 / 교장 관리수당
      const mg =
        type === 'vicePrincipal'
          ? 0
          : type === 'principal'
            ? roundDown(b[i] * A.principal_management_rate, -1)
            : input.departmentHead
              ? A.department_head
              : 0
      pay.managementAllowance[i] = roundDown(mg * r, -1)
    }
    // 24 보전및직책 — [엑셀 특이점] 2월 칸(D24)에 수식이 없다
    pay.positionSupplement[i] = excel && i === 1 ? 0 : roundDown(input.positionSupplement * r, -1)
    // 25 가족수당
    pay.family[i] = !excel && input.monthlyOverrides?.[i]?.familyAllowance !== undefined
      ? input.monthlyOverrides[i].familyAllowance! : roundDown(input.familyAllowance * r, -1)
    // 26 교원연구비
    // [엑셀 특이점] 5년 미만 75,000원은 일할하지 않는다
    if (b[i] !== 0) pay.research[i] = y[i] < 5 ? (excel ? A.research_under_5_years : roundDown(A.research_under_5_years * r, -1)) : roundDown(input.researchAllowance * r, -1)
    // 27 기타
    pay.otherPay[i] = input.otherPay[i] ?? 0
    // 28 원로교사수당
    pay.senior[i] = roundDown((input.seniorTeacher ? A.senior_teacher : 0) * r, -1)
    // 29 특수교사 등 수당 (일할 없음)
    if (b[i] !== 0) pay.special[i] = excel ? specialAmount(input.specialAllowance, g[i], d) : roundDown(specialAmount(input.specialAllowance, g[i], d) * r, -1)
    // 31 시간외 정액수당 (2~12월, 전월 호봉·전월 출근일수) — [엑셀 특이점] 6월은 ×2
    if (i >= 1 && b[i] !== 0 && type !== 'principal' && (excel || b[i - 1] !== 0)) {
      // 월별 실제 방식은 지난달에 근무한 경우에만. 정액분은 출근 15일 이상이면 10시간 전부 (엑셀 입력칸은 0~15 선택식이라 상한이 없다)
      const att = excel ? (input.attendance[i] ?? 0) : Math.min(MIN_RECOGNIZED_DAYS, input.attendance[i] ?? 0)
      const unit = overtimeUnit(d, type, g[i - 1])
      // 6월 ×2는 엑셀 특이점. 실제 명세서는 다른 달과 같은 단가·일수 산식이다.
      const mult = excel && i === 5 ? 2 : 1
      pay.overtimeFixed[i] = round(unit * 10 * mult * att / 15, -1)
    }
    // 32 [엑셀 특이점] 초과근무 '시간' 입력칸이 지급합계 SUM 범위에 들어가 시간 수가 원으로 더해진다
    if (excel && i >= 1) pay.overtimeHoursRaw[i] = input.overtimeHours[i] ?? 0
    // 33 초과근무수당 (3~12월) — [엑셀 특이점] 2월 칸(D33)에 수식이 없다
    if (i >= (excel ? 2 : 1)) {
      const h = input.overtimeHours[i] ?? 0
      if (h !== 0 && type !== 'principal') {
        const unit = overtimeUnit(d, type, g[i - 1])
        if (type === 'vicePrincipal') pay.overtime[i] = round(unit * h, -1)
        else if (excel && ((i === 7 && input.seolMonth === 1) || (i === 10 && input.pensionDone))) {
          // [엑셀 특이점] 33행 수식의 IF(X6="y","",…)가 6행 다른 칸을 본다: 8월(J6)은 '설이 1월이면 Y',
          // 11월(M6)은 '기여금 완료면 Y'라서 그때 초과근무수당이 빈칸(0)이 된다 (무작위 대조 R002·R010으로 발견)
          pay.overtime[i] = 0
        } else {
          const hh = Math.min(Math.floor(h), OVERTIME_HOURS_CAP)
          pay.overtime[i] = roundDown(hh * unit, -1)
        }
      }
    }
    // 34·35 기타 수당 (매월 동일)
    pay.otherAllowance1[i] = input.otherAllowance1
    pay.otherAllowance2[i] = input.otherAllowance2
  }

  // 36 지급합계
  const gross = zeros()
  for (let i = 0; i < M; i++) gross[i] = roundDown(sum(PAY_ITEMS.map((k) => pay[k][i])), -1)
  const annual = sum(gross)

  // 37·38 소득세·지방소득세, 39 기여금, 40~42 보험
  // 비과세: 식대·연구보조비 각 월 20만, 6세 이하 자녀 보육 관련 급여(가족수당 중) 자녀 1명당 월 20만 (엑셀 방식 소득세는 이 값을 쓰지 않음)
  // 가족수당 중 자녀분만 (첫째·둘째·셋째부터 금액) — 배우자·부모 몫은 비과세가 아님
  const fa = d.official.family_allowance
  const childcareLimit = (i: number) => {
    const kids = Math.max(0, Math.floor((excel ? input : monthSettings(input, i)).childcareChildren))
    const childPart = (kids >= 1 ? fa.child1 : 0) + (kids >= 2 ? fa.child2 : 0) + Math.max(0, kids - 2) * fa.child3plus
    return Math.min(d.official.nontaxable_childcare_per_child * kids, childPart)
  }
  const nontaxable = zeros().map((_, i) =>
    Math.min(pay.meal[i], NONTAXABLE_MEAL_LIMIT) + Math.min(pay.research[i], NONTAXABLE_RESEARCH_LIMIT) + Math.min(pay.family[i], childcareLimit(i)),
  )
  const taxable = gross.map((x, i) => Math.max(0, x - nontaxable[i]))
  const c: DedCtx = { input, d, g, b, pay, ded, taxable, warnings }
  const taxBase = excel ? incomeTaxExcel(c, annual) : incomeTaxStandard(c)
  if (excel) pensionInsuranceExcel(c)
  else pensionInsuranceStandard(c)
  for (let i = 0; i < M; i++) {
    ded.deductMutual[i] = input.deductMutual
    ded.deductSchoolMeal[i] = input.deductSchoolMeal
    ded.deductClub[i] = input.deductClub
    ded.deductOther[i] = input.deductOther
    if (!excel) {
      const m = input.monthlyOverrides?.[i] ?? {}
      // 고지·직접 입력 > 기준액 산식 > 자동 추정. 0원도 유효한 고지액이다.
      for (const k of ['pension', 'health', 'employment', 'deductMutual', 'deductSchoolMeal', 'deductClub', 'deductOther'] as const)
        if (m[k] !== undefined) ded[k][i] = m[k]
      if (m.health !== undefined) ded.longTermCare[i] = roundDown(m.health * d.insurance.ltc_rate_of_health, -1)
      if (m.longTermCare !== undefined) ded.longTermCare[i] = m.longTermCare
      for (const k of SETTLEMENT_ITEMS) ded[k][i] = m[k] ?? 0
    }
  }
  if (!excel) {
    if (b.some((v, i) => v > 0 && ((!input.pensionDone && input.pensionMonthlyIncome == null && input.monthlyOverrides?.[i]?.pension === undefined) || (input.healthMonthlyWage == null && input.monthlyOverrides?.[i]?.health === undefined))))
      warnings.push({ code: 'insurance-estimate', message: '고지 기준액이나 월별 고지액을 넣지 않은 연금·보험은 추정값입니다. 개인별 전년도 보수·정산에 따라 달라집니다' })
    warnings.push({ code: 'tax-estimate', message: '소득세는 선택한 상여 원천징수 방식의 예상액입니다. 학교의 상여 분할·별도 지급·소급 처리에 따라 달라질 수 있습니다' })
  }

  // 47·48 공제합계, 실수령
  const totalDed = zeros()
  const net = zeros()
  for (let i = 0; i < M; i++) {
    totalDed[i] = sum(DEDUCTION_ITEMS.map((k) => ded[k][i]))
    net[i] = xl(gross[i] - totalDed[i])
  }
  if (excel) {
    // 엑셀 방식에서만 생기는 큰 왜곡은 화면에서 알린다 ([엑셀 특이점])
    const worked = b.some((x) => x > 0)
    if (worked && !input.pensionDone && ded.pension.every((x) => x === 0))
      warnings.push({
        code: 'excel-pension-zero',
        message: `엑셀 방식은 10월 이후에 발령받으면 그해 ${type === 'fixedTerm' ? '국민연금' : '공무원연금 기여금'}을 0원으로 계산합니다(엑셀 특이점). 실제로는 냅니다. '실제 방식'으로 확인하세요`,
      })
    if (type === 'fixedTerm' && b[3] !== 0 && !input.pensionDone && ded.pension[3] > 0 && ded.pension[3] < ded.pension[2] / 10)
      warnings.push({ code: 'excel-april-pension', message: "엑셀 방식은 기간제 4월 국민연금을 100분의 1로 계산합니다(엑셀 수식 특이점). 실제로는 다른 달과 비슷하게 냅니다. '실제 방식'으로 확인하세요" })
    const lost = [7, 10].filter((i) => (input.overtimeHours[i] ?? 0) > 0 && b[i] !== 0 && pay.overtime[i] === 0 && (type === 'regular' || type === 'fixedTerm'))
    if (lost.length)
      warnings.push({ code: 'excel-overtime-blank', message: `엑셀 방식은 ${lost.map((i) => `${i + 1}월`).join('·')} 초과근무수당을 0원으로 계산합니다(설이 1월이거나 기여금을 다 낸 경우의 엑셀 특이점). '실제 방식'으로 확인하세요` })
    if (worked && b.slice(1).some((x) => x > 1) && input.workEnd < `${input.year}-12-01` && input.workEnd >= `${input.year}-01-01`)
      warnings.push({ code: 'excel-midyear-end', message: "엑셀 방식은 올해 중간에 그만두면 2월부터 소득세를 크게 잡습니다(1년 지급액을 근무한 달 수로 나누기 때문). '실제 방식'과 비교해 보세요" })
  }
  const negative = net.map((v, i) => (v < 0 ? i + 1 : 0)).filter(Boolean)
  if (negative.length)
    warnings.push({ code: 'negative-net', message: `${negative.join('·')}월은 근무일이 적어 공제가 지급보다 많아 실수령액이 마이너스로 나옵니다. 실제로는 다음 달 급여에서 정산되는 경우가 많습니다` })
  const workedMonths = b.filter((x) => x > 0).length
  const netTotal = sum(net)
  const averageNetPay = workedMonths ? roundDown(netTotal / workedMonths, -1) : 0

  if (!d.income_tax.collection_rate_options.includes(input.taxRate)) {
    warnings.push({ code: 'tax-rate', message: '소득세 원천징수 비율은 80%, 100%, 120% 중 하나여야 합니다' })
  }

  return {
    mode: excel ? 'compat' : 'standard',
    input,
    grades: g,
    years: y,
    fullDays: full,
    workDays: w,
    pay: Object.fromEntries(PAY_ITEMS.map((k) => [k, row(pay[k])])) as Record<PayItem, MonthlyRow>,
    deductions: Object.fromEntries(DEDUCTION_ITEMS.map((k) => [k, row(ded[k])])) as Record<DeductionItem, MonthlyRow>,
    grossPay: row(gross),
    totalDeductions: row(totalDed),
    netPay: { months: net, total: netTotal },
    averageNetPay,
    taxBase,
    warnings,
  }
}

/** 공제 계산에 필요한 값 묶음 (calculateCore 안에서 지급 항목을 다 계산한 뒤 만든다) */
interface DedCtx {
  input: SalaryInput
  d: YearData
  /** 월별 호봉 */
  g: Monthly
  /** 월별 기본급(일할 후) — 0이면 근무하지 않은 달 */
  b: Monthly
  pay: Record<PayItem, Monthly>
  ded: Record<DeductionItem, Monthly>
  /** 과세 대상 지급액 (지급합계 − 식대·연구비 비과세) */
  taxable: Monthly
  warnings: CalcWarning[]
}

/**
 * 엑셀 간이세액표 시트에서 세액 칸이 '-'(글자)로 시작하는 월급여. 그 아래 구간은 빈칸이라 0원(오류 없음),
 * 이 금액 이상에서 세액이 0이면 엑셀은 '-' × 계수 = #VALUE! 오류를 낸다. (데이터에서는 둘 다 0으로 저장됨)
 */
function excelDashFrom(d: YearData): number {
  return d.income_tax.simplified_table.find((r) => r.by_dependents.some((v) => v > 0))?.from_krw ?? 0
}

/** 37·38 소득세·지방소득세 — 엑셀 방식. 반환값은 월별 '소득세 기준액'(화면 설명용) */
function incomeTaxExcel(c: DedCtx, annual: number): Monthly {
  const { input, d, b, pay, ded, warnings } = c
  const taxBase = zeros()
  // [엑셀 특이점] 연 지급합계를 평균내어 간이세액표에 대입하고 월별 계수(0.77→0.88)를 곱한다
  const O26 = sum(pay.research)
  const O27 = sum(pay.otherPay)
  const O24 = sum(pay.positionSupplement)
  const cnt = b.slice(1).filter((x) => x > 1).length
  const factors = d.income_tax.excel_monthly_factor
  const errMonths: number[] = []
  for (let i = 0; i < M; i++) {
    if (b[i] === 0) continue
    const childCut = childTaxDeduction(d, input.taxChildren, i)
    // [엑셀 특이점] 월 10만 원(excel_nontaxable_monthly)을 비과세로 빼는 근거 불명. 1월은 12개월분을 빼고 12로 나눈다
    const nt = d.income_tax.excel_nontaxable_monthly
    const x = i === 0 ? (annual - nt * 12 - O26 - O27 - O24) / 12 : (annual - nt * cnt - O26 - O27 - O24) / cnt
    taxBase[i] = xl(x)
    const t = simplifiedTax(d, x, input.taxDependents)
    // [엑셀 특이점] 기준액이 표보다 낮으면 #N/A, 표의 빈칸(세액 없음)이면 #VALUE! 오류가 난다. 앱은 0원
    if (Number.isNaN(t) || (t === 0 && x >= excelDashFrom(d))) {
      errMonths.push(i + 1)
      continue
    }
    // 자녀 차감은 엑셀에 없는 입력 (0명이면 엑셀과 같다)
    ded.incomeTax[i] = round(Math.max(0, t - childCut) * factors[i] * input.taxRate, -1)
    // 38 지방소득세
    ded.localTax[i] = roundDown(ded.incomeTax[i] * d.income_tax.local_tax_rate, -1)
  }
  if (errMonths.length)
    warnings.push({
      code: 'tax-below-table',
      message: `엑셀 파일이라면 ${errMonths.join('·')}월 소득세 칸이 오류(#N/A·#VALUE!)로 나오는 조건입니다(1년 평균 기준액이 간이세액표에서 세금 없는 구간). 여기서는 0원으로 계산했습니다`,
    })
  return taxBase
}

/** 실제 방식: 기본은 나이스 기지급 상여누계/12. 지급월 원천징수·연간 확정 상여/12도 선택 가능 */
function incomeTaxStandard(c: DedCtx): Monthly {
  const { input, d, b, pay, ded, taxable } = c
  const taxBase = zeros()
  // 지급월 방식 선택 시: 소득세법 제136조, 시행령 제195조. 징수율은 시행령 제194조
  // ① 상여가 없는 달: 그 달 과세급여를 간이세액표에 넣은 세액
  // ② 상여(정근수당·명절휴가비·성과상여금)가 있는 달:
  //    이 선택지는 지급대상기간이 없는 상여를 가정한다. 나이스 기본방식과 구분한다.
  //    → 기간 = 그해 1월(또는 직전 상여를 받은 달의 다음 달)부터 이번 달까지 P개월 (근무하지 않은 달도 셈)
  //    → 세액 = T((상여 + 기간 중 상여 외 급여 합) ÷ P) × P − 기간 중 앞 달들에 이미 걷은 세액
  // 나이스 기본은 교육청 배포 사용자설명서에 따라 기지급 상여만 월별 1/12씩 반영한다.
  const regular = zeros() // 상여 외 과세급여
  const regularTax = zeros() // 상여 외 급여에 실제 걷은 세액 (각 달 징수율·절사 적용 후)
  const annualBonus = input.annualTaxableBonus ?? sum(pay.longevity) + sum(pay.performanceBonus) + sum(pay.holidayBonus)
  let bonusCumulative = 0
  let periodStart = 0
  for (let i = 0; i < M; i++) {
    const settings = monthSettings(input, i)
    const m = input.monthlyOverrides?.[i] ?? {}
    const childCut = childTaxDeduction(d, Math.min(settings.taxChildren, settings.taxDependents - 1), i)
    const T = (x: number) => Math.max(0, standardSimplifiedTax(d, x, settings.taxDependents) - childCut)
    const bonus = pay.longevity[i] + pay.performanceBonus[i] + pay.holidayBonus[i]
    bonusCumulative += pay.longevity[i] + pay.holidayBonus[i] + (input.performanceTaxNextMonth ? (pay.performanceBonus[i - 1] ?? 0) : pay.performanceBonus[i])
    bonusCumulative = m.neisBonusCumulative ?? bonusCumulative
    regular[i] = Math.max(0, taxable[i] - bonus)
    taxBase[i] = regular[i]
    regularTax[i] = b[i] === 0 ? 0 : roundDown(T(regular[i]) * settings.taxRate, -1)
    let tax = regularTax[i]
    if ((input.bonusTaxMethod ?? 'neis') === 'neis' && b[i] !== 0) {
      // 나이스 사용자설명서: 정기 과세급여 + 기지급 상여누계 / 12. 지급 이전 달에는 소급하지 않는다.
      taxBase[i] += bonusCumulative / 12
      tax = roundDown(T(taxBase[i]) * settings.taxRate, -1)
    } else if (input.bonusTaxMethod === 'monthly' && b[i] !== 0) {
      taxBase[i] += annualBonus / 12
      tax = roundDown(T(taxBase[i]) * settings.taxRate, -1)
    } else if (bonus > 0 && b[i] !== 0) {
      const P = i - periodStart + 1
      let regSum = 0
      let paid = 0
      for (let k = periodStart; k < i; k++) {
        regSum += regular[k]
        paid += regularTax[k]
      }
      tax = Math.max(regularTax[i], roundDown(T((bonus + regSum + regular[i]) / P) * P * settings.taxRate - paid, -1))
      periodStart = i + 1
    }
    ded.incomeTax[i] = m.incomeTax ?? tax
    ded.localTax[i] = m.localTax ?? roundDown(ded.incomeTax[i] * d.income_tax.local_tax_rate, -1)
    if (bonus === 0 && m.incomeTax !== undefined) regularTax[i] = m.incomeTax
  }
  return taxBase
}

/** 39 기여금(국민연금), 40 건강보험, 41 장기요양, 42 고용보험 — 엑셀 방식 */
function pensionInsuranceExcel(c: DedCtx): void {
  const { input, d, g, b, ded } = c
  const type = input.teacherType
  // 39 기여금 / 국민연금, 58 건강보험 기준액
  // 4대보험 시트 7행: 기간제 국민연금 = 기여금표 금액 ÷ 2 (상한 218,700), 1월 호봉 고정
  const capRaw = pensionContribution(d, input.grade, 'janApr')
  const capped = capRaw / d.pension_table.contribution_rate > EXCEL_NP_CAP_INCOME
  const np = zeros().map((_, i) => (capped ? EXCEL_NP_CAP : pensionContribution(d, input.grade, i < 4 ? 'janApr' : 'mayDec') / 2))
  // [엑셀 특이점] 2~4월 기여금은 2월 호봉으로 계산 (E39, F39가 D10을 참조)
  const refGrade = (i: number) => (i >= 1 && i <= 3 ? g[1] : g[i])
  const pensionBlank: boolean[] = Array.from({ length: M }, () => false)
  for (let i = 0; i < M; i++) {
    if (i <= 7) {
      if (b[i] === 0 || input.pensionDone) {
        ded.pension[i] = 0
      } else if (type !== 'fixedTerm') {
        ded.pension[i] = roundDown(pensionContribution(d, refGrade(i), 'janApr'), -1)
      } else {
        // [엑셀 특이점] 4월(F39)은 '4대보험'!J7% 로 100분의 1이 된다
        ded.pension[i] = roundDown(i === 3 ? np[i] / 100 : np[i], -1)
      }
    } else {
      if (b[i] === 0) {
        pensionBlank[i] = true
        ded.pension[i] = 0
      } else if (input.pensionDone) {
        ded.pension[i] = 0
      } else if (pensionBlank[i - 1] || ded.pension[i - 1] > 0) {
        // 9월 이후는 전월 금액이 있으면 그대로 유지 (빈 칸도 엑셀에서는 0보다 크다)
        // [엑셀 특이점] 10월 이후 발령이면 전월 빈 칸이 계속 이어져 그해 기여금이 0원 (정답지 S32)
        pensionBlank[i] = pensionBlank[i - 1]
        ded.pension[i] = ded.pension[i - 1]
      } else {
        // [엑셀 특이점] 9월 발령이면 여기서 10원 미만을 버리지 않아 기여금이 1원 단위로 나온다 (정답지 S31·S33)
        ded.pension[i] = type !== 'fixedTerm' ? pensionContribution(d, g[i], 'janApr') : np[i]
      }
    }
  }
  const healthBasis = zeros().map((_, i) =>
    type !== 'fixedTerm' ? roundDown(pensionContribution(d, refGrade(i), 'janApr') * EXCEL_HEALTH_BASIS_RATIO, -1) : roundDown(np[i] * EXCEL_HEALTH_BASIS_RATIO, -1),
  )
  for (let i = 0; i < M; i++) {
    if (b[i] === 0) continue
    // 40 건강보험 — [엑셀 특이점] 기여금×96%를 보수월액 대신 쓰는 근사식
    ded.health[i] = roundDown(healthBasis[i] * d.insurance.health_total_rate / 2 * 12, -1)
    // 42 고용보험 (기간제만)
    ded.employment[i] = type !== 'fixedTerm' ? 0 : roundDown(ded.health[i] / EXCEL_EMPLOYMENT_HEALTH_RATE * d.insurance.employment_employee_rate, -1)
    // 41 장기요양
    ded.longTermCare[i] = roundDown(ded.health[i] * d.insurance.ltc_rate_of_health, -1)
  }
}

/** 39 기여금(국민연금), 40 건강보험, 41 장기요양, 42 고용보험 — 실제 방식 */
function pensionInsuranceStandard(c: DedCtx): void {
  const { input, d, g, b, ded, taxable } = c
  const type = input.teacherType
  // 월별 실제 방식의 보수월액 = 근무한 달의 과세급여 평균 (실제로는 전년도 보수 기준으로 정해지고 이듬해 4월 정산)
  const workedIdx = b.map((x, i) => (x > 0 ? i : -1)).filter((i) => i >= 0)
  const monthlyWage = workedIdx.length ? sum(workedIdx.map((i) => taxable[i])) / workedIdx.length : 0
  for (let i = 0; i < M; i++) {
    // 실제 방식: 1~4월은 1~4월 기여금, 5~12월은 인상률 반영된 5~12월 기여금 (기여금표의 두 열을 모두 사용)
    if (b[i] === 0 || input.pensionDone) ded.pension[i] = 0
    else if (type !== 'fixedTerm') ded.pension[i] = roundDown(input.pensionMonthlyIncome == null
      ? pensionContribution(d, g[i], i < 4 ? 'janApr' : 'mayDec')
      : input.pensionMonthlyIncome * d.pension_table.contribution_rate, -1)
    else {
      // 국민연금: 기준소득월액(근무월 과세급여 평균, 천원 미만 절사, 상·하한 적용) × 근로자 4.75%
      // 취득일이 1일이 아니면 취득한 달은 내지 않는다 (건강보험과 같은 원칙)
      const sm = Number(input.workStart.slice(5, 7)) - 1
      if (i === sm && Number(input.workStart.slice(8, 10)) !== 1) ded.pension[i] = 0
      else {
        const npr = d.official.national_pension
        const base = Math.min(npr.income_cap_by_month[i], Math.max(npr.income_floor_by_month[i], Math.floor((input.pensionMonthlyIncome ?? monthlyWage) / 1000) * 1000))
        ded.pension[i] = roundDown(base * npr.employee_rate, -1)
      }
    }
  }
  for (let i = 0; i < M; i++) {
    if (b[i] === 0) continue
    // 직장가입자 보험료는 자격 취득일이 속한 달의 다음 달부터 (1일 취득이면 그 달부터)
    const startMonth = Number(input.workStart.slice(5, 7)) - 1
    const startDay = Number(input.workStart.slice(8, 10))
    ded.employment[i] = type !== 'fixedTerm' ? 0 : roundDown(taxable[i] * d.insurance.employment_employee_rate, -1)
    if (i === startMonth && startDay !== 1) continue
    ded.health[i] = roundDown((input.healthMonthlyWage ?? monthlyWage) * d.insurance.health_employee_rate, -1)
    // 41 장기요양
    ded.longTermCare[i] = roundDown(ded.health[i] * d.insurance.ltc_rate_of_health, -1)
  }
}
