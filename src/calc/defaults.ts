import { CURRENT_YEAR, getYearData } from './data'
import type { SalaryInput } from './types'

/** 성과급 지급월 기본값 (교원 성과상여금은 보통 3~5월 지급) */
export const DEFAULT_BONUS_MONTH = 4

/**
 * 처음 화면에 보이는 기본값.
 * 엑셀 ver19 기본 설정을 따르되, 1월 정근수당 계산에 쓰는 '전년 7~12월 급여 개월'은
 * 계속 근무하는 교사가 대부분이므로 6개월로 둔다(엑셀 기본값 7 = 정근수당 없음).
 * 성과급은 정교사 대부분이 받으므로 A등급·4월 지급을 기본으로 둔다(엑셀 기본값은 '해당없음').
 * 정기승급월은 3월 임용자가 가장 많아 3월로 둔다(엑셀 기본값은 '승급 없음').
 * 교원연구비(재직 5년 이상)는 2023.3.1부터 월 6만 원(엑셀 기본값 7.5만 원은 5년 미만 금액).
 * 전월 출근일수 기본값은 엑셀 예시값(방학 반영: 1월분 0일, 7월분 10일, 8월분 7일 등)이다.
 */
export function defaultInput(year = CURRENT_YEAR): SalaryInput {
  const d = getYearData(year)
  return {
    year,
    teacherType: 'regular',
    grade: 20,
    years: 10,
    stepMonth: 3,
    cert1Month: null,
    prevH2Months: 6,
    bonusGrade: 'A',
    bonusMonth: DEFAULT_BONUS_MONTH,
    bonusMonths: 12,
    seolMonth: d.calendar.seol_month,
    chuseokMonth: d.calendar.chuseok_month,
    homeroom: true,
    departmentHead: false,
    seniorTeacher: false,
    pensionDone: false,
    familyAllowance: 0,
    researchAllowance: d.official.standard_amounts.research_5plus,
    mealAllowance: d.official.standard_amounts.meal,
    positionSupplement: 0,
    specialAllowance: 'none',
    taxDependents: 1,
    taxChildren: 0,
    childcareChildren: 0,
    taxRate: 1,
    raiseRate: null,
    workStart: `${year}-01-01`,
    workEnd: `${year}-12-31`,
    attendance: [0, 0, 5, 15, 15, 15, 15, 10, 7, 15, 15, 15],
    overtimeHours: Array(12).fill(0),
    otherPay: Array(12).fill(0),
    otherAllowance1: 0,
    otherAllowance2: 0,
    deductMutual: 0,
    deductSchoolMeal: 0,
    deductClub: 0,
    deductOther: 0,
  }
}

