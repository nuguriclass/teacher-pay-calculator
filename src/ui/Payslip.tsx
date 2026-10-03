import { DEDUCTION_ITEMS, PAY_ITEMS, deductionLabel, explainDeduction, explainPay, gradeLabel, payLabel, won, type SalaryResult } from '../calc'

export function MonthPicker({ selected, onSelect, r }: { selected: number; onSelect: (i: number) => void; r: SalaryResult }) {
  return (
    <div className="no-print grid grid-cols-6 gap-1 sm:grid-cols-12" role="group" aria-label="월 선택">
      {r.netPay.months.map((_, i) => {
        const active = i === selected
        const off = r.pay.base.months[i] === 0
        return (
          <button
            key={i}
            type="button"
            aria-pressed={active}
            disabled={off && !active}
            title={off ? '근무하지 않은 달' : undefined}
            onClick={() => onSelect(i)}
            className={`min-h-10 rounded-control px-1 text-body-sm font-medium transition ${
              active ? 'bg-ink text-surface' : off ? 'cursor-not-allowed text-ink-soft/50 line-through' : 'text-ink-soft hover:bg-sunken hover:text-ink'
            }`}
          >
            {i + 1}월
          </button>
        )
      })}
    </div>
  )
}

function Line({ label, value, why, strong = false }: { label: string; value: number; why?: string; strong?: boolean }) {
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className={strong ? 'font-semibold text-ink' : 'text-ink'}>{label}</span>
        <span className={`tabular whitespace-nowrap ${strong ? 'font-semibold text-ink' : 'text-ink'}`}>{won(value)}</span>
      </div>
      {why ? <p className="mt-0.5 text-caption leading-relaxed text-ink-soft">{why}</p> : null}
    </li>
  )
}

export function Payslip({ r, month }: { r: SalaryResult; month: number }) {
  const i = month
  if (r.pay.base.months[i] === 0) {
    return <p className="rounded-panel bg-sunken p-4 text-body-sm text-ink-soft">{i + 1}월은 근무 기간이 아니어서 받는 급여가 없습니다.</p>
  }
  // 엑셀 합산 차이(초과근무 시간 수)는 명세서에 없는 항목이라 숨긴다 (지급 합계에는 포함)
  const pays = PAY_ITEMS.filter((k) => k !== 'overtimeHoursRaw' && r.pay[k].months[i] !== 0)
  const deds = DEDUCTION_ITEMS.filter((k) => r.deductions[k].months[i] !== 0)
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-panel border border-line p-4">
        <h3 className="mb-1 text-body-sm font-semibold text-ink-soft">
          지급 · {gradeLabel(r.grades[i])} · 재직 {r.years[i]}년
        </h3>
        <ul className="divide-y divide-line">
          {pays.map((k) => (
            <Line key={k} label={payLabel(k, r)} value={r.pay[k].months[i]} why={explainPay(k, r, i)} />
          ))}
          <Line label="지급 합계" value={r.grossPay.months[i]} strong />
        </ul>
      </div>
      <div className="flex flex-col gap-4">
        <div className="rounded-panel border border-line p-4">
          <h3 className="mb-1 text-body-sm font-semibold text-ink-soft">공제</h3>
          <ul className="divide-y divide-line">
            {deds.map((k) => (
              <Line key={k} label={deductionLabel(k, r)} value={r.deductions[k].months[i]} why={explainDeduction(k, r, i)} />
            ))}
            <Line label="공제 합계" value={r.totalDeductions.months[i]} strong />
          </ul>
        </div>
        <div className="rounded-panel bg-accent-soft p-4">
          <div className="text-body-sm font-medium text-ink-soft">{i + 1}월 실수령액</div>
          <div className="tabular mt-1 text-display font-semibold tracking-tight text-ink">{won(r.netPay.months[i])}</div>
        </div>
      </div>
    </div>
  )
}
