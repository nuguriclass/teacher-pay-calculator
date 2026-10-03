import type { ReactNode } from 'react'
import { DEDUCTION_ITEMS, PAY_ITEMS, deductionLabel, gradeLabel, num, payLabel, type SalaryResult } from '../calc'

/** inputRows: 엑셀처럼 화면에서 표 안에 넣는 입력 줄(출근일수·초과근무·기타) */
export function MonthTable({ r, selected, onSelect, inputRows }: { r: SalaryResult; selected: number; onSelect: (i: number) => void; inputRows?: ReactNode }) {
  const payRows = PAY_ITEMS.filter((k) => r.pay[k].months.some((v) => v !== 0))
  const dedRows = DEDUCTION_ITEMS.filter((k) => r.deductions[k].months.some((v) => v !== 0))
  const cell = (v: number) => (v ? num(v) : '')
  const colCls = (i: number) => `px-2 py-1.5 text-right ${i === selected ? 'bg-accent-soft' : ''}`

  return (
    <div className="overflow-x-auto rounded-panel border border-line print:overflow-visible">
      <table className="tabular w-full min-w-[980px] text-body-sm print:min-w-0 print:text-print">
        <caption className="sr-only">월별 지급·공제·실수령 표 (단위: 원)</caption>
        <thead className="bg-sunken text-ink-soft">
          <tr>
            <th scope="col" className="sticky-col bg-sunken px-3 py-2 text-left font-medium">
              항목 (원)
            </th>
            {r.netPay.months.map((_, i) => (
              <th key={i} scope="col" className={`px-2 py-2 text-right font-medium ${i === selected ? 'bg-accent-soft text-ink' : ''}`}>
                <button type="button" className="-mx-2 -my-2 inline-flex min-h-10 min-w-10 items-center justify-end px-2 hover:text-accent" onClick={() => onSelect(i)} aria-label={`${i + 1}월 명세서 보기`}>
                  {i + 1}월
                </button>
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-right font-medium">
              연간
            </th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-line text-ink-soft">
            <th scope="row" className="sticky-col px-3 py-1.5 text-left font-normal">
              호봉 · 재직년수
            </th>
            {r.grades.map((g, i) => (
              <td key={i} className={colCls(i)}>
                {r.pay.base.months[i] ? `${gradeLabel(g).replace('호봉', '')} · ${r.years[i]}` : ''}
              </td>
            ))}
            <td />
          </tr>
          {inputRows}
          {payRows.map((k) => (
            <tr key={k} className="border-t border-line">
              <th scope="row" className="sticky-col whitespace-nowrap px-3 py-1.5 text-left font-normal text-ink">
                {payLabel(k, r)}
              </th>
              {r.pay[k].months.map((v, i) => (
                <td key={i} className={colCls(i)}>
                  {cell(v)}
                </td>
              ))}
              <td className="px-3 py-1.5 text-right font-medium">{num(r.pay[k].total)}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-line bg-sunken/60 font-semibold">
            <th scope="row" className="sticky-col bg-sunken px-3 py-2 text-left">
              지급 합계
            </th>
            {r.grossPay.months.map((v, i) => (
              <td key={i} className={colCls(i)}>
                {cell(v)}
              </td>
            ))}
            <td className="px-3 py-2 text-right">{num(r.grossPay.total)}</td>
          </tr>
          {dedRows.map((k) => (
            <tr key={k} className="border-t border-line text-ink-soft">
              <th scope="row" className="sticky-col whitespace-nowrap px-3 py-1.5 text-left font-normal">
                {deductionLabel(k, r)}
              </th>
              {r.deductions[k].months.map((v, i) => (
                <td key={i} className={colCls(i)}>
                  {cell(v)}
                </td>
              ))}
              <td className="px-3 py-1.5 text-right">{num(r.deductions[k].total)}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-line bg-sunken/60 font-semibold">
            <th scope="row" className="sticky-col bg-sunken px-3 py-2 text-left">
              공제 합계
            </th>
            {r.totalDeductions.months.map((v, i) => (
              <td key={i} className={colCls(i)}>
                {cell(v)}
              </td>
            ))}
            <td className="px-3 py-2 text-right">{num(r.totalDeductions.total)}</td>
          </tr>
          <tr className="border-t-2 border-accent/40 bg-accent-soft font-semibold text-ink">
            <th scope="row" className="sticky-col bg-accent-soft px-3 py-2.5 text-left">
              실수령액
            </th>
            {r.netPay.months.map((v, i) => (
              <td key={i} className="px-2 py-2.5 text-right">
                {cell(v)}
              </td>
            ))}
            <td className="px-3 py-2.5 text-right">{num(r.netPay.total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
