import { baseSalary, CURRENT_YEAR, familyRuleText, getYearData, rate, won } from '../calc'
import { Card } from './layout'
import { SITE } from './site'

export function About() {
  const d = getYearData(CURRENT_YEAR)
  return (
    <Card title="계산 근거와 주의사항">
      <div className="grid gap-6 text-body-sm leading-relaxed text-ink-soft md:grid-cols-2">
        <div className="space-y-3">
          <h3 className="font-semibold text-ink">어디서 온 숫자인가요?</h3>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              교사들이 써 온 엑셀 파일 「{SITE.sourceWorkbook}」의 계산 방식과 호봉표·수당 단가를 그대로 옮겼습니다. 엑셀 파일에 {SITE.fixtureCount}가지 조건을 넣어 계산한 값(LibreOffice로 재계산, 기본 설정은 엑셀에 저장된 값 497개와 일치 확인)과
              이 사이트 결과가 모든 항목에서 1원까지 같은지 자동으로 검사합니다. 개발 중에는 무작위로 만든 조건 {SITE.randomFixtureCount}가지도 엑셀 파일로 계산해 대조했습니다.
            </li>
            <li>
              {d.year}년 봉급 인상률 {Math.round(d.raise_rate * 1000) / 10}%(9~12호봉은 추가 인상)는 엑셀 값이며, 9·10·15·20·21·25·29·30·35·40호봉 본봉이 공개된 {d.year} 호봉표와 같은지 확인했습니다. 41~50호봉은
              40호봉에 근속가봉(월 {won(baseSalary(d, 41) - baseSalary(d, 40))})을 1~10회 더한 값입니다.
            </li>
            <li>
              건강보험료율 {rate(d.insurance.health_total_rate)}(본인 {rate(d.insurance.health_employee_rate)})는{' '}
              <a className="text-accent underline underline-offset-2" href="https://eiec.kdi.re.kr/policy/materialView.do?num=270329" target="_blank" rel="noreferrer">
                보건복지부 발표
              </a>
              , 정근수당 지급률·가산금은{' '}
              <a className="text-accent underline underline-offset-2" href="https://www.law.go.kr/LSW//flDownload.do?gubun=&flSeq=160426233&bylClsCd=110201" target="_blank" rel="noreferrer">
                공무원수당 등에 관한 규정 별표 2
              </a>
              를 따릅니다. 엑셀은 재직 5~6년 가산금을 5만 원으로 계산하지만 현행 규정은 4만 원입니다('실제 방식'에 반영).
            </li>
            <li>
              가족수당 도우미는 인사혁신처 안내 금액({familyRuleText(d.official.family_allowance)} 원)을 씁니다 (
              <a className="text-accent underline underline-offset-2" href="https://www.mpm.go.kr/mpm/info/resultPay/bizPay01/" target="_blank" rel="noreferrer">
                인사혁신처 보수체계
              </a>
              ).
            </li>
            <li>소득세는 {d.income_tax.simplified_table_year}년 근로소득 간이세액표를 씁니다(엑셀과 같음). 그 뒤 개정은 8~20세 자녀 차감액이 바뀐 것이라 '자녀 수' 입력으로 반영합니다.</li>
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
