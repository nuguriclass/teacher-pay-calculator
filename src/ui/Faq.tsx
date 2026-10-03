import { Card } from './layout'

const FAQ: [string, string][] = [
  ['왜 달마다 받는 돈이 다른가요?', '1월과 7월에는 정근수당, 설·추석이 있는 달에는 명절휴가비(본봉의 60%), 성과상여금을 받는 달에는 성과상여금이 더해집니다. 방학 다음 달에는 시간외근무수당(정액분)이 줄어 조금 적게 받습니다.'],
  ['내 호봉과 재직년수는 어디서 보나요?', '나이스 급여명세서나 나이스 인사기록에서 확인할 수 있습니다. 재직년수를 모르면 "모르면 호봉으로 어림잡기"를 누르세요.'],
  ['명세서 소득세와 다르게 나와요.', "먼저 계산 방식을 '실제 방식(참고)'으로 바꿔 보세요. 엑셀 방식은 1년 지급액을 달마다 고르게 나눠 세금을 매겨 실제 명세서보다 크거나 작게 나올 수 있습니다. 그다음 소득세는 공제가족 수, 8~20세 자녀 수, 원천징수 비율(80·100·120%)에 따라 달라집니다. '세금·보험·학교 공제'에서 값을 바꾸거나 '내 명세서와 맞춰보기'에 명세서 금액을 넣으면 맞는 설정을 찾아 줍니다."],
  ["'엑셀과 같게'와 '실제 방식'은 무엇이 다른가요?", "'엑셀과 같게'는 교사들이 써 온 엑셀 파일과 똑같이 계산합니다. '실제 방식'은 엑셀의 어림 계산 몇 가지(소득세·건강보험 등)를 법령대로 고친 참고값입니다. 둘 다 예상값이며, 실제 급여는 나이스 명세서가 기준입니다."],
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
