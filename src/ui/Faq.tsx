import { Card } from './layout'

const FAQ: [string, string][] = [
  ['왜 달마다 받는 돈이 다른가요?', '1월과 7월에는 정근수당, 설·추석이 있는 달에는 명절휴가비(본봉의 60%), 성과상여금을 받는 달에는 성과상여금이 더해집니다. 방학 다음 달에는 시간외근무수당(정액분)이 줄어 조금 적게 받습니다.'],
  ['내 호봉과 재직년수는 어디서 보나요?', '나이스 급여명세서나 나이스 인사기록에서 확인할 수 있습니다. 재직년수를 모르면 "모르면 호봉으로 어림잡기"를 누르세요.'],
  ['명세서 소득세와 다르게 나와요.', "기본값은 나이스 방식(이달 과세급여 + 기지급 상여누계의 1/12)입니다. 별도로 받은 성과급·소급분, 가족 신고월, 징수율에 따라 차이가 날 수 있습니다. 세금·공제의 '월별 가족·고지액·정산 설정'에서 학교가 확인해 준 누계와 조건을 넣으세요. 명세서 비교의 가족 수 제안은 실제 공제요건을 확인한 뒤 적용하세요. 연말정산 환급은 월별 정산 칸에 별도로 입력합니다."],
  ['입력한 내용은 어디에 저장되나요?', "이 기기의 브라우저에만 저장됩니다. 서버로 보내지 않습니다. '처음부터'를 누르면 지워지고, 실수로 지웠다면 바로 뜨는 '되돌리기'를 누르세요."],
  ['동료에게 보내도 되나요?', "'공유 → 계산기만 공유'는 내 정보 없이 계산기 주소만 보냅니다. '내 조건 포함 공유'는 호봉·수당 등이 링크에 담기니 받는 사람을 확인하세요."],
]

export function Faq() {
  return (
    <Card id="faq" title="자주 묻는 질문" className="no-print">
      <div className="divide-y divide-line">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 font-medium text-ink [&::-webkit-details-marker]:hidden">
              {q}
              <span aria-hidden="true" className="text-ink-soft transition group-open:rotate-45">＋</span>
            </summary>
            <p className="pb-4 text-body-sm leading-relaxed text-ink-soft">{a}</p>
          </details>
        ))}
      </div>
    </Card>
  )
}
