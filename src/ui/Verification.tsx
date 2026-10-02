import { useMemo } from 'react'
import { num, won } from '../calc'
import { runVerification } from '../verify/run'

/** 엑셀 정답지 30세트를 이 브라우저에서 다시 계산해 보여주는 화면 (지연 로딩) */
export default function Verification() {
  const { cases, ms } = useMemo(() => {
    const t0 = performance.now()
    const cases = runVerification()
    return { cases, ms: Math.round(performance.now() - t0) }
  }, [])
  const checked = cases.reduce((a, c) => a + c.checked, 0)
  const matched = cases.reduce((a, c) => a + c.matched, 0)
  const allOk = checked === matched
  const items = cases.length ? Math.round(cases[0].checked / 12) : 0

  return (
    <div className="space-y-4">
      <div className={`rounded-xl p-4 ${allOk ? 'bg-good/10' : 'bg-bad/10'}`}>
        <p className="text-base font-semibold text-ink">
          {allOk ? '✓ ' : '✕ '}엑셀 값 {num(checked)}개 중 {num(matched)}개가 1원까지 같습니다
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          엑셀 「2026년 교원봉급표 급여명세서프로그램 ver19」 파일에 아래 30가지 조건을 넣고 LibreOffice로 재계산한 12개월 × {items}개 항목 값을, 지금 이 브라우저에서 다시 계산해 비교했습니다({ms}ms). 재계산 결과는 엑셀에 저장된 기본 설정 값 497개와 모두 같습니다.
        </p>
      </div>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {cases.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
            <span className="min-w-0 text-ink">
              <span className="mr-2 text-ink-soft">{c.id}</span>
              {c.name}
            </span>
            <span className="shrink-0 text-right">
              <span className="tabular block text-ink">{won(c.appNetTotal)}</span>
              <span className={`block text-xs font-medium ${c.mismatches.length ? 'text-bad' : 'text-good'}`}>
                {c.mismatches.length ? `엑셀 ${won(c.excelNetTotal)} · ${c.mismatches.length}개 다름` : `엑셀과 일치 ${c.matched}/${c.checked}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
