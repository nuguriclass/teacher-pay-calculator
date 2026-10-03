import { useMemo } from 'react'
import { calculateCompat, calculateStandard, deductionLabel, diffResults, getYearData, payLabel, rate, won, type CalcMode, type DeductionItem, type PayItem, type SalaryInput } from '../calc'
import { Segmented } from './fields'
import { SITE } from './site'

export function ModePanel({ input, mode, onMode }: { input: SalaryInput; mode: CalcMode; onMode: (m: CalcMode) => void }) {
  const { diffs, netDiff, compat } = useMemo(() => {
    const a = calculateCompat(input)
    const b = calculateStandard(input)
    return { diffs: diffResults(a, b), netDiff: b.netPay.total - a.netPay.total, compat: a }
  }, [input])
  const d = getYearData(input.year)

  return (
    <div className="space-y-4">
      <Segmented<CalcMode>
        label="계산 방식"
        value={mode}
        onChange={onMode}
        options={[
          { value: 'compat', label: '엑셀과 같게' },
          { value: 'standard', label: '실제 방식(참고)' },
        ]}
      />
      <div className="space-y-2 text-body-sm leading-relaxed text-ink-soft">
        <p>
          <strong className="text-ink">엑셀과 같게</strong>는 교사들이 써 온 「{SITE.sourceWorkbook}」와 같은 결과를 냅니다. 엑셀 파일에 {SITE.fixtureCount}가지 조건을 넣어 계산한 값과 1원까지 같은지 자동으로 검사합니다.
        </p>
        <p>
          <strong className="text-ink">실제 방식</strong>은 엑셀의 근사식과 오류를 고친 참고값입니다. 소득세는 그 달 정기 급여에 간이세액표를 쓰고, 정근수당·명절휴가비·성과상여금을 받는 달은 직전 상여 다음 달부터 그달까지의 급여를 평균 내어 세액을 정합니다(소득세법 제136조, 시행령 제195조). 건강보험은 보수월액 × {rate(d.insurance.health_employee_rate)}, 기간제 국민연금은 {rate(d.official.national_pension.employee_rate)}({d.year}년), 정근수당 가산금은 현행 규정(5~6년 4만 원)을 씁니다.
        </p>
        <p>학교마다 원천징수 방식이 조금씩 달라 실제 명세서와 차이가 날 수 있습니다. '내 명세서와 맞춰보기'로 확인해 보세요.</p>
      </div>
      <div className="rounded-panel bg-sunken p-4">
        <p className="text-body-sm text-ink">
          지금 입력으로는 실제 방식의 1년 실수령액이 엑셀보다{' '}
          <strong className={netDiff >= 0 ? 'text-good' : 'text-bad'}>
            {won(Math.abs(netDiff))} {netDiff >= 0 ? '많습니다' : '적습니다'}
          </strong>
          .
        </p>
        {diffs.length ? (
          <ul className="tabular mt-2 space-y-1 text-body-sm text-ink-soft">
            {diffs.map((d) => (
              <li key={d.kind + d.item} className="flex justify-between gap-3">
                <span>
                  {d.kind === 'pay' ? payLabel(d.item as PayItem, compat) : deductionLabel(d.item as DeductionItem, compat)} {d.kind === 'pay' ? '(지급)' : '(공제)'}
                </span>
                <span>
                  실제 방식이 {won(Math.abs(d.diff))} {d.diff > 0 ? '많음' : '적음'}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
