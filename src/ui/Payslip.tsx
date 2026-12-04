import type { SalaryResult } from '../calc'

export function MonthPicker({ selected, onSelect, r }: { selected: number; onSelect: (i: number) => void; r: SalaryResult }) {
  return (
    <div className="no-print grid grid-cols-6 gap-1 sm:grid-cols-12" role="group" aria-label="월 선택">
      {r.netPay.months.map((_, i) => {
        const active = i === selected
        const off = r.grossPay.months[i] === 0 && r.totalDeductions.months[i] === 0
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
