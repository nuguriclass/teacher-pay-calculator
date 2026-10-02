import { man, monthHighlights, won, type SalaryResult } from '../calc'
import { Stat } from './layout'

/** 보통 달(상여가 붙지 않는 달)의 실수령액: 그런 달들의 중앙값 */
export function typicalNet(r: SalaryResult): number {
  const regular = r.netPay.months.filter((_, i) => r.pay.base.months[i] > 0 && monthHighlights(r, i).length === 0 && r.workDays[i] >= r.fullDays[i])
  if (!regular.length) return r.averageNetPay
  const sorted = [...regular].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

export function Summary({ r }: { r: SalaryResult }) {
  const worked = r.netPay.months.map((v, i) => ({ v, i })).filter((x) => r.pay.base.months[x.i] > 0)
  const special = worked.filter((x) => monthHighlights(r, x.i).length > 0)
  const typical = typicalNet(r)
  const bonusMonths = special.map((x) => `${x.i + 1}월`).join('·')

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 lg:col-span-1">
          <Stat emphasis label="보통 달 받는 돈 (실수령)" value={won(typical)} sub="정근수당·명절휴가비·성과급이 없는 달" />
        </div>
        <Stat label="1년 평균 (월)" value={won(r.averageNetPay)} sub={`목돈 포함, ${worked.length}개월 평균`} />
        <Stat label="1년 실수령 합계" value={won(r.netPay.total)} sub="세금·보험료를 뺀 금액" />
        <div className="col-span-2 lg:col-span-1">
          <Stat label="1년 세전 합계" value={won(r.grossPay.total)} sub={`세금·보험료 등 ${won(r.totalDeductions.total)}`} />
        </div>
      </div>
      {bonusMonths ? (
        <p className="text-sm leading-relaxed text-ink-soft">
          보통 달에는 약 <strong className="font-semibold text-ink">{man(typical)} 원</strong>이 들어오고,{' '}
          <strong className="font-semibold text-ink">{bonusMonths}</strong>에는 정근수당·명절휴가비·성과상여금이 더해져 더 들어옵니다.
        </p>
      ) : null}
    </div>
  )
}
