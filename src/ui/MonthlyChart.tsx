import { useEffect, useRef, useState } from 'react'
import { man, monthHighlights, won, type SalaryResult } from '../calc'

/**
 * 월별 실수령액 막대그래프 (외부 차트 라이브러리 없이 SVG).
 * 파란 막대 = 정근수당·명절휴가비·성과상여금이 붙은 달, 회색 = 평달, 점선 = 월평균.
 */
export function MonthlyChart({ r, selected, onSelect, onOpenSlip }: { r: SalaryResult; selected: number; onSelect: (i: number) => void; onOpenSlip?: () => void }) {
  // 올해를 보고 있으면 지난 달은 흐리게 (앞으로 받을 달과 구분)
  const [thisMonth] = useState(() => {
    const now = new Date()
    return now.getFullYear() === r.input.year ? now.getMonth() : now.getFullYear() > r.input.year ? 12 : 0
  })
  const [hover, setHover] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(720)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const update = () => setW(Math.max(280, Math.round(el.clientWidth)))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // 화살표로 달을 옮기면 초점도 그 막대로 (막대 안에 초점이 있을 때만)
  const arrowMoved = useRef(false)
  useEffect(() => {
    if (!arrowMoved.current) return
    arrowMoved.current = false
    ;(box.current?.querySelector(`[data-bar="${selected}"]`) as SVGElement | null)?.focus()
  }, [selected])
  const narrow = W < 520
  const H = narrow ? 210 : 260
  const fs = narrow ? 10.5 : 13
  const top = 28
  const bottom = 28
  const left = 4
  const right = 4
  const n = 12
  const band = (W - left - right) / n
  const bw = Math.min(44, band * (narrow ? 0.72 : 0.6))
  const net = r.netPay.months
  const max = Math.max(...net, 1) * 1.08
  const y = (v: number) => top + (H - top - bottom) * (1 - Math.max(0, v) / max)
  const x = (i: number) => left + band * i + (band - bw) / 2
  const base = H - bottom
  const avgY = y(r.averageNetPay)
  const show = hover ?? selected

  return (
    <figure>
      <div className="relative" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" role="group" aria-label={`월별 실수령액 막대그래프. 월평균 ${won(r.averageNetPay)}`}>
          <line x1={left} x2={W - right} y1={base} y2={base} stroke="var(--c-line)" />
          {net.map((v, i) => {
            const why = monthHighlights(r, i)
            const special = why.length > 0
            const active = i === selected
            const h = Math.max(0, base - y(v))
            return (
              <g key={i}>
                <rect x={left + band * i} y={top - 20} width={band} height={H - top + 20} fill={hover === i ? 'var(--c-sunken)' : 'transparent'} rx={6} pointerEvents="none" />
                <rect
                  className="bar-grow"
                  style={{ ['--i' as string]: i }}
                  x={x(i)}
                  y={base - h}
                  width={bw}
                  height={h}
                  rx={5}
                  fill={special ? 'var(--c-accent)' : 'var(--chart-muted)'}
                  fillOpacity={i < thisMonth ? 0.45 : 1}
                  stroke={active ? 'var(--c-ink)' : 'none'}
                  strokeWidth={active ? 2 : 0}
                />
                {(narrow ? active || v === Math.max(...net) : special || active) ? (
                  <text x={x(i) + bw / 2} y={base - h - 6} textAnchor="middle" fontSize={fs} fontWeight={600} fill="var(--c-ink)" letterSpacing={narrow ? -0.4 : 0}>
                    {man(v)}
                  </text>
                ) : null}
                <text x={x(i) + bw / 2} y={H - 8} textAnchor="middle" fontSize={narrow ? 12 : 13} fill={active ? 'var(--c-ink)' : 'var(--c-ink-soft)'} fontWeight={active ? 600 : 400}>
                  {narrow ? i + 1 : `${i + 1}월`}
                </text>
                {/* 누름 영역: 글자가 없는 투명 사각형이 버튼 역할 (화면낭독 이름이 보이는 글자와 어긋나지 않게) */}
                <rect
                  x={left + band * i}
                  y={top - 20}
                  width={band}
                  height={H - top + 20}
                  fill="transparent"
                  role="button"
                  tabIndex={active ? 0 : -1}
                  data-bar={i}
                  aria-label={`${i + 1}월 실수령 ${man(v)}(${won(v)})${special ? `, ${why.join('·')} 포함` : ''}. 눌러서 이 달 선택`}
                  aria-pressed={active}
                  className="cursor-pointer outline-none"
                  onClick={() => onSelect(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelect(i)
                      return
                    }
                    const to = e.key === 'ArrowRight' ? Math.min(11, i + 1) : e.key === 'ArrowLeft' ? Math.max(0, i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? 11 : -1
                    if (to < 0) return
                    e.preventDefault()
                    // 한 번의 Tab으로 들어와 화살표로 달을 옮긴다 (막대 12개를 Tab으로 지나가지 않게)
                    if (to === i) return
                    if (to === selected) {
                      ;(box.current?.querySelector(`[data-bar="${to}"]`) as SVGElement | null)?.focus()
                      return
                    }
                    arrowMoved.current = true
                    onSelect(to)
                  }}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => {
                    setHover(null)
                    // 화살표가 아닌 다른 경로로 달이 바뀔 때 초점을 끌어오지 않도록
                    if (!arrowMoved.current) return
                    window.setTimeout(() => (arrowMoved.current = false), 0)
                  }}
                />
              </g>
            )
          })}
          <line x1={left} x2={W - right} y1={avgY} y2={avgY} stroke="var(--c-ink-soft)" strokeDasharray="4 4" strokeOpacity={0.7} pointerEvents="none" />
        </svg>
      </div>
      <div className="mt-2 min-h-10 rounded-control bg-sunken px-3 py-2 text-body-sm" aria-live="polite">
        <span className="font-semibold text-ink">{show + 1}월</span>{' '}
        <span className="tabular text-ink">실수령 {won(net[show])}</span>
        <span className="tabular text-ink-soft"> · 세전 {won(r.grossPay.months[show])}</span>
        {monthHighlights(r, show).length ? <span className="text-accent"> · {monthHighlights(r, show).join('·')} 포함</span> : null}{' '}
        <a
          href="#payslip-anchor"
          onClick={(e) => {
            e.preventDefault()
            if (onOpenSlip) {
              onOpenSlip()
              // 키보드 사용자: 명세서 탭으로 넘어간 뒤 제목에 초점
              window.setTimeout(() => document.getElementById('payslip-title')?.focus({ preventScroll: true }), 0)
              return
            }
            document.getElementById('payslip-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            document.getElementById('payslip-title')?.focus({ preventScroll: true })
          }}
          className="no-print whitespace-nowrap font-medium text-accent underline underline-offset-4"
        >
          명세서 보기 →
        </a>
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-control bg-accent" /> 정근수당·명절휴가비·성과상여금이 붙은 달
        </span>
        {thisMonth > 0 && thisMonth < 12 ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-control bg-accent opacity-45" /> 흐린 막대는 이미 지난 달 (내년 1월분은 내년 봉급표가 나오면 계산)
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-4 border-t border-dashed border-ink-soft" /> 월평균 {man(r.averageNetPay)}
        </span>
        <span className="no-print">막대를 누르면(또는 ← → 키) 그 달을 고릅니다</span>
      </figcaption>
    </figure>
  )
}
