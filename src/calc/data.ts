/**
 * 연도별 기준 데이터(data/{연도}.json) 접근기.
 * 엑셀 VLOOKUP(근사 일치)과 같은 동작: 찾는 값 이하인 마지막 행.
 *
 * 새해 데이터는 src/data/{연도}.json 파일을 추가하기만 하면 자동으로 읽힌다(아래 import.meta.glob).
 * 가장 최근 연도가 CURRENT_YEAR가 되어 첫 화면·저장값 기본 연도로 쓰인다.
 */
import { round, roundDown, roundUp } from './round'
import type { BonusGrade, TeacherType } from './types'

/** 키 이름이 연도를 포함한다: base_{올해}, base_{작년}, base_{재작년} */
type SalaryRow = Record<string, number | string>
interface PensionRow {
  std_income_jan_apr: number
  contribution_jan_apr: number
  health_factor: number
  std_income_may_dec: number
  contribution_may_dec: number
}
interface BonusTable {
  S: number
  A: number
  B: number
  prev_year: { S: number; A: number; B: number }
  ref_grade: number
}
interface TaxRow {
  from_krw: number
  from_k: number
  to_k: number | null
  by_dependents: number[]
}

export interface YearData {
  year: number
  raise_rate: number
  /** n년 뒤 월급 계산의 기본 가정(인상률·명절 날짜). 없으면 그 기능을 숨긴다 */
  projection?: {
    note?: string
    raise_rates: Record<string, number>
    default_rate: number
    /** 태어난 해를 모를 때 보여 줄 햇수 */
    max_years: number
    /** 정액 수당(급식비·교직수당·가족수당 등) 매년 인상률 */
    allowance_rate: number
    /** 지금 돈 가치 환산 물가상승률 */
    inflation_rate: number
    /** 교원 정년(만 나이) */
    retire_age: number
    holidays: Record<string, { seol: string; chuseok: string }>
    sources?: string[]
  }
  salary_table: Record<string, SalaryRow>
  /** contribution_rate: 공무원연금 기여율 (엑셀 4대보험 시트의 기간제 국민연금 상한 판정에도 쓰임) */
  pension_table: { contribution_rate: number; rows: Record<string, PensionRow> }
  overtime: {
    unit_rate: { vice_principal: number; grade_30_plus: number; grade_20_29: number; grade_le_19: number }
    /** 단가를 정하는 기준호봉 (교감 25, 30호봉 이상 23, 20~29호봉 21, 19호봉 이하 18) */
    reference_grade: { vice_principal: number; grade_30_plus: number; grade_20_29: number; grade_le_19: number }
  }
  allowances: {
    teaching: number
    homeroom: number
    department_head: number
    vice_principal_position: number
    principal_position: number
    principal_management_rate: number
    senior_teacher: number
    holiday_bonus_rate: number
    research_under_5_years: number
    /** 정근수당 지급률: 키 "0"~"9", "10+" (엑셀 ver19 = 공무원수당 등에 관한 규정 별표 2) */
    longevity_rate_by_years: Record<string, number>
    /** 엑셀 방식 정근수당 가산금: 키 "<5", "5-9", "10-14", "15-19", "20+" */
    longevity_addon_by_years: Record<string, number>
    /** 엑셀 방식 추가가산금: 키 "20-24", "25+" */
    longevity_extra_addon: Record<string, number>
  }
  allowance_codes: {
    /** 특수교사 등 수당: 엑셀 코드 1~8 → 이름·금액 (6 실과수당은 호봉별) */
    special_teacher: Record<string, { name: string; amount: number | null }>
    special_teacher_grade6_by_grade: { min_grade: number; amount: number }[]
  }
  performance_bonus: {
    regular_teacher: BonusTable
    fixed_term: BonusTable
    vice_principal: BonusTable
    principal: BonusTable
    rounding: Record<string, 'up' | 'down'>
    months_default: number
  }
  insurance: {
    health_total_rate: number
    health_employee_rate: number
    ltc_rate_of_health: number
    employment_employee_rate: number
    national_pension_rate: number
  }
  income_tax: {
    local_tax_rate: number
    excel_monthly_factor: number[]
    excel_nontaxable_monthly: number
    collection_rate_options: number[]
    simplified_table_year: number
    /** 본표가 원문과 같음을 확인한 개정판 (화면 표기용, 예: "2026.2.27 개정") */
    simplified_table_revision: string
    simplified_table: TaxRow[]
    child_deduction: { periods: { from_month: number; one: number; two: number; per_extra: number }[]; source: string }
  }
  /** work_recognition_min_days: 그 달을 '근무한 달'로 치는 최소 일수 (정근수당 인정월) */
  calendar: { seol_month: number; chuseok_month: number; days_in_month: number[]; work_recognition_min_days: number }
  /** 월별 실제 방식에서 쓰는 현행 규정 값 (엑셀과 다른 부분) */
  official: {
    longevity_addon: { min_years: number; amount: number }[]
    longevity_extra: { min_years: number; amount: number }[]
    national_pension: { employee_rate: number; income_cap_by_month: number[]; income_floor_by_month: number[] }
    /** 가족수당 (공무원수당 등에 관한 규정 제10조) */
    family_allowance: { spouse: number; child1: number; child2: number; child3plus: number; other: number; non_child_limit: number }
    /** 명절휴가비 지급 기준일 (설날·추석날, YYYY-MM-DD). 없으면 그 달 근무 여부로 판단 */
    holiday_dates?: { seol: string; chuseok: string }
    /** 6세 이하 자녀 보육 관련 급여 비과세 한도 (자녀 1명당 월) */
    nontaxable_childcare_per_child: number
    /** 첫 화면 기본값으로 쓰는 현행 금액 */
    standard_amounts: { meal: number; research_5plus: number }
    sources: Record<string, string>
  }
}

/** 파일이 계산에 필요한 값을 모두 갖췄는지 확인한다. 빠진 값이 있으면 화면이 아니라 빌드·테스트에서 바로 실패한다. */
/** 계산 코드가 읽는 값 전부. 엔진이 새 값을 읽게 되면 여기에도 넣는다 (빠지면 조용히 0원이 되므로) */
const REQUIRED_PATHS = [
  'year', 'raise_rate', 'salary_table', 'pension_table.rows', 'pension_table.contribution_rate',
  'overtime.unit_rate', 'overtime.reference_grade',
  'allowances.teaching', 'allowances.homeroom', 'allowances.department_head', 'allowances.vice_principal_position',
  'allowances.principal_position', 'allowances.principal_management_rate', 'allowances.senior_teacher',
  'allowances.holiday_bonus_rate', 'allowances.research_under_5_years',
  'allowances.longevity_rate_by_years', 'allowances.longevity_addon_by_years', 'allowances.longevity_extra_addon',
  'allowance_codes.special_teacher', 'allowance_codes.special_teacher_grade6_by_grade',
  'performance_bonus.regular_teacher', 'performance_bonus.fixed_term', 'performance_bonus.vice_principal', 'performance_bonus.principal',
  'performance_bonus.rounding',
  'insurance.health_total_rate', 'insurance.health_employee_rate', 'insurance.ltc_rate_of_health', 'insurance.employment_employee_rate',
  'income_tax.local_tax_rate', 'income_tax.excel_monthly_factor', 'income_tax.excel_nontaxable_monthly',
  'income_tax.collection_rate_options', 'income_tax.simplified_table_year', 'income_tax.simplified_table_revision', 'income_tax.simplified_table',
  'income_tax.child_deduction.periods',
  'calendar.seol_month', 'calendar.chuseok_month', 'calendar.days_in_month', 'calendar.work_recognition_min_days',
  'official.longevity_addon', 'official.longevity_extra', 'official.national_pension.employee_rate',
  'official.national_pension.income_cap_by_month', 'official.national_pension.income_floor_by_month',
  'official.family_allowance', 'official.standard_amounts', 'official.nontaxable_childcare_per_child',
]

export function missingPaths(obj: unknown): string[] {
  return REQUIRED_PATHS.filter((path) => {
    let cur: unknown = obj
    for (const k of path.split('.')) {
      if (cur === null || typeof cur !== 'object' || !(k in (cur as object))) return true
      cur = (cur as Record<string, unknown>)[k]
    }
    return cur === null || cur === undefined
  })
}

const FILES = import.meta.glob<{ default: unknown }>('../data/*.json', { eager: true })
const DATA: Record<number, YearData> = {}
for (const [path, mod] of Object.entries(FILES)) {
  const m = /(\d{4})\.json$/.exec(path)
  if (!m) continue
  const missing = missingPaths(mod.default)
  if (missing.length) throw new Error(`data/${m[1]}.json에 필요한 값이 없습니다: ${missing.join(', ')}`)
  DATA[Number(m[1])] = mod.default as YearData
}

export const AVAILABLE_YEARS = Object.keys(DATA).map(Number).sort((a, b) => a - b)
/** 데이터가 있는 가장 최근 연도 = 첫 화면 기본 연도 */
export const CURRENT_YEAR = AVAILABLE_YEARS[AVAILABLE_YEARS.length - 1]

export function getYearData(year: number): YearData {
  const d = DATA[year]
  if (!d) throw new Error(`${year}년 기준 데이터가 없습니다`)
  return d
}

/** "5-9", "10+", "<5" 같은 구간 키에서 y가 속한 값 (없으면 0) */
export function rangeLookup(table: Record<string, number>, y: number): number {
  for (const [k, v] of Object.entries(table)) {
    let lo: number
    let hi: number
    if (k.startsWith('<')) [lo, hi] = [-Infinity, Number(k.slice(1)) - 1]
    else if (k.endsWith('+')) [lo, hi] = [Number(k.slice(0, -1)), Infinity]
    else if (k.includes('-')) [lo, hi] = k.split('-').map(Number) as [number, number]
    else [lo, hi] = [Number(k), Number(k)]
    if (y >= lo && y <= hi) return v
  }
  return 0
}

/** 정렬된 숫자 키에서 x 이하인 가장 큰 키 (VLOOKUP 근사 일치) */
function floorKey(keys: number[], x: number): number | undefined {
  let found: number | undefined
  for (const k of keys) {
    if (k <= x) found = k
    else break
  }
  return found
}

function sortedKeys(obj: Record<string, unknown>): number[] {
  return Object.keys(obj)
    .map(Number)
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b)
}

const keyCache = new WeakMap<object, number[]>()
function keysOf(obj: Record<string, unknown>): number[] {
  let k = keyCache.get(obj)
  if (!k) {
    k = sortedKeys(obj)
    keyCache.set(obj, k)
  }
  return k
}

export const MIN_GRADE = 8
export const MAX_GRADE = 50

/** 호봉별 본봉 (해당 연도) */
export function baseSalary(d: YearData, grade: number, which: 'current' | 'prev' | 'prev2' = 'current'): number {
  const k = floorKey(keysOf(d.salary_table), grade)
  if (k === undefined) return NaN
  const row = d.salary_table[String(k)]
  const y = which === 'prev' ? d.year - 1 : which === 'prev2' ? d.year - 2 : d.year
  const v = row[`base_${y}`]
  return typeof v === 'number' ? v : NaN
}

/** 기여금표 (집계표 AL:AT). col 3 = 1~4월 기여금, col 7 = 5~12월 기여금 */
export function pensionContribution(d: YearData, grade: number, period: 'janApr' | 'mayDec' = 'janApr'): number {
  const k = floorKey(keysOf(d.pension_table.rows), grade)
  if (k === undefined) return NaN
  const row = d.pension_table.rows[String(k)]
  return period === 'janApr' ? row.contribution_jan_apr : row.contribution_may_dec
}

/** 간이세액표 조회. x = 월급여(원), dependents = 공제대상가족수(1~11) */
export function simplifiedTax(d: YearData, x: number, dependents: number): number {
  const rows = d.income_tax.simplified_table
  if (!(x >= rows[0].from_krw)) return NaN
  let lo = 0
  let hi = rows.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (rows[mid].from_krw <= x) lo = mid
    else hi = mid - 1
  }
  const col = Math.min(Math.max(Math.round(dependents), 1), 11) - 1
  return rows[lo].by_dependents[col] ?? 0
}

/** standard 전용: 2026 시행령 별표2의 저급여·가족 11명 초과·1천만원 초과 산식. compat 조회는 보존 */
export function standardSimplifiedTax(d: YearData, x: number, dependents: number): number {
  if (x < d.income_tax.simplified_table[0].from_krw) return 0
  const n = Math.max(1, Math.floor(dependents))
  const at = (wage: number) => {
    const eleven = simplifiedTax(d, wage, Math.min(11, n))
    return Math.max(0, eleven - (n > 11 ? (simplifiedTax(d, wage, 10) - eleven) * (n - 11) : 0))
  }
  if (x <= 10000000) return at(x)
  const base = at(10000000)
  if (x <= 14000000) return base + 25000 + (x - 10000000) * 0.98 * 0.35
  if (x <= 28000000) return base + 1397000 + (x - 14000000) * 0.98 * 0.38
  if (x <= 30000000) return base + 6610600 + (x - 28000000) * 0.98 * 0.4
  if (x <= 45000000) return base + 7394600 + (x - 30000000) * 0.4
  if (x <= 87000000) return base + 13394600 + (x - 45000000) * 0.42
  return base + 31034600 + (x - 87000000) * 0.45
}

const BONUS_KEY: Record<TeacherType, keyof Pick<YearData['performance_bonus'], 'regular_teacher' | 'fixed_term' | 'vice_principal' | 'principal'>> = {
  regular: 'regular_teacher',
  fixedTerm: 'fixed_term',
  vicePrincipal: 'vice_principal',
  principal: 'principal',
}

/**
 * 성과급 금액 (엑셀 집계표 L51:L74 가계산).
 * 전년 금액 × (당해 기준호봉 본봉 ÷ 전년 기준호봉 본봉) × 지급개월/12, 10원 단위 올림(교감은 버림).
 * 엑셀의 '당해/전년'은 호봉표의 전년도/전전년도 열을 쓴다(작성자 설계 그대로).
 */
export function performanceBonus(d: YearData, type: TeacherType, grade: BonusGrade, months: number): number {
  const key = BONUS_KEY[type]
  const t = d.performance_bonus[key]
  const ref = t.ref_grade
  const q = (t.prev_year[grade] * baseSalary(d, ref, 'prev')) / baseSalary(d, ref, 'prev2')
  const v = (q * months) / 12
  return d.performance_bonus.rounding[key] === 'down' ? roundDown(v, -1) : roundUp(v, -1)
}

/** 초과근무 시간당 단가 (집계표 X5:X8) */
/** 시간외근무 시간당 단가 공식: 기준호봉 본봉 × 55% ÷ 209 × 150% (unit_rate가 이 값과 같은지 테스트가 확인) */
export function overtimeUnitFormula(d: YearData, key: keyof YearData['overtime']['unit_rate']): number {
  return (baseSalary(d, d.overtime.reference_grade[key]) * 0.55 * 1.5) / 209
}

export function overtimeUnit(d: YearData, type: TeacherType, grade: number): number {
  const u = d.overtime.unit_rate
  if (type === 'vicePrincipal') return u.vice_principal
  if (grade >= 30) return u.grade_30_plus
  if (grade >= 20) return u.grade_20_29
  return u.grade_le_19
}

/**
 * 보수인상률을 직접 넣었을 때의 기준 데이터 (엑셀 급여명세서 O4 = 집계표 F1).
 * 엑셀 집계표 E열(올해 본봉), X열(초과근무 단가), AQ·AR열(5~12월 기여금)이 인상률을 따라 바뀐다.
 * - 8~12호봉: 엑셀에 값이 직접 적혀 있다(특별 인상분) → 그대로
 * - 13~40호봉: ROUND(작년 본봉 × (1 + 인상률), -2)
 * - 41호봉: ROUND(40호봉 + (작년 41호봉 − 작년 40호봉) × (1 + 인상률), -2)
 * - 42호봉부터: 앞 호봉 + 41호봉 증가분
 * - 초과근무 단가: 기준호봉 본봉 × 55% × 1 ÷ 209 × 150% (엑셀 X5:X8 순서 그대로)
 * - 기여금표 5~12월분(집계표 AQ·AR열): 1~4월 기준소득월액 × (1 + 인상률)
 * 기여금표 1~4월분·성과급표·간이세액표는 엑셀에서도 값이라 바뀌지 않는다.
 */
export const RAISE_FORMULA_FROM_GRADE = 13
export const RAISE_STEP_FROM_GRADE = 41
const raiseCache = new Map<string, YearData>()
export function withRaiseRate(d: YearData, raise: number | null | undefined): YearData {
  if (raise === null || raise === undefined || !Number.isFinite(raise) || raise === d.raise_rate) return d
  const ck = `${d.year}:${raise}`
  const hit = raiseCache.get(ck)
  if (hit) return hit
  const cur = `base_${d.year}`
  const prev = `base_${d.year - 1}`
  const table: Record<string, SalaryRow> = {}
  const keys = keysOf(d.salary_table)
  let step = 0
  for (const g of keys) {
    const row = { ...d.salary_table[String(g)] }
    const p = row[prev]
    if (g >= RAISE_FORMULA_FROM_GRADE && typeof p === 'number') {
      if (g < RAISE_STEP_FROM_GRADE) row[cur] = round(p * (1 + raise), -2)
      else if (g === RAISE_STEP_FROM_GRADE) {
        const lastCur = table[String(g - 1)][cur] as number
        const lastPrev = d.salary_table[String(g - 1)][prev] as number
        row[cur] = round(lastCur + (p - lastPrev) * (1 + raise), -2)
        step = (row[cur] as number) - lastCur
      } else row[cur] = (table[String(g - 1)][cur] as number) + step
    }
    table[String(g)] = row
  }
  const next: YearData = { ...d, raise_rate: raise, salary_table: table, overtime: { ...d.overtime, unit_rate: { ...d.overtime.unit_rate } } }
  for (const k of Object.keys(next.overtime.unit_rate) as (keyof YearData['overtime']['unit_rate'])[]) {
    next.overtime.unit_rate[k] = ((((baseSalary(next, d.overtime.reference_grade[k]) * 0.55) * 1) / 209) * 1.5)
  }
  // 기여금표 5~12월 (집계표 AQ·AR열): 기준소득월액 = ROUNDDOWN(1~4월 기준소득월액 × (1 + 인상률), -1), 기여금 = ROUNDDOWN(그 값 × 기여율, -1)
  const rows: YearData['pension_table']['rows'] = {}
  for (const [k, r] of Object.entries(d.pension_table.rows)) {
    const std = roundDown(r.std_income_jan_apr * (1 + raise), -1)
    rows[k] = { ...r, std_income_may_dec: std, contribution_may_dec: roundDown(std * d.pension_table.contribution_rate, -1) }
  }
  next.pension_table = { ...d.pension_table, rows }
  if (raiseCache.size > 50) raiseCache.clear()
  raiseCache.set(ck, next)
  return next
}

/** 간이세액표 자녀 세액 차감 (8세 이상 20세 이하 자녀 수, 그 달에 적용되는 개정표 기준) */
export function childTaxDeduction(d: YearData, children: number, monthIndex: number): number {
  const n = Math.max(0, Math.floor(children))
  if (n === 0) return 0
  let c = d.income_tax.child_deduction.periods[0]
  for (const p of d.income_tax.child_deduction.periods) if (monthIndex + 1 >= p.from_month) c = p
  if (n === 1) return c.one
  return c.two + (n - 2) * c.per_extra
}
