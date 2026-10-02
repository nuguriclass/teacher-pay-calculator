import { useEffect, useState } from 'react'
import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { man, monthHighlights, won, type SalaryResult } from '../calc'

interface Datum {
  month: string
  net: number
  gross: number
  why: string
  idx: number
  special: boolean
}

function useNarrow(px = 640) {
  const get = () => typeof window !== 'undefined' && window.innerWidth < px
  const [narrow, setNarrow] = useState(get)
  useEffect(() => {
    const on = () => setNarrow(get())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  })
  return narrow
}

export function MonthlyChart({ r, selected, onSelect }: { r: SalaryResult; selected: number; onSelect: (i: number) => void }) {
  const data: Datum[] = r.netPay.months.map((net, i) => {
    const why = monthHighlights(r, i)
    return { month: `${i + 1}월`, net, gross: r.grossPay.months[i], why: why.join('·'), idx: i, special: why.length > 0 }
  })
  const max = Math.max(...data.map((d) => d.net), 1)
  const narrow = useNarrow()

  return (
    <figure>
      <div className="h-64 w-full sm:h-72" role="img" aria-label={`월별 실수령액 막대그래프. 월평균 ${won(r.averageNetPay)}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 24, right: 4, bottom: 0, left: 4 }}>
            <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: 'var(--c-line)' }} tick={{ fill: 'var(--c-ink-soft)', fontSize: narrow ? 11 : 12 }} tickFormatter={(v: string) => (narrow ? v.replace('월', '') : v)} interval={0} />
            <YAxis hide domain={[0, max * 1.12]} />
            <Tooltip
              cursor={{ fill: 'var(--c-sunken)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const d = payload[0].payload as Datum
                return (
                  <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg">
                    <div className="font-semibold text-ink">{d.month}</div>
                    <div className="tabular text-ink">실수령 {won(d.net)}</div>
                    <div className="tabular text-ink-soft">세전 {won(d.gross)}</div>
                    {d.why ? <div className="mt-1 text-accent">+ {d.why}</div> : null}
                  </div>
                )
              }}
            />
            <ReferenceLine y={r.averageNetPay} stroke="var(--c-ink-soft)" strokeDasharray="4 4" strokeOpacity={0.6} />
            <Bar dataKey="net" radius={[6, 6, 0, 0]} onClick={(_, i) => onSelect(i)} cursor="pointer" isAnimationActive={false}>
              {data.map((d) => (
                <Cell
                  key={d.idx}
                  fill={d.special ? 'var(--c-accent)' : 'var(--chart-muted)'}
                  fillOpacity={d.idx === selected ? 1 : d.special ? 0.85 : 0.9}
                  stroke={d.idx === selected ? 'var(--c-ink)' : 'none'}
                  strokeWidth={d.idx === selected ? 1.5 : 0}
                />
              ))}
              <LabelList
                dataKey="net"
                position="top"
                content={(props) => {
                  const { x, y, width, value, index } = props as { x: number; y: number; width: number; value: number; index: number }
                  if (!data[index]?.special) return null
                  return (
                    <text x={x + width / 2} y={y - 6} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--c-ink)">
                      {man(value)}
                    </text>
                  )
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm bg-accent" /> 정근수당·명절휴가비·성과상여금이 더해진 달
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0 w-4 border-t border-dashed border-ink-soft" /> 월평균 {man(r.averageNetPay)}
        </span>
        <span>막대를 누르면 그 달 명세서를 봅니다</span>
      </figcaption>
    </figure>
  )
}
