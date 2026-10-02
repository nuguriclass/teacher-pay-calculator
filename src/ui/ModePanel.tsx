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
          <strong className="text-ink">엑셀과 같게</strong>는 교사들이 써 온 「2026년 교원봉급표 급여명세서프로그램 ver19」와 같은 결과를 냅니다. 엑셀 파일에 30가지 조건을 넣어 계산한 값과 1원까지 같은지 자동으로 검사합니다.
        </p>
        <p>
          <strong className="text-ink">월별 실제 방식</strong>은 엑셀의 근사식과 오류를 고친 참고값입니다. 소득세는 그 달 정기 급여에 간이세액표를 쓰고, 정근수당·명절휴가비·성과상여금은 지급대상기간으로 나눠 계산합니다(소득세법 시행령 제194조). 건강보험은 보수월액 × 3.595%, 기간제 국민연금은 4.75%(2026년), 정근수당 가산금은 현행 규정(5~6년 4만 원)을 씁니다.
        </p>
        <p>학교마다 원천징수 방식이 조금씩 달라 실제 명세서와 차이가 날 수 있습니다. '내 명세서와 맞춰보기'로 확인해 보세요.</p>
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
