/**
 * n년 뒤 월급 (앞으로 카드).
 * 해마다 ① 봉급표가 인상률만큼 오르고 ② 호봉이 승급월에 1 오르고 ③ 재직년수가 1 늘어난다고 보고,
 * 그해 12개월을 실제 방식으로 다시 계산한다. 수당 정액(급식비·교직수당·가족수당 등)은 수당 인상률(기본 매년 1.5%)로 오르고,
 * 세율·보험료율·간이세액표·비과세 한도는 올해 값 그대로.
 * 성과상여금은 전년 보수 수준을 따라 함께 오른다고 본다(올해 금액 × 기준호봉 본봉 인상 비율).
 */
import { calculateStandard, monthlyGrades } from './compat'
import { baseSalary, MAX_GRADE, type YearData } from './data'
import { roundDown } from './round'
import { recurringDecember } from './monthly'
import type { SalaryInput, SalaryResult } from './types'

export interface ProjectionYear {
  year: number
  /** 올해 대비 봉급표 누적 배율 */
  factor: number
  rate: number
  input: SalaryInput
  result: SalaryResult
}

/** 연도별 인상률: 데이터의 기본값 위에 화면에서 바꾼 값(overrides)을 덮는다 */
export function projectionRates(d: YearData, years: number, overrides: { first?: number; after?: number } = {}): number[] {
  const p = d.projection
  if (!p) return []
  return Array.from({ length: years }, (_, k) => {
    const y = d.year + k + 1
    if (k === 0 && overrides.first !== undefined) return overrides.first
    if (k > 0 && overrides.after !== undefined) return overrides.after
    return p.raise_rates[String(y)] ?? p.default_rate
  })
}

/** 정액 수당: 올해 금액 × 수당 배율, 1,000원 단위 반올림 */
const scaleAmt = (v: number, af: number) => (af === 1 ? v : Math.round((v * af) / 1000) * 1000)

/** 데이터 안의 정액 수당(교직·담임·보직·직위·수석·연구비(5년 미만)·정근 가산금·특수교사 등·가족수당 기준)을 배율만큼 올린다 */
function scaleAllowances(d: YearData, af: number): YearData {
  if (af === 1) return d
  const A = d.allowances
  const tiers = <T extends { amount: number }>(xs: T[]) => xs.map((t) => ({ ...t, amount: scaleAmt(t.amount, af) }))
  const byKey = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, scaleAmt(v, af)]))
  const fa = d.official.family_allowance
  return {
    ...d,
    allowances: {
      ...A,
      teaching: scaleAmt(A.teaching, af),
      homeroom: scaleAmt(A.homeroom, af),
      department_head: scaleAmt(A.department_head, af),
      vice_principal_position: scaleAmt(A.vice_principal_position, af),
      principal_position: scaleAmt(A.principal_position, af),
      senior_teacher: scaleAmt(A.senior_teacher, af),
      research_under_5_years: scaleAmt(A.research_under_5_years, af),
      longevity_addon_by_years: byKey(A.longevity_addon_by_years),
      longevity_extra_addon: byKey(A.longevity_extra_addon),
    },
    allowance_codes: {
      ...d.allowance_codes,
      special_teacher: Object.fromEntries(
        Object.entries(d.allowance_codes.special_teacher).map(([k, t]) => [k, t.amount == null ? t : { ...t, amount: scaleAmt(t.amount, af) }]),
      ) as YearData['allowance_codes']['special_teacher'],
      special_teacher_grade6_by_grade: tiers(d.allowance_codes.special_teacher_grade6_by_grade),
    },
    official: {
      ...d.official,
      longevity_addon: tiers(d.official.longevity_addon),
      longevity_extra: tiers(d.official.longevity_extra),
      family_allowance: { ...fa, spouse: scaleAmt(fa.spouse, af), child1: scaleAmt(fa.child1, af), child2: scaleAmt(fa.child2, af), child3plus: scaleAmt(fa.child3plus, af), other: scaleAmt(fa.other, af) },
    },
  }
}

/** 올해 데이터에서 Y년 데이터를 만든다(봉급표·기여금표·초과근무 단가·성과급 기준·명절 날짜) */
function dataForYear(base: YearData, year: number, factorOf: (y: number) => number): YearData {
  const y0 = base.year
  const f = factorOf(year)
  const fPrev = factorOf(year - 1)
  const fPrev2 = factorOf(year - 2)
  const cur = (row: Record<string, number | string>, fx: number, yy: number) => {
    if (yy === y0) return row[`base_${y0}`] as number
    if (yy < y0) return row[`base_${yy}`] as number
    return Math.round(((row[`base_${y0}`] as number) * fx) / 100) * 100
  }
  const salary_table: YearData['salary_table'] = {}
  for (const [g, row] of Object.entries(base.salary_table)) {
    salary_table[g] = {
      ...row,
      [`base_${year}`]: cur(row, f, year),
      [`base_${year - 1}`]: cur(row, fPrev, year - 1),
      [`base_${year - 2}`]: cur(row, fPrev2, year - 2),
    }
  }
  const rows: YearData['pension_table']['rows'] = {}
  for (const [g, r] of Object.entries(base.pension_table.rows)) {
    // 1~4월 = 전년 5~12월 기준소득월액, 5~12월 = 그해 인상 반영
    const ja = year - 1 === y0 ? r.std_income_may_dec : roundDown(r.std_income_may_dec * fPrev, -1)
    const md = roundDown(r.std_income_may_dec * f, -1)
    rows[g] = {
      ...r,
      std_income_jan_apr: ja,
      contribution_jan_apr: roundDown(ja * base.pension_table.contribution_rate, -1),
      std_income_may_dec: md,
      contribution_may_dec: roundDown(md * base.pension_table.contribution_rate, -1),
    }
  }
  const next: YearData = {
    ...base,
    year,
    raise_rate: f / fPrev - 1,
    salary_table,
    pension_table: { ...base.pension_table, rows },
    overtime: { ...base.overtime, unit_rate: { ...base.overtime.unit_rate } },
    performance_bonus: { ...base.performance_bonus },
  }
  for (const k of Object.keys(next.overtime.unit_rate) as (keyof YearData['overtime']['unit_rate'])[]) {
    next.overtime.unit_rate[k] = (baseSalary(next, base.overtime.reference_grade[k]) * 0.55 * 1.5) / 209
  }
  // 성과급: 올해 금액 × (전년 봉급표 배율). 계산식(전년 금액 × 기준호봉 전년/전전년 본봉)이 이 값을 내도록 전년 금액을 맞춘다
  for (const key of ['regular_teacher', 'fixed_term', 'vice_principal', 'principal'] as const) {
    const t = base.performance_bonus[key]
    // 올해 성과급은 작년 보수 수준 기준 → 내년 성과급 = 올해 금액 × (올해/작년 기준호봉 본봉) × 그 뒤 누적 배율
    const lift = (baseSalary(base, t.ref_grade) / baseSalary(base, t.ref_grade, 'prev')) * fPrev
    const ratio = baseSalary(next, t.ref_grade, 'prev') / baseSalary(next, t.ref_grade, 'prev2')
    next.performance_bonus[key] = {
      ...t,
      prev_year: { S: (t.S * lift) / ratio, A: (t.A * lift) / ratio, B: (t.B * lift) / ratio },
    }
  }
  const h = base.projection?.holidays[String(year)]
  if (h) next.official = { ...base.official, holiday_dates: { seol: h.seol, chuseok: h.chuseok } }
  next.calendar = { ...base.calendar, days_in_month: base.calendar.days_in_month.map((v, i) => (i === 1 ? (new Date(year, 2, 0).getDate()) : v)) }
  return next
}

/** 다음 해 입력: 12월 호봉, 재직년수 +1, 1년 내내 근무, 작년 7~12월 근무 6개월 */
function nextInput(input: SalaryInput, r: SalaryResult, year: number, d: YearData): SalaryInput {
  const dec = Math.min(MAX_GRADE, monthlyGrades(input)[11])
  const h = d.official.holiday_dates
  const h2 = r.workDays.slice(6).filter((x) => x >= 15).length
  return {
    ...input,
    ...recurringDecember(input),
    year,
    grade: Number.isFinite(dec) ? dec : input.grade,
    years: input.years + 1,
    cert1Month: null,
    prevH2Months: h2,
    seolMonth: h ? Number(h.seol.slice(5, 7)) : input.seolMonth,
    chuseokMonth: h ? Number(h.chuseok.slice(5, 7)) : input.chuseokMonth,
    workStart: `${year}-01-01`,
    workEnd: `${year}-12-31`,
    otherPay: input.otherPay.map(() => 0),
    raiseRate: null,
    // 기간제는 다음 해 재계약을 가정하지 않는다 → 화면에서 안내
  }
}

/**
 * 정년퇴직일 (교육공무원법 제47조): 만 62세가 되는 날이 3~8월이면 그해 8월 31일,
 * 9~12월이면 다음 해 2월 말일, 1~2월이면 그해 2월 말일. 태어난 달만 받으므로 그 달 안에서 생일 차이는 무시한다.
 */
export function retirementDate(birthYear: number, birthMonth: number, retireAge = 62): string {
  const y = birthYear + retireAge
  if (birthMonth >= 3 && birthMonth <= 8) return `${y}-08-31`
  const ry = birthMonth >= 9 ? y + 1 : y
  return `${ry}-02-${new Date(ry, 2, 0).getDate()}`
}

/** k년 뒤 금액을 지금 돈 가치로(물가상승률로 나눔) */
export function presentValue(amount: number, yearsAhead: number, inflation: number): number {
  return Math.round(amount / (1 + inflation) ** yearsAhead)
}

/**
 * 올해 조건에서 시작해 years년 뒤까지 해마다 계산한다.
 * rates[k] = (올해+k+1)년 봉급 인상률. endDate(정년퇴직일)가 있으면 그해는 그날까지만 근무하고 거기서 멈춘다.
 */
export function projectSalary(
  input: SalaryInput,
  base: YearData,
  rates: number[],
  endDate?: string,
  allowanceRate: number = base.projection?.allowance_rate ?? 0,
): ProjectionYear[] {
  const factors = new Map<number, number>([[base.year, 1]])
  let fx = 1
  rates.forEach((rt, k) => {
    fx *= 1 + rt
    factors.set(base.year + k + 1, fx)
  })
  const factorOf = (y: number) => (y <= base.year ? 1 : (factors.get(y) ?? fx))
  const out: ProjectionYear[] = []
  let prevInput = input
  let prevResult = calculateStandard(input, base)
  for (let k = 0; k < rates.length; k++) {
    const year = base.year + k + 1
    const af = (1 + allowanceRate) ** (k + 1)
    const d = scaleAllowances(dataForYear(base, year, factorOf), af)
    const last = endDate !== undefined && Number(endDate.slice(0, 4)) === year
    const next = nextInput(prevInput, prevResult, year, d)
    // 직접 넣은 정액 수당(가족수당·연구비·급식비·보전수당)도 같은 배율로. 기타 수당·공제는 그대로
    const scaled = {
      ...next,
      familyAllowance: scaleAmt(recurringDecember(input).familyAllowance ?? input.familyAllowance, af),
      researchAllowance: scaleAmt(input.researchAllowance, af),
      mealAllowance: scaleAmt(input.mealAllowance, af),
      positionSupplement: scaleAmt(input.positionSupplement, af),
    }
    const inp = last ? { ...scaled, workEnd: endDate } : scaled
    const res = calculateStandard(inp, d)
    out.push({ year, factor: factorOf(year), rate: rates[k], input: inp, result: res })
    if (last) break
    prevInput = inp
    prevResult = res
  }
  return out
}
