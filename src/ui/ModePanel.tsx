import { useMemo } from 'react'
import { calculateCompat, calculateStandard, deductionLabel, diffResults, payLabel, won, type CalcMode, type DeductionItem, type PayItem, type SalaryInput } from '../calc'
import { Segmented } from './fields'

export function ModePanel({ input, mode, onMode }: { input: SalaryInput; mode: CalcMode; onMode: (m: CalcMode) => void }) {
  const { diffs, netDiff, compat } = useMemo(() => {
    const a = calculateCompat(input)
    const b = calculateStandard(input)
    return { diffs: diffResults(a, b), netDiff: b.netPay.total - a.netPay.total, compat: a }
  }, [input])

  return (
    <div className="space-y-4">
      <Segmented<CalcMode>
        label="계산 방식"
        value={mode}
        onChange={onMode}
        options={[
          { value: 'compat', label: '엑셀과 같게 (기본)' },
          { value: 'standard', label: '월별 실제 방식 (참고)' },
        ]}
      />
      <div className="space-y-2 text-sm leading-relaxed text-ink-soft">
        <p>
          <strong className="text-ink">엑셀과 같게</strong>는 교사들이 써 온 「2026년 교원봉급표 급여명세서프로그램 ver19」와 1원까지 같은 결과를 냅니다. 엑셀 파일에 30가지 경우를 넣어 비교 검증했습니다.
        </p>
        <p>
          <strong className="text-ink">월별 실제 방식</strong>은 엑셀의 근사식 대신 그 달 과세급여로 소득세를 구하고, 건강보험은 보수월액 × 3.595%로 계산합니다. 학교 행정실 계산(나이스)과 더 가까울 수 있지만 아직 실제 명세서로 검증하지 않은 참고값입니다.
        </p>
      </div>
      <div className="rounded-xl bg-sunken p-4">
        <p className="text-sm text-ink">
          지금 입력으로는 월별 실제 방식의 연간 실수령액이 엑셀보다{' '}
          <strong className={netDiff >= 0 ? 'text-good' : 'text-bad'}>
            {won(Math.abs(netDiff))} {netDiff >= 0 ? '많습니다' : '적습니다'}
          </strong>
          .
        </p>
        {diffs.length ? (
          <ul className="tabular mt-2 space-y-1 text-sm text-ink-soft">
            {diffs.map((d) => (
              <li key={d.kind + d.item} className="flex justify-between gap-3">
                <span>
                  {d.kind === 'pay' ? payLabel(d.item as PayItem, compat) : deductionLabel(d.item as DeductionItem, compat)} {d.kind === 'pay' ? '(지급)' : '(공제)'}
                </span>
                <span>
                  {d.diff > 0 ? '+' : '−'}
                  {won(Math.abs(d.diff))}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
