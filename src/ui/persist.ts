/**
 * 입력값 보관: URL(공유 링크)과 브라우저 저장소(다시 열었을 때 복원).
 * 서버로는 아무것도 보내지 않는다 (CLAUDE.md 규칙 5).
 */
import { AVAILABLE_YEARS, CURRENT_YEAR, DEDUCTION_ITEMS, SETTLEMENT_ITEMS, defaultInput, getYearData, type CalcMode, type MonthlyOverride, type SalaryInput } from '../calc'

const STORAGE_KEY = 'teacher-pay:v1'

export interface Saved {
  input: SalaryInput
  mode: CalcMode
}

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  const bin = atob(b64)
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/** 기본값과 다른 항목만 담는다 → 링크가 짧아진다 */
function diffFromDefault(input: SalaryInput): Partial<SalaryInput> {
  const def = defaultInput(input.year) as unknown as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(input)) {
    if (JSON.stringify(v) !== JSON.stringify(def[k])) out[k] = v
  }
  return out as Partial<SalaryInput>
}

/** 저장된 값을 현재 스키마에 맞춰 안전하게 복원 (모르는 키·잘못된 타입·범위 밖 값은 기본값으로) */
export function sanitize(partial: unknown, year?: number): SalaryInput {
  // 연도: 인자 > 저장값 안의 year > 최신 연도. 데이터가 없는 연도면 최신 연도
  const want = year ?? (partial && typeof partial === 'object' ? (partial as { year?: unknown }).year : undefined)
  const y = typeof want === 'number' && AVAILABLE_YEARS.includes(want) ? want : CURRENT_YEAR
  const base = defaultInput(y)
  if (!partial || typeof partial !== 'object') return base
  const src = partial as Record<string, unknown>
  const r = { ...base }
  const numOr = (k: string, lo: number, hi: number, def: number) => {
    const v = src[k]
    return typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : def
  }
  const monthOrNull = (k: string, lo: number, def: number | null) => {
    const v = src[k]
    if (v === null) return null
    return typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= 12 ? v : def
  }
  const bool = (k: string, def: boolean) => (typeof src[k] === 'boolean' ? (src[k] as boolean) : def)
  const money = (k: string, def: number) => numOr(k, 0, 100000000, def)
  const arr = (k: string, hi: number, def: number[]) => {
    const v = src[k]
    return Array.isArray(v) && v.length === 12 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? v.map((x) => clamp(Math.round(x as number), 0, hi)) : def
  }
  if (['regular', 'fixedTerm', 'vicePrincipal', 'principal'].includes(src.teacherType as string)) r.teacherType = src.teacherType as SalaryInput['teacherType']
  r.grade = numOr('grade', 8, 50, base.grade)
  r.years = numOr('years', 0, 45, base.years)
  r.stepMonth = monthOrNull('stepMonth', 2, base.stepMonth)
  r.cert1Month = monthOrNull('cert1Month', 2, base.cert1Month)
  r.prevH2Months = src.prevH2Months === null ? null : numOr('prevH2Months', 0, 6, base.prevH2Months ?? 6)
  r.bonusGrade = src.bonusGrade === null ? null : ['S', 'A', 'B'].includes(src.bonusGrade as string) ? (src.bonusGrade as SalaryInput['bonusGrade']) : base.bonusGrade
  r.bonusMonth = monthOrNull('bonusMonth', 1, base.bonusMonth)
  r.bonusMonths = numOr('bonusMonths', 1, 12, base.bonusMonths)
  r.seolMonth = numOr('seolMonth', 1, 6, base.seolMonth)
  r.chuseokMonth = numOr('chuseokMonth', 7, 12, base.chuseokMonth)
  r.homeroom = bool('homeroom', base.homeroom)
  r.departmentHead = bool('departmentHead', base.departmentHead)
  r.seniorTeacher = bool('seniorTeacher', base.seniorTeacher)
  r.pensionDone = bool('pensionDone', base.pensionDone)
  r.familyAllowance = money('familyAllowance', base.familyAllowance)
  r.researchAllowance = money('researchAllowance', base.researchAllowance)
  r.mealAllowance = money('mealAllowance', base.mealAllowance)
  r.positionSupplement = money('positionSupplement', base.positionSupplement)
  const kinds = ['none', 'special', 'counselor', 'health', 'nutrition', 'librarian', 'practical']
  if (kinds.includes(src.specialAllowance as string)) r.specialAllowance = src.specialAllowance as SalaryInput['specialAllowance']
  r.taxDependents = numOr('taxDependents', 1, 20, base.taxDependents)
  r.taxChildren = numOr('taxChildren', 0, 10, base.taxChildren)
  r.childcareChildren = numOr('childcareChildren', 0, 10, base.childcareChildren)
  r.taxRate = getYearData(y).income_tax.collection_rate_options.includes(src.taxRate as number) ? (src.taxRate as number) : base.taxRate
  // 보수인상률: 0~20%, 0.01%p 단위. 없거나 범위 밖이면 고시 인상률(null)
  const rr = src.raiseRate
  r.raiseRate = typeof rr === 'number' && Number.isFinite(rr) && rr >= 0 && rr <= 0.2 ? Math.round(rr * 10000) / 10000 : null
  const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && v.startsWith(`${y}-`)
  if (isDate(src.workStart)) r.workStart = src.workStart as string
  if (isDate(src.workEnd)) r.workEnd = src.workEnd as string
  r.attendance = arr('attendance', 15, base.attendance)
  r.overtimeHours = arr('overtimeHours', 200, base.overtimeHours)
  r.otherPay = arr('otherPay', 100000000, base.otherPay)
  r.otherAllowance1 = money('otherAllowance1', base.otherAllowance1)
  r.otherAllowance2 = money('otherAllowance2', base.otherAllowance2)
  r.deductMutual = money('deductMutual', base.deductMutual)
  r.deductSchoolMeal = money('deductSchoolMeal', base.deductSchoolMeal)
  r.deductClub = money('deductClub', base.deductClub)
  r.deductOther = money('deductOther', base.deductOther)
  for (const k of ['pensionMonthlyIncome', 'healthMonthlyWage', 'annualTaxableBonus'] as const) {
    const v = src[k]
    if (v === null || typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100000000)
      r[k] = v === null ? null : Math.round(v)
  }
  if (src.bonusTaxMethod === 'neis' || src.bonusTaxMethod === 'monthly' || src.bonusTaxMethod === 'payment') r.bonusTaxMethod = src.bonusTaxMethod
  if (typeof src.performanceTaxNextMonth === 'boolean') r.performanceTaxNextMonth = src.performanceTaxNextMonth
  if (Array.isArray(src.monthlyOverrides) && src.monthlyOverrides.length === 12) {
    r.monthlyOverrides = src.monthlyOverrides.map((item): MonthlyOverride => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return {}
      const m: MonthlyOverride = {}
      for (const k of ['familyAllowance', 'taxDependents', 'taxChildren', 'childcareChildren', 'taxRate', 'neisBonusCumulative', ...DEDUCTION_ITEMS] as const) {
        const v = item[k]
        if (typeof v !== 'number' || !Number.isFinite(v)) continue
        if (k === 'taxRate') { if (getYearData(y).income_tax.collection_rate_options.includes(v)) m[k] = v; continue }
        const lo = (SETTLEMENT_ITEMS as readonly string[]).includes(k) ? -100000000 : k === 'taxDependents' ? 1 : 0
        const hi = k === 'taxDependents' ? 20 : k === 'taxChildren' || k === 'childcareChildren' ? 10 : 100000000
        m[k] = clamp(Math.round(v), lo, hi)
      }
      if (m.taxChildren !== undefined) m.taxChildren = Math.min(m.taxChildren, (m.taxDependents ?? r.taxDependents) - 1)
      return m
    })
  }
  return r
}

function clamp(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo
  return Math.min(hi, Math.max(lo, n))
}

export function encodeShare(saved: Saved): string {
  const payload = { v: 1, m: saved.mode === 'standard' ? 's' : 'c', d: diffFromDefault(saved.input), y: saved.input.year }
  return toBase64Url(JSON.stringify(payload))
}

export function decodeShare(code: string): Saved | null {
  try {
    const p = JSON.parse(fromBase64Url(code)) as { v?: number; m?: string; d?: unknown; y?: number }
    if (p.v !== 1) return null
    return { input: sanitize(p.d, p.y), mode: p.m === 's' ? 'standard' : 'compat' }
  } catch {
    return null
  }
}

export function readFromUrl(): Saved | null {
  try {
    const m = /[#&]s=([A-Za-z0-9_-]+)/.exec(window.location.hash)
    return m ? decodeShare(m[1]) : null
  } catch {
    return null
  }
}

export function shareUrl(saved: Saved): string {
  const u = new URL(window.location.href)
  u.hash = `s=${encodeShare(saved)}`
  return u.toString()
}

export function loadLocal(): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as { input?: unknown; mode?: string }
    return { input: sanitize(p.input), mode: p.mode === 'standard' ? 'standard' : 'compat' }
  } catch {
    return null
  }
}

export function saveLocal(saved: Saved): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
  } catch {
    /* 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 조용히 넘어간다 */
  }
}

export function clearLocal(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
    window.localStorage.removeItem('teacher-pay:birth')
  } catch {
    /* noop */
  }
}
