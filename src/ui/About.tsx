import { getYearData } from '../calc'
import { Card } from './layout'
import { SITE } from './site'

export function About() {
  const d = getYearData(2026)
  return (
    <Card title="계산 근거와 주의사항">
      <div className="grid gap-6 text-sm leading-relaxed text-ink-soft md:grid-cols-2">
        <div className="space-y-3">
          <h3 className="font-semibold text-ink">어디서 온 숫자인가요?</h3>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              계산 방식과 호봉표·수당 단가는 교사들이 써 온 엑셀 「{SITE.sourceWorkbook}」을 그대로 옮겼습니다. 엑셀에 30가지 경우를 넣어 나온 값과 이 사이트 결과가 모든 항목에서 1원까지
              같은지 자동으로 검사합니다.
            </li>
            <li>
              2026년 봉급 인상률 {Math.round(d.raise_rate * 1000) / 10}%(9~12호봉은 추가 인상), 정액급식비 월 16만 원, 건강보험료율 7.19%를 반영했습니다 (
              <a className="text-accent underline underline-offset-2" href="https://eiec.kdi.re.kr/policy/materialView.do?num=270329" target="_blank" rel="noreferrer">
                보건복지부 발표
              </a>
              ).
            </li>
            <li>
              가족수당 도우미는 인사혁신처 안내 금액(배우자 4만·첫째 5만·둘째 8만·셋째부터 12만 원)을 씁니다 (
              <a className="text-accent underline underline-offset-2" href="https://www.mpm.go.kr/mpm/info/resultPay/bizPay01/" target="_blank" rel="noreferrer">
                인사혁신처 보수체계
              </a>
              ).
            </li>
            <li>소득세는 {d.income_tax.simplified_table_year}년 근로소득 간이세액표를 씁니다(엑셀과 같음).</li>
          </ul>
        </div>
        <div className="space-y-3">
          <h3 className="font-semibold text-ink">꼭 알아두세요</h3>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>이 계산은 예상값이며 법적 효력이 없습니다. 실제 급여는 나이스 급여명세서와 학교 행정실 안내를 기준으로 하세요.</li>
            <li>성과상여금은 전년도 지급액에 봉급 인상 비율을 곱한 가계산 금액입니다. 확정 금액이 나오면 다를 수 있습니다.</li>
            <li>소득세는 기관과 개인 사정에 따라 다르게 걷힙니다. 명세서의 소득세와 다르면 '세금·보험·학교 공제'에서 공제가족 수나 징수 비율을 바꿔 맞추세요.</li>
            <li>입력한 정보는 서버로 보내지 않습니다. 이 기기의 브라우저에만 저장되며 '처음부터'를 누르면 지워집니다.</li>
          </ul>
        </div>
      </div>
    </Card>
  )
}
