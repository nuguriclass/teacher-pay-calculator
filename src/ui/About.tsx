import { baseSalary, CURRENT_YEAR, familyRuleText, getYearData, rate, won } from '../calc'
import { Card } from './layout'

export function About() {
  const d = getYearData(CURRENT_YEAR)
  return (
    <Card title="계산 근거와 주의사항">
      <div className="grid gap-6 text-body-sm leading-relaxed text-ink-soft md:grid-cols-2">
        <div className="space-y-3">
          <h3 className="font-semibold text-ink">어디서 온 숫자인가요?</h3>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              {d.year}년 공무원 봉급표(교원, 봉급 인상률 {Math.round(d.raise_rate * 1000) / 10}%, 9~12호봉은 추가 인상)를 씁니다. 41~50호봉은 40호봉에 근속가봉(월 {won(baseSalary(d, 41) - baseSalary(d, 40))})을 1~10회 더한 값입니다.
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
              를 따릅니다.
            </li>
            <li>
              가족수당 도우미는 인사혁신처 안내 금액({familyRuleText(d.official.family_allowance)} 원)을 씁니다 (
              <a className="text-accent underline underline-offset-2" href="https://www.mpm.go.kr/mpm/info/resultPay/bizPay01/" target="_blank" rel="noreferrer">
                인사혁신처 보수체계
              </a>
              ).
            </li>
            <li>소득세는 근로소득 간이세액표({d.income_tax.simplified_table_revision})로 계산하고, 8~20세 자녀 수만큼 그달에 적용되는 차감액을 뺍니다. 기본값은 나이스의 기지급 상여누계 / 12 방식이며 상여 계산 방식을 바꿀 수 있습니다.</li>
          </ul>
        </div>
        <div className="space-y-3">
          <h3 className="font-semibold text-ink">꼭 알아두세요</h3>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>이 계산은 예상값이며 법적 효력이 없습니다. 실제 급여는 나이스 급여명세서와 학교 행정실 안내를 기준으로 하세요.</li>
            <li>성과상여금은 전년도 지급액에 봉급 인상 비율을 곱한 가계산 금액입니다. 확정 금액이 나오면 다를 수 있습니다.</li>
            <li>소득세는 기관과 개인 사정에 따라 다르게 걷힙니다. 입력 탭 '세금·공제'에서 학교가 확인한 상여누계·가족 신고 조건·징수율을 입력하세요. 실제 공제요건에 맞는 가족 수를 사용하세요.</li>
            <li>입력한 정보는 서버로 보내지 않습니다. 이 기기의 브라우저에만 저장되며 '처음부터'를 누르면 지워집니다.</li>
          </ul>
        </div>
      </div>
    </Card>
  )
}
