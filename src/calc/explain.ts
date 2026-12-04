/**
 * 항목 이름과 "왜 이 금액?" 설명 문장.
 * 화면은 문장만 받아서 보여준다(계산식은 여기와 compat.ts에만 있다).
 */
import { baseSalary, overtimeUnit, type YearData } from './data'
import { dataFor, longevityRate } from './compat'
import { familyRuleText } from './family'
import { monthSettings } from './monthly'
import { man, won, pct, rate } from './format'
import type { DeductionItem, PayItem, SalaryResult, SpecialAllowanceKind, TeacherType } from './types'

export const TEACHER_TYPE_LABEL: Record<TeacherType, string> = {
  regular: '정교사',
  fixedTerm: '기간제 교사',
  vicePrincipal: '교감',
  principal: '교장',
}

const SPECIAL_LABEL: Record<SpecialAllowanceKind, string> = {
  none: '특수업무수당',
  special: '특수교사 수당',
  counselor: '상담교사 수당',
  health: '보건교사 수당',
  nutrition: '영양교사 수당',
  librarian: '사서교사 수당',
  practical: '실과 수당',
}

export function payLabel(item: PayItem, r: SalaryResult): string {
  const t = r.input.teacherType
  switch (item) {
    case 'base':
      return '본봉'
    case 'longevity':
      return '정근수당'
    case 'longevityAddon':
      return '정근수당 가산금'
    case 'longevityExtra':
      return '정근수당 추가가산금'
    case 'performanceBonus':
      return '성과상여금'
    case 'meal':
      return '정액급식비'
    case 'holidayBonus':
      return '명절휴가비'
    case 'teaching':
      return '교직수당'
    case 'positionAllowance':
      return t === 'vicePrincipal' ? '교감 직급보조비' : t === 'principal' ? '교장 직급보조비' : '담임수당'
    case 'managementAllowance':
      return t === 'principal' ? '관리업무수당' : '보직교사수당(부장)'
    case 'positionSupplement':
      return '보전·직책수당'
    case 'family':
      return '가족수당'
    case 'research':
      return '교원연구비'
    case 'otherPay':
      return '기타 지급'
    case 'senior':
      return '원로교사수당'
    case 'special':
      return SPECIAL_LABEL[r.input.specialAllowance]
    case 'overtimeFixed':
      return '시간외근무수당(정액)'
    case 'overtimeHoursRaw':
      return '엑셀 합산 차이(초과근무 시간 수)'
    case 'overtime':
      return '시간외근무수당(초과)'
    case 'otherAllowance1':
      return '기타 수당 1'
    case 'otherAllowance2':
      return '기타 수당 2'
  }
}

export function deductionLabel(item: DeductionItem, r: SalaryResult): string {
  switch (item) {
    case 'incomeTax':
      return '소득세'
    case 'localTax':
      return '지방소득세'
    case 'pension':
      return r.input.teacherType === 'fixedTerm' ? '국민연금' : '일반기여금(공무원연금)'
    case 'health':
      return '건강보험'
    case 'longTermCare':
      return '노인장기요양보험'
    case 'employment':
      return '고용보험'
    case 'deductMutual':
      return '교직원공제회비'
    case 'deductSchoolMeal':
      return '학교 급식비'
    case 'deductClub':
      return '상조회비'
    case 'deductOther':
      return '기타 공제'
    case 'incomeTaxAdjustment': return '소득세 정산·환급'
    case 'localTaxAdjustment': return '지방소득세 정산·환급'
    case 'pensionAdjustment': return '연금 정산·환급'
    case 'healthAdjustment': return '건강보험 정산·환급'
    case 'longTermCareAdjustment': return '장기요양 정산·환급'
    case 'otherAdjustment': return '기타 정산·반납금'
  }
}

/** 정근수당 가산금 현행표 안내 (official.longevity_addon) */
function addonRule(d: YearData): string {
  return d.official.longevity_addon.map((t) => `${t.min_years === 0 ? '5년 미만' : `${t.min_years}년`} ${man(t.amount)}`).join('·')
}

/** 엑셀 방식 소득세가 1년 지급액을 나누는 개월 수 (2~12월 중 본봉이 있는 달) */
function excelTaxMonths(r: SalaryResult): number {
  return r.pay.base.months.slice(1).filter((x) => x > 1).length
}

function prorate(r: SalaryResult, i: number): string {
  const w = r.workDays[i]
  const f = r.fullDays[i]
  return w >= f ? '' : ` × 근무 ${w}일/${f}일`
}

export function explainPay(item: PayItem, r: SalaryResult, i: number): string {
  const d = dataFor(r.input)
  const g = r.grades[i]
  const y = r.years[i]
  const v = r.pay[item].months[i]
  if (!v) return ''
  switch (item) {
    case 'base': {
      const odd = r.mode === 'compat' && v % 10 !== 0 ? ' (엑셀은 일할한 본봉의 원 단위를 버리지 않습니다)' : ''
      return (g > 40 ? `40호봉 + 근속가봉 ${g - 40}회 = ${won(baseSalary(d, g))}` : `${g}호봉 본봉 ${won(baseSalary(d, g))}`) + prorate(r, i) + odd
    }
    case 'longevity':
      if (i === 0)
        return `본봉 × ${pct(longevityRate(y, d))}(재직 ${y}년) × 전년 7~12월 근무 ${r.input.prevH2Months ?? 0}개월 ÷ 6. 1월·7월에 받습니다`
      return `본봉 × ${pct(longevityRate(y, d))}(재직 ${y}년) × 1~6월 중 ${d.calendar.work_recognition_min_days}일 이상 근무한 달 수 ÷ 6. 1월·7월에 받습니다`
    case 'longevityAddon':
      if (r.mode === 'compat') {
        if (y < 5) return '재직 5년 미만: 월 3만 원'
        if (y < 7) return `재직 5~6년: 월 5만 원${prorate(r, i)} (엑셀 기준. 현행 규정은 4만 원이며 '실제 방식'에 반영)`
      }
      return `재직 ${y}년 구간 월 가산금${prorate(r, i)} (${addonRule(d)})`
    case 'longevityExtra':
      return (y >= 25 ? '재직 25년 이상: 월 3만 원' : '재직 20년 이상: 월 1만 원') + (r.mode === 'compat' ? '' : prorate(r, i))
    case 'performanceBonus':
      return `${r.input.bonusGrade}등급 ${TEACHER_TYPE_LABEL[r.input.teacherType]} 기준 금액(전년 지급액 × 본봉 인상 비율). 확정 금액과 다를 수 있습니다`
    case 'meal':
      return `월 ${won(r.input.mealAllowance)}${prorate(r, i)}`
    case 'holidayBonus':
      return `${i + 1 === r.input.seolMonth ? '설' : '추석'}이 있는 달: ${r.mode === 'compat' ? '본봉' : '월봉급액(일할 전)'} × ${rate(d.allowances.holiday_bonus_rate)}`
    case 'teaching':
      return `월 ${won(d.allowances.teaching)}${prorate(r, i)}`
    case 'positionAllowance':
      return `월 ${won(r.input.teacherType === 'vicePrincipal' ? d.allowances.vice_principal_position : r.input.teacherType === 'principal' ? d.allowances.principal_position : d.allowances.homeroom)}${prorate(r, i)}`
    case 'managementAllowance':
      return r.input.teacherType === 'principal' ? `본봉 × ${rate(d.allowances.principal_management_rate)}${prorate(r, i)}` : `월 ${won(d.allowances.department_head)}${prorate(r, i)}`
    case 'positionSupplement':
      return `월 ${won(r.input.positionSupplement)}${prorate(r, i)}`
    case 'family':
      return r.mode === 'standard' && r.input.monthlyOverrides?.[i]?.familyAllowance !== undefined
        ? `${i + 1}월에 직접 입력한 가족수당 실제 지급액 (소급 포함): ${won(v)}`
        : `월 ${won(r.input.familyAllowance)}${prorate(r, i)} (${familyRuleText(d.official.family_allowance)})`
    case 'research':
      return y < 5 ? `재직 5년 미만: 월 ${won(d.allowances.research_under_5_years)}${r.mode === 'compat' ? '' : prorate(r, i)}` : `월 ${won(r.input.researchAllowance)}${prorate(r, i)}`
    case 'otherPay':
      return '직접 입력한 금액'
    case 'senior':
      return `월 ${won(d.allowances.senior_teacher)}${prorate(r, i)} (교육경력 30년 이상·만 55세 이상)`
    case 'special':
      return r.mode === 'compat' ? '월 정액 (엑셀은 일할 계산 없음)' : `월 정액${prorate(r, i)}`
    case 'overtimeFixed': {
      const unit = overtimeUnit(d, r.input.teacherType, r.grades[Math.max(0, i - 1)])
      const june = r.mode === 'compat' && i === 5 ? ' × 2(엑셀: 6월 보정)' : ''
      return `시간당 ${won(Math.round(unit))} × 10시간 × 전월 출근 ${r.input.attendance[i] ?? 0}일 ÷ 15${june}`
    }
    case 'overtimeHoursRaw':
      return '엑셀 원본은 초과근무 "시간" 입력값이 지급합계에 원 단위로 더해집니다. 엑셀 호환 모드에서만 나타납니다'
    case 'overtime': {
      const unit = overtimeUnit(d, r.input.teacherType, r.grades[Math.max(0, i - 1)])
      return `전월 초과근무 ${r.input.overtimeHours[i]}시간 × 시간당 ${won(Math.round(unit))}`
    }
    case 'otherAllowance1':
    case 'otherAllowance2':
      return '매월 같은 금액으로 직접 입력한 수당'
  }
}

export function explainDeduction(item: DeductionItem, r: SalaryResult, i: number): string {
  const d = dataFor(r.input)
  const v = r.deductions[item].months[i]
  if (!v) return ''
  if (r.mode === 'standard' && r.input.monthlyOverrides?.[i]?.[item] !== undefined)
    return `${i + 1}월에 직접 입력한 ${item.endsWith('Adjustment') ? (v < 0 ? '환급액 (실수령액에 더함)' : '추가 공제액') : '고지·공제액'}: ${won(v)}. 자동 추정 세액·보험료와 구분합니다`
  const settings = r.mode === 'standard' ? monthSettings(r.input, i) : r.input
  const familyNote = `공제가족 ${settings.taxDependents}명`
  const taxNote = (r.input.taxChildren ? `, 자녀 ${r.input.taxChildren}명 차감` : '') + (r.input.taxRate === 1 ? '' : ` × 징수율 ${pct(r.input.taxRate)}`)
  switch (item) {
    case 'incomeTax':
      if (r.mode === 'standard' && (r.input.bonusTaxMethod ?? 'neis') === 'neis') return `나이스 누계 분할: 이달 과세급여(상여 제외) + 이달까지 반영된 상여누계 ÷ 12 = ${won(r.taxBase[i])}. 간이세액표(${familyNote}, 자녀 ${settings.taxChildren}명) × 징수율 ${pct(settings.taxRate)}. 별도 상여·소급 누계 미입력 시 차이가 날 수 있습니다`
      return r.mode === 'compat'
        ? `(1년 지급액 − 월 ${man(d.income_tax.excel_nontaxable_monthly)} 원×${i === 0 ? 12 : excelTaxMonths(r)}개월 − 연구비·기타 등) ÷ ${i === 0 ? 12 : `근무 ${excelTaxMonths(r)}개월`} = ${won(r.taxBase[i])}을 간이세액표(${d.income_tax.simplified_table_year}년, 공제가족 ${r.input.taxDependents}명)에 넣고 × 월별 계수 ${d.income_tax.excel_monthly_factor[i]}(엑셀 방식)${taxNote}`
        : r.pay.longevity.months[i] || r.pay.holidayBonus.months[i] || r.pay.performanceBonus.months[i]
          ? r.input.bonusTaxMethod === 'monthly'
            ? `매월 분할 특례: 상여 외 과세급여 + 연간 과세상여 ÷ 12 = ${won(r.taxBase[i])}을 간이세액표에 대입 (${familyNote}, 징수율 ${pct(settings.taxRate)})`
            : `상여가 있는 달: 직전 상여 다음 달(또는 1월)부터 급여와 상여를 평균 낸 세액 × 개월 수 × 이달 징수율 − 앞 달에 걷은 정기급여 세액 (${familyNote}, 징수율 ${pct(settings.taxRate)})`
          : `이달 소득세 기준액 ${won(r.taxBase[i])}(비과세 제외${r.input.bonusTaxMethod === 'monthly' ? ', 연간 과세상여 ÷ 12 포함' : ''})을 간이세액표(${familyNote}, 자녀 ${settings.taxChildren}명, 징수율 ${pct(settings.taxRate)})에 대입한 예상액`
    case 'localTax':
      return `소득세 × ${rate(d.income_tax.local_tax_rate)}`
    case 'pension':
      if (r.mode === 'standard' && r.input.pensionMonthlyIncome != null) return `입력한 고지 기준소득월액 ${won(r.input.pensionMonthlyIncome)} × ${rate(r.input.teacherType === 'fixedTerm' ? d.official.national_pension.employee_rate : d.pension_table.contribution_rate)}${r.input.teacherType === 'fixedTerm' ? ' (상·하한 적용)' : ''}`
      if (r.input.teacherType === 'fixedTerm')
        return r.mode === 'compat' ? '국민연금 (엑셀 방식: 1월 호봉 기준 4.5%)' : `기준소득월액(과세급여 평균, 상·하한 적용) × ${rate(d.official.national_pension.employee_rate)} (${d.year}년 국민연금 본인 부담)`
      if (r.mode === 'compat') return `호봉별 기여금표 금액 (기준소득월액 × 9%)${v % 10 !== 0 ? ' — 9월 발령이면 엑셀은 원 단위를 버리지 않습니다' : ''}`
      return `호봉별 기여금표로 추정 (기준소득월액 × 9%, ${i < 4 ? '1~4월' : '5~12월'} 기준). 실제 개인 고지액과 다를 수 있습니다`
    case 'health':
      return r.mode === 'compat'
        ? `건강보험료율 본인 ${rate(d.insurance.health_employee_rate)} (엑셀 방식: ${r.input.teacherType === 'fixedTerm' ? '국민연금' : '연금'} 기준소득으로 보수월액을 어림)`
        : `${r.input.healthMonthlyWage == null ? '추정 보수월액(근무월 과세급여 평균)' : `입력한 고지 보수월액 ${won(r.input.healthMonthlyWage)}`} × ${rate(d.insurance.health_employee_rate)}`
    case 'longTermCare':
      return `건강보험료 × ${rate(d.insurance.ltc_rate_of_health)}`
    case 'employment':
      return `보수 × ${rate(d.insurance.employment_employee_rate)} (기간제 교사)`
    default:
      return '직접 입력한 월 공제액'
  }
}

/** 그 달이 평달보다 많은 이유 (차트 표시용) */
export function monthHighlights(r: SalaryResult, i: number): string[] {
  const out: string[] = []
  if (r.pay.longevity.months[i]) out.push('정근수당')
  if (r.pay.holidayBonus.months[i]) out.push('명절휴가비')
  if (r.pay.performanceBonus.months[i]) out.push('성과상여금')
  return out
}
