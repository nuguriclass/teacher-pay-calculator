/**
 * 계산 엔진 입력·출력 타입.
 * 화면(src/ui)은 이 타입만 알면 된다. 엑셀의 숫자 코드는 여기 없다 — 모두 의미 있는 값으로 받는다.
 */

export type TeacherType = 'regular' | 'fixedTerm' | 'vicePrincipal' | 'principal'
export type BonusGrade = 'S' | 'A' | 'B'
export type SpecialAllowanceKind =
  | 'none'
  | 'special' // 특수교사 12만
  | 'counselor' // 상담교사 3만
  | 'health' // 보건교사 4만
  | 'nutrition' // 영양교사 4만
  | 'librarian' // 사서교사 3만
  | 'practical' // 실과수당 (호봉별 3만~5만)

export type CalcMode = 'compat' | 'standard'

/** 길이 12 배열. index 0 = 1월 */
export type Monthly = number[]

export interface SalaryInput {
  year: number
  teacherType: TeacherType
  /** 1월 1일 기준 호봉 (8~50) */
  grade: number
  /** 1월 1일 기준 재직년수 (0~40) */
  years: number
  /** 정기승급월 2~12. null = 올해 승급 없음 */
  stepMonth: number | null
  /** 1급 정교사 자격 취득으로 호봉이 1 오르는 달 2~12 (1월 반영분은 1월 1일 호봉에 이미 포함). null = 해당 없음 */
  cert1Month: number | null
  /**
   * 전년 7~12월 중 급여를 받은 개월 수 0~6 (15일 이상 근무한 달만).
   * null = 1월 정근수당 없음 (엑셀 코드 7).
   */
  prevH2Months: number | null
  bonusGrade: BonusGrade | null
  /** 성과급 지급월 1~12. null = 올해 지급 없음 */
  bonusMonth: number | null
  /** 성과급 지급 기준 근무개월 (보통 12) */
  bonusMonths: number
  seolMonth: number
  chuseokMonth: number
  homeroom: boolean
  departmentHead: boolean
  seniorTeacher: boolean
  /** 공무원연금 기여금 33년 납부 완료 */
  pensionDone: boolean
  /** 월 가족수당 (원) */
  familyAllowance: number
  /** 5년 이상일 때의 월 교원연구비 (원). 5년 미만은 75,000원 고정 */
  researchAllowance: number
  /** 월 정액급식비 (원) */
  mealAllowance: number
  /** 월 보전수당·직책수당 (원) */
  positionSupplement: number
  specialAllowance: SpecialAllowanceKind
  /** 소득세 공제대상 가족 수 (본인 포함) 1~11 */
  taxDependents: number
  /** 간이세액표 자녀 차감용: 8세 이상 20세 이하 자녀 수 (엑셀에 없는 입력, 0이면 엑셀과 같음) */
  taxChildren: number
  /** 6세 이하 자녀 수 — 가족수당 중 보육 관련분 비과세(자녀 1명당 월 20만 원 한도)에 씀. 엑셀에 없는 입력, 0이면 엑셀과 같음 */
  childcareChildren: number
  /** 소득세 원천징수 비율 0.8 / 1 / 1.2 */
  taxRate: number
  /** 보수인상률 직접 입력 (엑셀 급여명세서 O4). null = 그 해 고시 인상률(데이터의 raise_rate) */
  raiseRate: number | null
  /** 근무 시작일 YYYY-MM-DD */
  workStart: string
  /** 근무 종료일 YYYY-MM-DD */
  workEnd: string
  /** 그 달 급여에 반영되는 전월 출근일수. index 0(1월)은 쓰지 않음 */
  attendance: Monthly
  /** 그 달 급여에 반영되는 전월 초과근무시간. index 0(1월)은 쓰지 않음 */
  overtimeHours: Monthly
  /** 기타 지급 (월별 직접 입력) */
  otherPay: Monthly
  /** 매월 같은 금액으로 받는 기타 수당 1·2 */
  otherAllowance1: number
  otherAllowance2: number
  /** 매월 공제 (원) */
  deductMutual: number
  deductSchoolMeal: number
  deductClub: number
  deductOther: number
  /** 실제 방식의 개인 고지 기준액. null/생략 = 추정 */
  pensionMonthlyIncome?: number | null
  healthMonthlyWage?: number | null
  /** 금액·기간이 정해진 상여의 매월 분할 원천징수 특례 */
  bonusTaxMethod?: 'neis' | 'payment' | 'monthly'
  performanceTaxNextMonth?: boolean
  annualTaxableBonus?: number | null
  /** index 0 = 1월. 생략한 칸은 공통 입력/자동 계산, 0은 확정 0원 */
  monthlyOverrides?: MonthlyOverride[]
}

export type MonthlyOverride = Partial<Pick<SalaryInput,
  'familyAllowance' | 'taxDependents' | 'taxChildren' | 'childcareChildren' | 'taxRate'
>> & Partial<Record<DeductionItem, number>> & {
  /** 학교 세금내역에서 확인한 상여누계 (당월 반영분 포함). 뒤 달에도 이어서 사용 */
  neisBonusCumulative?: number
}

export const SETTLEMENT_ITEMS = ['incomeTaxAdjustment', 'localTaxAdjustment', 'pensionAdjustment', 'healthAdjustment', 'longTermCareAdjustment', 'otherAdjustment'] as const

export const PAY_ITEMS = [
  'base',
  'longevity',
  'longevityAddon',
  'longevityExtra',
  'performanceBonus',
  'meal',
  'holidayBonus',
  'teaching',
  'positionAllowance',
  'managementAllowance',
  'positionSupplement',
  'family',
  'research',
  'otherPay',
  'senior',
  'special',
  'overtimeFixed',
  'overtimeHoursRaw',
  'overtime',
  'otherAllowance1',
  'otherAllowance2',
] as const
export type PayItem = (typeof PAY_ITEMS)[number]

export const DEDUCTION_ITEMS = [
  'incomeTax',
  'localTax',
  'pension',
  'health',
  'longTermCare',
  'employment',
  'deductMutual',
  'deductSchoolMeal',
  'deductClub',
  'deductOther',
  ...SETTLEMENT_ITEMS,
] as const
export type DeductionItem = (typeof DEDUCTION_ITEMS)[number]

export interface MonthlyRow {
  months: Monthly
  total: number
}

export interface CalcWarning {
  code: string
  message: string
  month?: number
}

export interface SalaryResult {
  mode: CalcMode
  input: SalaryInput
  grades: Monthly
  years: Monthly
  fullDays: Monthly
  workDays: Monthly
  pay: Record<PayItem, MonthlyRow>
  deductions: Record<DeductionItem, MonthlyRow>
  grossPay: MonthlyRow
  totalDeductions: MonthlyRow
  netPay: MonthlyRow
  /** 근무한 달 기준 월평균 실수령액 (10원 미만 절사) */
  averageNetPay: number
  /** 소득세 계산에 쓴 월 과세 기준액 (엑셀 호환: 연간 평균값) */
  taxBase: Monthly
  warnings: CalcWarning[]
}
