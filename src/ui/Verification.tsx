import { Notice } from './layout'
import { ds } from './ds'
import { useMemo } from 'react'
import { num, won } from '../calc'
import { runVerification } from '../verify/run'
import { SITE } from './site'

/** 엑셀 정답지를 이 브라우저에서 다시 계산해 보여주는 화면 (지연 로딩) */
export default function Verification() {
  const cases = useMemo(() => runVerification(), [])
  const checked = cases.reduce((a, c) => a + c.checked, 0)
  const matched = cases.reduce((a, c) => a + c.matched, 0)
  const allOk = checked === matched
  const items = cases.length ? Math.round(cases[0].checked / 12) : 0

  return (
    <div className="space-y-4">
      <Notice tone={allOk ? 'good' : 'bad'} className="p-4">
        <p className="text-body font-semibold text-ink">
          {allOk ? '✓ ' : '✕ '}엑셀로 계산한 값 {num(checked)}개 중 {num(matched)}개가 1원까지 같습니다
        </p>
        <p className="mt-1 text-body-sm text-ink-soft">신규 1년차부터 40호봉 근속가봉, 교감·교장·기간제, 성과급, 중도 발령·퇴직까지 {SITE.fixtureCount}가지 조건으로 확인했습니다.</p>
      </Notice>
      <details className={`${ds.panel} px-3`}>
        <summary className="flex min-h-11 cursor-pointer items-center text-body-sm font-medium text-ink">자세한 검증 내역</summary>
        <p className="pb-3 text-caption leading-relaxed text-ink-soft">
          엑셀 「{SITE.sourceWorkbook}」 파일에 아래 {SITE.fixtureCount}가지 조건을 넣고 LibreOffice로 재계산한 12개월 × {items}개 항목 값을, 지금 이 브라우저에서 다시 계산해 비교했습니다. 재계산 결과는 엑셀에 저장된 기본 설정 값 497개와 모두 같습니다.
        </p>
      <ul className="mb-3 divide-y divide-line rounded-panel border border-line">
        {cases.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-body-sm">
            <span className="min-w-0 text-ink">
              <span className="mr-2 text-ink-soft">{c.id}</span>
              {c.name}
            </span>
            <span className="shrink-0 text-right">
              <span className="tabular block text-ink">{won(c.appNetTotal)}</span>
              <span className={`block text-caption font-medium ${c.mismatches.length ? 'text-bad' : 'text-good'}`}>
                {c.mismatches.length ? `엑셀 ${won(c.excelNetTotal)} · ${c.mismatches.length}개 다름` : `엑셀과 일치 ${c.matched}/${c.checked}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
      </details>
    </div>
  )
}
