import { useMemo } from 'react'
import { runScenarios, won, type CalcMode, type SalaryInput } from '../calc'

export function Scenarios({ input, mode }: { input: SalaryInput; mode: CalcMode }) {
  const rows = useMemo(() => runScenarios(input, mode), [input, mode])
  if (!rows.length) return null
  return (
    <ul className="divide-y divide-line">
      {rows.map((s) => {
        const up = s.annualNetDiff >= 0
        return (
          <li key={s.id} className="flex items-center justify-between gap-3 py-3">
            <span className="text-ink">{s.label}</span>
            <span className="text-right">
              <span className={`tabular block font-semibold ${up ? 'text-good' : 'text-bad'}`}>
                연 {up ? '+' : '−'}
                {won(Math.abs(s.annualNetDiff))}
              </span>
              <span className="tabular block text-caption text-ink-soft">
                월평균 {s.monthlyAvgDiff >= 0 ? '+' : '−'}
                {won(Math.abs(s.monthlyAvgDiff))}
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
