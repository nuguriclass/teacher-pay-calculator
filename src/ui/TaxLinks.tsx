import { Card } from './layout'

const LINKS: [string, string, string][] = [
  ['홈택스 연말정산 항목별 규정', 'https://teys.hometax.go.kr/websquare/popup.html?w2xPath=/ui/ys/e/z/UTEYSEZD01.xml&popupID=itemDescPopup&w2xHome=/ui/ys/e/a/&w2xDocumentRoot=', '국세청'],
  ['홈택스 (연말정산 미리보기·예상세액 계산)', 'https://www.hometax.go.kr', '국세청'],
  ['한국납세자연맹 연말정산 계산기', 'http://www.koreatax.org', '한국납세자연맹'],
  ['연말정산 소득공제 요건표', 'https://cafe.daum.net/teachers119/f204/9', '다음카페'],
  ['의료비 공제 모음', 'https://cafe.daum.net/teachers119/f204/10', '다음카페'],
  ['국세청 연말정산 Q&A (PDF)', 'https://cafe.daum.net/teachers119/f204/11', '다음카페'],
  ['편리한 연말정산 매뉴얼', 'https://cafe.daum.net/teachers119/f204/12', '다음카페'],
]

/** 원본 엑셀 「연말정산 참고자료」 시트의 링크 모음 */
export function TaxLinks() {
  return (
    <Card id="tax-links" title="연말정산 참고 링크" subtitle="원본 엑셀의 '연말정산 참고자료'에 있던 링크입니다" className="no-print">
      <ul className="divide-y divide-line text-body-sm">
        {LINKS.map(([label, href, who]) => (
          <li key={href}>
            <a href={href} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-between gap-3 py-2 text-ink hover:text-accent">
              <span>{label}</span>
              <span className="shrink-0 text-caption text-ink-soft">{who} ↗</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-body-sm leading-relaxed text-ink-soft">
        더 걷힌 세금 돌려받기(경정청구): 홈택스 → 신고/납부 → 종합소득세 → 근로자 신고서 → 경정청구
      </p>
    </Card>
  )
}
