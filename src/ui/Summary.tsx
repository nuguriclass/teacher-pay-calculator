import { useMemo } from 'react'
import { calculate, man, monthHighlights, won, type CalcMode, type SalaryResult } from '../calc'
import { Stat } from './layout'
import { typicalNet } from './util'

/** 받침 있으면 '이', 없으면 '가' */
function subjectParticle(word: string): string {
  const c = word.charCodeAt(word.length - 1)
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? '이' : '가'
}

const MODE_NAME: Record<CalcMode, string> = { compat: '엑셀 방식', standard: '실제 방식(참고)' }

export function Summary({ r, onMode }: { r: SalaryResult; onMode?: (m: CalcMode) => void }) {
  const worked = r.netPay.months.map((v, i) => ({ v, i })).filter((x) => r.pay.base.months[x.i] > 0)
  const special = worked.filter((x) => monthHighlights(r, x.i).length > 0)
  const typical = typicalNet(r)
  const hasFullMonth = worked.some((x) => r.workDays[x.i] >= r.fullDays[x.i] && monthHighlights(r, x.i).length === 0)
  const bonusMonths = special.map((x) => `${x.i + 1}월`).join('·')
  // 그 달들에 실제로 붙은 목돈만 나열
  const names = [...new Set(special.flatMap((x) => monthHighlights(r, x.i)))]
  const bonusNames = names.join('·')
  const fullYear = worked.length === 12
  // 다른 계산 방식의 같은 숫자 (기본 방식이 무엇이든 두 값을 나란히 보여 준다)
  const otherMode: CalcMode = r.mode === 'compat' ? 'standard' : 'compat'
  const otherTypical = useMemo(() => typicalNet(calculate(r.input, otherMode)), [r.input, otherMode])
  const gap = otherTypical - typical

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 lg:col-span-1">
          <Stat
            emphasis
            label="보통 달 받는 돈 (실수령)"
            value={won(typical)}
            sub={
              hasFullMonth
                ? r.mode === 'compat'
                  ? '목돈 없는 달 기준. 엑셀 방식은 소득세가 달마다 조금씩 달라 가운데 값'
                  : '정근수당·명절휴가비·성과급이 없는 달'
                : '한 달을 꽉 채워 근무한 달이 없어 근무한 달 평균'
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
      {
        <p className="rounded-control bg-sunken p-3 text-body-sm leading-relaxed text-ink-soft">
          지금은 <strong className="font-semibold text-ink">{MODE_NAME[r.mode]}</strong>으로 계산했습니다.{' '}
          {Math.abs(gap) < 1000 ? (
            <>{MODE_NAME[otherMode]}으로도 보통 달은 거의 같습니다. </>
          ) : (
            <>
              {MODE_NAME[otherMode]}으로는 보통 달 <strong className="font-semibold text-ink">{won(otherTypical)}</strong>({gap > 0 ? '+' : '−'}
              {won(Math.abs(gap))})입니다. 차이는 주로 매달 떼는 소득세와 연금·건강보험 계산법 때문입니다(소득세는 연말정산에서 다시 맞춰집니다).{' '}
            </>
          )}
          {onMode ? (
            <button type="button" className="no-print font-medium text-accent underline underline-offset-4" onClick={() => onMode(otherMode)}>
              {MODE_NAME[otherMode]}으로 보기
            </button>
          ) : null}
        </p>
      }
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
