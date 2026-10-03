/**
 * fixtures의 엑셀 입력 코드 → 계산 엔진 입력(SalaryInput) 변환.
 * 엑셀 셀 의미는 tools/make_samples.py 의 MAP 참고.
 */
import type { SalaryInput, SpecialAllowanceKind, TeacherType } from '../calc/types'

export interface ExcelInputs {
  teacher_type: number
  grade_minus_7: number
  years: number
  step_month_minus_1: number
  cert1_month: number
  prev_h2_months: number
  bonus_grade_code: number
  bonus_month: number
  seol_month: number
  chuseok_month: number
  homeroom_code: number
  head_code: number
  senior_code: number
  pension_done_code: number
  family_code: number
  research_code: number
  meal_code: number
  position_supp_code: number
  special_code: number
  tax_dependents_code: number
  tax_rate: number
  /** 집계표 F1 보수인상률 (없으면 고시 인상률) */
  raise_rate?: number
  work_start: string
  work_end: string
  deduct_mutual: number
  deduct_meal: number
  deduct_club: number
  deduct_other: number
  attendance: number[]
  overtime_hours: number[]
  /** 27행 '기타' 1~12월 (없으면 0) */
  other_pay?: number[]
  /** C34 '기타1 수당', C35 '기타2 수당' (없으면 0) */
  other1?: number
  other2?: number
}

const TYPES: Record<number, TeacherType> = { 1: 'regular', 2: 'fixedTerm', 3: 'vicePrincipal', 4: 'principal' }
const SPECIAL: Record<number, SpecialAllowanceKind> = {
  1: 'special',
  2: 'counselor',
  3: 'health',
  4: 'nutrition',
  5: 'librarian',
  6: 'practical',
  7: 'none',
  8: 'none',
}

export function familyFromCode(c: number): number {
  return c <= 1 ? 0 : c * 10000
}
export function researchFromCode(c: number): number {
  return c <= 1 ? 0 : 50000 + (c - 2) * 5000
}
export function mealFromCode(c: number): number {
  return c <= 1 ? 0 : 140000 + (c - 2) * 10000
}
export function positionFromCode(c: number): number {
  return c <= 1 ? 0 : (c - 1) * 5000
}

export function fromExcel(x: ExcelInputs): SalaryInput {
  const stepD5 = x.step_month_minus_1 + 1
  return {
    year: 2026,
    teacherType: TYPES[x.teacher_type],
    grade: x.grade_minus_7 + 7,
    years: x.years,
    stepMonth: stepD5 >= 13 ? null : stepD5,
    cert1Month: x.cert1_month >= 13 ? null : x.cert1_month,
    prevH2Months: x.prev_h2_months === 7 ? null : x.prev_h2_months,
    bonusGrade: x.bonus_grade_code === 1 ? 'S' : x.bonus_grade_code === 2 ? 'A' : x.bonus_grade_code === 3 ? 'B' : null,
    bonusMonth: x.bonus_month >= 13 ? null : x.bonus_month,
    bonusMonths: 12,
    seolMonth: x.seol_month,
    chuseokMonth: x.chuseok_month,
    homeroom: x.homeroom_code === 1,
    departmentHead: x.head_code === 1,
    seniorTeacher: x.senior_code === 1,
    pensionDone: x.pension_done_code === 1,
    familyAllowance: familyFromCode(x.family_code),
    researchAllowance: researchFromCode(x.research_code),
    mealAllowance: mealFromCode(x.meal_code),
    positionSupplement: positionFromCode(x.position_supp_code),
    specialAllowance: SPECIAL[x.special_code] ?? 'none',
    taxDependents: x.tax_dependents_code,
    taxChildren: 0,
    childcareChildren: 0,
    taxRate: x.tax_rate,
    raiseRate: x.raise_rate ?? null,
    workStart: x.work_start,
    workEnd: x.work_end,
    attendance: [0, ...x.attendance],
    overtimeHours: [0, ...x.overtime_hours],
    otherPay: x.other_pay ?? Array(12).fill(0),
    otherAllowance1: x.other1 ?? 0,
    otherAllowance2: x.other2 ?? 0,
    deductMutual: x.deduct_mutual,
    deductSchoolMeal: x.deduct_meal,
    deductClub: x.deduct_club,
    deductOther: x.deduct_other,
  }
}

/** fixtures 한글 행 이름 → 엔진 결과 접근 */
export const ROW_MAP: Record<string, (r: import('../calc/types').SalaryResult) => { months: number[]; total: number }> = {
  기본급: (r) => r.pay.base,
  정근수당: (r) => r.pay.longevity,
  정근수당가산금: (r) => r.pay.longevityAddon,
  정근수당추가가산금: (r) => r.pay.longevityExtra,
  교원성과급: (r) => r.pay.performanceBonus,
  정액급식비: (r) => r.pay.meal,
  명절휴가비: (r) => r.pay.holidayBonus,
  교직수당: (r) => r.pay.teaching,
  '담임수당(직급보조비)': (r) => r.pay.positionAllowance,
  '부장수당(교장관리수당)': (r) => r.pay.managementAllowance,
  보전및직책: (r) => r.pay.positionSupplement,
  가족수당: (r) => r.pay.family,
  교원연구비: (r) => r.pay.research,
  기타: (r) => r.pay.otherPay,
  원로교사수당: (r) => r.pay.senior,
  특수교사등수당: (r) => r.pay.special,
  시간외정액수당: (r) => r.pay.overtimeFixed,
  초과근무수당: (r) => r.pay.overtime,
  기타1수당: (r) => r.pay.otherAllowance1,
  기타2수당: (r) => r.pay.otherAllowance2,
  지급합계: (r) => r.grossPay,
  소득세: (r) => r.deductions.incomeTax,
  지방소득세: (r) => r.deductions.localTax,
  '기여금(국민연금)': (r) => r.deductions.pension,
  건강보험료: (r) => r.deductions.health,
  장기요양보험: (r) => r.deductions.longTermCare,
  고용보험료: (r) => r.deductions.employment,
  교직원공제비: (r) => r.deductions.deductMutual,
  학교급식비: (r) => r.deductions.deductSchoolMeal,
  상조회비: (r) => r.deductions.deductClub,
  기타공제: (r) => r.deductions.deductOther,
  공제합계: (r) => r.totalDeductions,
  실수령액: (r) => r.netPay,
}
