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

  return (
    <div className="space-y-4">
      <div className={`rounded-xl p-4 ${allOk ? 'bg-good/10' : 'bg-bad/10'}`}>
        <p className="text-base font-semibold text-ink">
          {allOk ? '✓ ' : '✕ '}엑셀 값 {num(checked)}개 중 {num(matched)}개가 1원까지 같습니다
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          엑셀 「2026년 교원봉급표 급여명세서프로그램 ver19」에 아래 30가지 조건을 넣고 계산한 12개월 × 35개 항목 값을, 지금 이 브라우저에서 다시 계산해 비교했습니다 ({ms}ms).
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="tabular w-full min-w-[560px] text-sm">
          <thead className="bg-sunken text-ink-soft">
            <tr>
              <th className="px-3 py-2 text-left font-medium">조건</th>
              <th className="px-3 py-2 text-right font-medium">엑셀 연 실수령</th>
              <th className="px-3 py-2 text-right font-medium">이 사이트</th>
              <th className="px-3 py-2 text-center font-medium">일치</th>
            </tr>
          </thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.id} className="border-t border-line">
                <td className="px-3 py-2 text-ink">
                  <span className="mr-2 text-ink-soft">{c.id}</span>
                  {c.name}
                </td>
                <td className="px-3 py-2 text-right">{won(c.excelNetTotal)}</td>
                <td className="px-3 py-2 text-right">{won(c.appNetTotal)}</td>
                <td className={`px-3 py-2 text-center font-medium ${c.mismatches.length ? 'text-bad' : 'text-good'}`}>
                  {c.mismatches.length ? `${c.mismatches.length}개 다름` : `${c.matched}/${c.checked}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
