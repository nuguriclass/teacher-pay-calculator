import { man, monthHighlights, won, type SalaryResult } from '../calc'
import { Stat } from './layout'

export function Summary({ r }: { r: SalaryResult }) {
  const net = r.netPay.months
  const worked = net.map((v, i) => ({ v, i })).filter((x) => r.pay.base.months[x.i] > 0)
  const special = worked.filter((x) => monthHighlights(r, x.i).length > 0)
  const regular = worked.filter((x) => monthHighlights(r, x.i).length === 0)
  const typical = regular.length ? [...regular].sort((a, b) => a.v - b.v)[Math.floor(regular.length / 2)].v : r.averageNetPay
  const bonusMonths = special.map((x) => `${x.i + 1}월`).join('·')

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 lg:col-span-1">
          <Stat emphasis label="월평균 실수령액" value={won(r.averageNetPay)} sub={`근무한 ${worked.length}개월 평균`} />
        </div>
        <Stat label="평달 실수령액" value={won(typical)} sub="수당이 따로 붙지 않는 달" />
        <Stat label="연간 실수령액" value={won(r.netPay.total)} sub="세금·보험료를 뺀 금액" />
        <div className="col-span-2 lg:col-span-1">
          <Stat label="연간 세전 지급액" value={won(r.grossPay.total)} sub={`공제 ${won(r.totalDeductions.total)}`} />
        </div>
      </div>
      {bonusMonths ? (
        <p className="text-sm leading-relaxed text-ink-soft">
          평달에는 약 <strong className="font-semibold text-ink">{man(typical)} 원</strong>을 받고,{' '}
          <strong className="font-semibold text-ink">{bonusMonths}</strong>에는 정근수당·명절휴가비·성과상여금이 더해져 더 많이 받습니다.
        </p>
      ) : null}
    </div>
  )
}
