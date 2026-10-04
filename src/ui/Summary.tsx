import { man, monthHighlights, won, type SalaryResult } from '../calc'
import { Stat } from './layout'
import { typicalNet } from './util'

/** 받침 있으면 '이', 없으면 '가' */
function subjectParticle(word: string): string {
  const c = word.charCodeAt(word.length - 1)
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? '이' : '가'
}


export function Summary({ r }: { r: SalaryResult }) {
  const worked = r.netPay.months.map((v, i) => ({ v, i })).filter((x) => r.pay.base.months[x.i] > 0)
  const special = worked.filter((x) => monthHighlights(r, x.i).length > 0)
  const typical = typicalNet(r)
  const hasFullMonth = worked.some((x) => r.workDays[x.i] >= r.fullDays[x.i] && monthHighlights(r, x.i).length === 0)
  const bonusMonths = special.map((x) => `${x.i + 1}월`).join('·')
  // 그 달들에 실제로 붙은 목돈만 나열
  const names = [...new Set(special.flatMap((x) => monthHighlights(r, x.i)))]
  const bonusNames = names.join('·')
  const fullYear = worked.length === 12

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 lg:col-span-1">
          <Stat
            label="보통 달 받는 돈 (실수령)"
            value={won(typical)}
            sub={
              hasFullMonth ? '정근수당·명절휴가비·성과급이 없는 달' : '한 달을 꽉 채워 근무한 달이 없어 근무한 달 평균'
            }
          />
        </div>
        <Stat
          label={fullYear ? '1년 평균 (월)' : `근무 ${worked.length}개월 평균 (월)`}
          value={won(r.averageNetPay)}
          sub={fullYear ? '목돈 포함, 12개월 평균' : '목돈 포함, 근무한 달만'}
        />
        <Stat label={fullYear ? '1년 실수령 합계' : '올해 실수령 합계'} value={won(r.netPay.total)} sub="세금·보험료를 뺀 금액" />
        <div className="col-span-2 lg:col-span-1">
          <Stat label={fullYear ? '1년 세전 합계' : '올해 세전 합계'} value={won(r.grossPay.total)} sub={`세금·보험료 등 ${won(r.totalDeductions.total)}`} />
        </div>
      </div>
      {bonusMonths ? (
        <p className="text-body-sm leading-relaxed text-ink-soft">
          보통 달에는 약 <strong className="font-semibold text-ink">{man(typical)} 원</strong>이 들어오고,{' '}
          <strong className="font-semibold text-ink">{bonusMonths}</strong>에는 {bonusNames}
          {subjectParticle(names[names.length - 1] ?? '')} 더해져 더 들어옵니다.
        </p>
      ) : null}
    </div>
  )
}
