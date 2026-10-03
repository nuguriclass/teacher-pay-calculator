import type { SalaryInput } from '../calc'
import { DateInput } from './fields'

type Set = (patch: Partial<SalaryInput>) => void

/** 근무 기간(발령일·마지막 근무일). 기본 질문(기간제)과 자세히 설정에서 함께 쓴다 */
export function WorkPeriodFields({ input, set }: { input: SalaryInput; set: Set }) {
  const year = input.year
  const y0 = `${year}-01-01`
  const y1 = `${year}-12-31`
  const outOfYear = (v: string) => (v < y0 || v > y1 ? `${year}년 안의 날짜를 넣어 주세요` : undefined)
  const order = input.workStart > input.workEnd ? '마지막 근무일이 발령일보다 빠릅니다. 날짜를 확인해 주세요' : undefined
  return (
    <>
      <DateInput
        label="발령일(임용·복직일)"
        hint="3월 2일에 첫 출근해도 발령일이 3월 1일이면 3월 1일. 1년 내내 근무했다면 그대로 두세요"
        error={outOfYear(input.workStart)}
        value={input.workStart}
        min={y0}
        max={y1}
        onChange={(v) => {
          // 발령 전 달의 출근일수는 0으로 (시간외 정액분이 생기지 않도록)
          const startIdx = Number(v.slice(5, 7)) - 1
          set({ workStart: v, attendance: input.attendance.map((a, i) => (i <= startIdx ? 0 : a)) })
        }}
      />
      <DateInput
        label="마지막 근무일(퇴직·휴직 전날)"
        hint="연말까지 근무한다면 그대로 두세요"
        error={outOfYear(input.workEnd) ?? order}
        value={input.workEnd}
        min={y0}
        max={y1}
        onChange={(v) => set({ workEnd: v })}
      />
    </>
  )
}
