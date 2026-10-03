// 자세히 설정 안의 보조 입력들 (가족수당 도우미, 출근·초과근무 표, 기타 지급, 성과급 표)
import { useState } from 'react'
import { defaultInput, familyAllowance, familyRuleText, getYearData, performanceBonus, TEACHER_TYPE_LABEL, won, type BonusGrade, type FamilyRates, type SalaryInput } from '../calc'
import { MoneyInput, NumberInput, YesNo } from './fields'
import { Button } from './layout'

type Set = (patch: Partial<SalaryInput>) => void

const MONTH_LABELS = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월']

export function FamilyHelper({ rates, value, onChange }: { rates: FamilyRates; value: number; onChange: (v: number) => void }) {
  const [open, setOpen] = useState(false)
  const [spouse, setSpouse] = useState(false)
  const [children, setChildren] = useState(0)
  const [others, setOthers] = useState(0)
  const computed = familyAllowance({ spouse, children, others }, rates)
  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <MoneyInput label="월 가족수당" hint={`${familyRuleText(rates)} 원`} value={value} onChange={onChange} />
      <button type="button" className="self-start text-body-sm font-medium text-accent underline-offset-4 hover:underline" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? '계산 도우미 닫기' : '가족 구성으로 계산하기'}
      </button>
      {open ? (
        <div className="grid gap-3 rounded-panel bg-sunken p-3 sm:grid-cols-3">
          <YesNo label="배우자" value={spouse} onChange={setSpouse} />
          <NumberInput label="자녀 수" value={children} max={10} suffix="명" onChange={(v) => setChildren(Math.round(v))} />
          <NumberInput label="그 밖의 부양가족" hint="부모 등" value={others} max={4} suffix="명" onChange={(v) => setOthers(Math.round(v))} />
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <span className="tabular text-body-sm text-ink">계산 결과 월 {won(computed)}</span>
            <Button variant="primary" onClick={() => onChange(computed)}>
              이 금액 적용
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function MonthlyGrid({ input, set }: { input: SalaryInput; set: Set }) {
  const update = (key: 'attendance' | 'overtimeHours', i: number, v: number) => {
    const next = [...input[key]]
    next[i] = Math.max(0, Math.round(v))
    set({ [key]: next } as Partial<SalaryInput>)
  }
  const def = defaultInput(input.year)
  return (
    <div className="sm:col-span-2">
      <p className="mb-3 text-body-sm leading-relaxed text-ink-soft">
        각 달 급여에는 <strong className="text-ink">지난달</strong> 출근일수와 초과근무시간이 반영됩니다. 출근일수는 15일 이상이면 15로 넣으세요(정액분 10시간을 모두 받습니다).
        조퇴·외출·지각한 날은 빼고 셉니다. 기본값은 방학을 반영한 예시입니다.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {[MONTH_LABELS.slice(1, 7), MONTH_LABELS.slice(7)].map((group, gi) => (
          <table key={gi} className="tabular w-full overflow-hidden rounded-panel text-body-sm ring-1 ring-line">
            <thead className="bg-sunken text-ink-soft">
              <tr>
                <th scope="col" className="whitespace-nowrap px-3 py-2 text-left font-medium">
                  급여
                </th>
                <th scope="col" className="whitespace-nowrap px-2 py-2 text-center font-medium">
                  지난달 출근일
                </th>
                <th scope="col" className="whitespace-nowrap px-2 py-2 text-center font-medium">
                  지난달 초과근무
                </th>
              </tr>
            </thead>
            <tbody>
              {group.map((m) => {
                const i = MONTH_LABELS.indexOf(m)
                return (
                  <tr key={m} className="border-t border-line">
                    <th scope="row" className="px-3 py-1.5 text-left font-medium text-ink">
                      {m}
                    </th>
                    {(['attendance', 'overtimeHours'] as const).map((key) => (
                      <td key={key} className="px-2 py-1.5">
                        <input
                          aria-label={`${m} 급여의 ${key === 'attendance' ? '전월 출근일수' : '전월 초과근무시간'}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={key === 'attendance' ? 15 : 200}
                          className="h-10 w-full rounded-control border border-line bg-surface px-2 text-center text-body text-ink outline-none focus:border-accent"
                          value={input[key][i]}
                          onChange={(e) => update(key, i, Math.min(key === 'attendance' ? 15 : 200, Number(e.target.value || 0)))}
                        />
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={() => set({ attendance: def.attendance })}>출근일수 예시값으로</Button>
        <Button onClick={() => set({ attendance: [0, ...Array(11).fill(15)] })}>모든 달 15일 이상</Button>
        <Button onClick={() => set({ overtimeHours: Array(12).fill(0) })}>초과근무 모두 0</Button>
      </div>
    </div>
  )
}

export function OtherPayGrid({ input, set }: { input: SalaryInput; set: Set }) {
  const [open, setOpen] = useState(input.otherPay.some((v) => v > 0))
  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <button type="button" className="self-start text-body-sm font-medium text-accent underline-offset-4 hover:underline" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? '달마다 다른 기타 지급 닫기' : '달마다 다른 기타 지급 넣기 (소급분·연가보상비 등)'}
      </button>
      {open ? (
        <div className="grid grid-cols-2 gap-2 rounded-panel bg-sunken p-3 sm:grid-cols-4 lg:grid-cols-6">
          {MONTH_LABELS.map((m, i) => (
            <MoneyInput
              key={m}
              label={m}
              value={input.otherPay[i]}
              onChange={(v) => {
                const next = [...input.otherPay]
                next[i] = v
                set({ otherPay: next })
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** 원본 엑셀 「성과급표」: 직위별 S·A·B 금액과 등급 간 차이 */
export function BonusTable({ input }: { input: SalaryInput }) {
  const d = getYearData(input.year)
  const rows = (['S', 'A', 'B'] as BonusGrade[]).map((g) => ({ g, v: performanceBonus(d, input.teacherType, g, input.bonusMonths) }))
  return (
    <div className="sm:col-span-2">
      <table className="tabular w-full overflow-hidden rounded-panel text-body-sm ring-1 ring-line">
        <caption className="pb-2 text-left text-body-sm font-medium text-ink">
          {TEACHER_TYPE_LABEL[input.teacherType]} 등급별 예상 금액 ({input.bonusMonths}개월 기준, 세전)
        </caption>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.g} className={`border-t border-line first:border-t-0 ${input.bonusGrade === r.g ? 'bg-accent-soft' : ''}`}>
              <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium text-ink">
                {r.g}등급
              </th>
              <td className="px-3 py-2 text-right">
                <span className="block whitespace-nowrap text-ink">{won(r.v)}</span>
                {i < rows.length - 1 ? <span className="block text-caption text-ink-soft">{rows[i + 1].g}등급보다 {won(r.v - rows[i + 1].v)} 많음</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
