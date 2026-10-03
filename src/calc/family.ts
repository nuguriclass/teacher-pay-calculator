/**
 * 가족수당 계산 (공무원수당 등에 관한 규정, 인사혁신처 보수체계 안내 기준).
 * 금액은 data/{연도}.json의 official.family_allowance (2026: 배우자 4만, 첫째 5만, 둘째 8만, 셋째 이후 1인당 12만,
 * 그 밖의 부양가족 1인당 2만). 배우자 포함 자녀 외 부양가족은 4명까지.
 * 출처: https://www.mpm.go.kr/mpm/info/resultPay/bizPay01/
 * (엑셀 ver19 셀 메모의 첫째 3만·둘째 7만·셋째 11만은 개정 전 금액)
 */
import { CURRENT_YEAR, getYearData, type YearData } from './data'
import { man } from './format'

export interface FamilyComposition {
  spouse: boolean
  children: number
  /** 배우자·자녀를 뺀 부양가족 수 (부모 등) */
  others: number
}

export type FamilyRates = YearData['official']['family_allowance']

/** 금액은 data/{연도}.json의 official.family_allowance */
export const FAMILY_RATES: FamilyRates = getYearData(CURRENT_YEAR).official.family_allowance

/** 화면 안내용: "배우자 4만·첫째 5만·둘째 8만·셋째부터 12만·그 밖의 가족 2만" */
export function familyRuleText(r: FamilyRates = FAMILY_RATES): string {
  return `배우자 ${man(r.spouse)}·첫째 ${man(r.child1)}·둘째 ${man(r.child2)}·셋째부터 ${man(r.child3plus)}·그 밖의 가족 ${man(r.other)}`
}

export function familyAllowance(f: FamilyComposition, r: FamilyRates = FAMILY_RATES): number {
  const spouse = f.spouse ? 1 : 0
  const others = Math.max(0, Math.min(f.others, r.non_child_limit - spouse))
  const c = Math.max(0, Math.floor(f.children))
  let kids = 0
  if (c >= 1) kids += r.child1
  if (c >= 2) kids += r.child2
  if (c >= 3) kids += (c - 2) * r.child3plus
  return spouse * r.spouse + others * r.other + kids
}
