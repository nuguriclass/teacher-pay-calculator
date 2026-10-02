/**
 * 가족수당 계산 (공무원수당 등에 관한 규정, 인사혁신처 보수체계 안내 기준).
 * 배우자 4만원, 첫째 자녀 5만원, 둘째 8만원, 셋째 이후 1인당 12만원,
 * 그 밖의 부양가족 1인당 2만원. 배우자 포함 자녀 외 부양가족은 4명까지.
 * 출처: https://www.mpm.go.kr/mpm/info/resultPay/bizPay01/
 * (엑셀 ver19 셀 메모의 첫째 3만·둘째 7만·셋째 11만은 개정 전 금액)
 */
export interface FamilyComposition {
  spouse: boolean
  children: number
  /** 배우자·자녀를 뺀 부양가족 수 (부모 등) */
  others: number
}

export const FAMILY_RATES = { spouse: 40000, child1: 50000, child2: 80000, child3plus: 120000, other: 20000, nonChildLimit: 4 }

export function familyAllowance(f: FamilyComposition): number {
  const r = FAMILY_RATES
  const spouse = f.spouse ? 1 : 0
  const others = Math.max(0, Math.min(f.others, r.nonChildLimit - spouse))
  const c = Math.max(0, Math.floor(f.children))
  let kids = 0
  if (c >= 1) kids += r.child1
  if (c >= 2) kids += r.child2
  if (c >= 3) kids += (c - 2) * r.child3plus
  return spouse * r.spouse + others * r.other + kids
}
