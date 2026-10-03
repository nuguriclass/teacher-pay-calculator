import { useState } from 'react'
import { defaultInput, familyAllowance, familyRuleText, getYearData, man, pct, SPECIAL_CODE, specialAmount, performanceBonus, TEACHER_TYPE_LABEL, won, type BonusGrade, type CalcMode, type SalaryInput, type SpecialAllowanceKind, type FamilyRates } from '../calc'
import { MoneyInput, NumberInput, Segmented, Select, YesNo } from './fields'
import { currentMonthIndex, monthOptions, reanchor } from './util'
import { Button, Disclosure } from './layout'
import { WorkPeriodFields } from './WorkPeriod'

type Set = (patch: Partial<SalaryInput>) => void

const md = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`

const MONTH_LABELS = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월']

export function DetailSettings({ input, set, mode }: { input: SalaryInput; set: Set; mode: CalcMode }) {
  const year = input.year
  const yd = getYearData(year)
  const cd = yd.income_tax.child_deduction.periods[yd.income_tax.child_deduction.periods.length - 1]
  return (
    <div>
      <Disclosure title="1정 호봉·작년 근무" summary={input.cert1Month ? `1정 ${input.cert1Month}월` : undefined}>
        <Select<number>
          label="1급 정교사 자격으로 호봉이 오르는 달"
          hint="1정 연수를 마치고 호봉이 1 더 오르는 달. 1월에 올랐다면 1월 1일 호봉에 이미 들어 있으니 '해당 없음'"
          value={input.cert1Month ?? 0}
          onChange={(v) => set(reanchor(input, { cert1Month: v === 0 ? null : v }, currentMonthIndex(input.year), mode))}
          options={monthOptions('해당 없음').filter((o) => o.value !== 1)}
        />
        <Select<number>
          label="작년 7~12월 중 급여를 받은 달 수"
          hint="15일 이상 근무한 달만 셉니다. 1월 정근수당이 이 비율로 나옵니다"
          value={input.prevH2Months ?? -1}
          onChange={(v) => set({ prevH2Months: v < 0 ? null : v })}
          options={[
            { value: -1, label: '1월 정근수당 없음' },
            ...[0, 1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n}개월` })),
          ]}
        />
      </Disclosure>

      <Disclosure title="가족수당·급식비·연구비 등 수당" summary={input.familyAllowance ? `가족수당 ${won(input.familyAllowance)}` : undefined}>
        <FamilyHelper rates={yd.official.family_allowance} value={input.familyAllowance} onChange={(v) => set({ familyAllowance: v })} />
        <MoneyInput label="월 정액급식비" hint={`${year}년 월 ${man(yd.official.standard_amounts.meal)} 원`} value={input.mealAllowance} onChange={(v) => set({ mealAllowance: v })} />
        <MoneyInput
          label="월 교원연구비 (재직 5년 이상일 때)"
          hint={`교사 월 ${won(yd.official.standard_amounts.research_5plus)}(재직 5년 미만은 자동으로 ${won(yd.allowances.research_under_5_years)}). 교감·교장·보직 등은 명세서 금액을 넣으세요`}
          value={input.researchAllowance}
          onChange={(v) => set({ researchAllowance: v })}
        />
        <Select<SpecialAllowanceKind>
          label="특수업무 수당"
          value={input.specialAllowance}
          onChange={(v) => set({ specialAllowance: v })}
          options={[
            { value: 'none', label: '해당 없음' },
            ...(['special', 'health', 'nutrition', 'counselor', 'librarian'] as const).map((k) => ({
              value: k,
              label: `${yd.allowance_codes.special_teacher[SPECIAL_CODE[k]].name} (${man(specialAmount(k, 0, yd))} 원)`,
            })),
            {
              value: 'practical',
              label: `실과 수당 (호봉별 ${man(Math.min(...yd.allowance_codes.special_teacher_grade6_by_grade.map((t) => t.amount)))}~${man(Math.max(...yd.allowance_codes.special_teacher_grade6_by_grade.map((t) => t.amount)))} 원)`,
            },
          ]}
        />
        <YesNo label="원로교사수당 대상인가요?" hint={`교육경력 30년 이상이고 만 55세 생일이 지난 다음 달부터 월 ${man(yd.allowances.senior_teacher)} 원`} value={input.seniorTeacher} onChange={(v) => set({ seniorTeacher: v })} />
        <MoneyInput label="월 보전·직책수당" hint="해당되는 분만 입력" value={input.positionSupplement} onChange={(v) => set({ positionSupplement: v })} />
        <MoneyInput label="그 밖에 매월 받는 수당 1" value={input.otherAllowance1} onChange={(v) => set({ otherAllowance1: v })} />
        <MoneyInput label="그 밖에 매월 받는 수당 2" value={input.otherAllowance2} onChange={(v) => set({ otherAllowance2: v })} />
        <OtherPayGrid input={input} set={set} />
      </Disclosure>

      <Disclosure title="성과상여금" summary={input.bonusGrade && input.bonusMonth ? `${input.bonusGrade}등급 · ${input.bonusMonth}월` : '없음'}>
        <Segmented<string>
          label="올해 받는 등급"
          value={input.bonusGrade ?? 'none'}
          onChange={(v) => set({ bonusGrade: v === 'none' ? null : (v as BonusGrade) })}
          options={[
            { value: 'S', label: 'S' },
            { value: 'A', label: 'A' },
            { value: 'B', label: 'B' },
            { value: 'none', label: '없음' },
          ]}
          hint="금액은 전년도 지급액에 봉급 인상 비율을 곱한 예상값입니다"
        />
        <Select<number>
          label="지급되는 달"
          value={input.bonusMonth ?? 0}
          onChange={(v) => set({ bonusMonth: v === 0 ? null : v })}
          options={monthOptions('올해 지급 없음')}
        />
        <BonusTable input={input} />
        <NumberInput
          label="지급 기준 근무 개월"
          hint="전년도에 12개월 모두 근무했다면 12"
          value={input.bonusMonths}
          min={1}
          max={12}
          suffix="개월"
          onChange={(v) => set({ bonusMonths: Math.round(v) })}
        />
      </Disclosure>

      <Disclosure title="명절휴가비 받는 달" summary={`설 ${input.seolMonth}월 · 추석 ${input.chuseokMonth}월`}>
        <Select<number> label="설이 있는 달" hint={`본봉의 ${pct(yd.allowances.holiday_bonus_rate)}를 받습니다`} value={input.seolMonth} onChange={(v) => set({ seolMonth: v })} options={monthOptions().filter((o) => o.value <= 6)} />
        <Select<number> label="추석이 있는 달" hint={`본봉의 ${pct(yd.allowances.holiday_bonus_rate)}를 받습니다`} value={input.chuseokMonth} onChange={(v) => set({ chuseokMonth: v })} options={monthOptions().filter((o) => o.value >= 7)} />
      </Disclosure>

      <Disclosure title="근무 기간" summary={input.workStart === `${year}-01-01` && input.workEnd === `${year}-12-31` ? '1년 내내' : `${md(input.workStart)}~${md(input.workEnd)}`}>
        <WorkPeriodFields input={input} set={set} />
      </Disclosure>

      {input.teacherType !== 'principal' ? (
        <Disclosure title="출근일수·초과근무" summary="시간외근무수당 계산용">
          <MonthlyGrid input={input} set={set} />
        </Disclosure>
      ) : null}

      <Disclosure title="세금·보험·학교 공제" summary={`공제가족 ${input.taxDependents}명${input.taxChildren ? ` · 자녀 ${input.taxChildren}` : ''} · ${Math.round(input.taxRate * 100)}%`}>
        <Select<number>
          label="소득세 공제대상 가족 수 (본인 포함)"
          hint="연말정산 때 기본공제 받는 가족 수. 급여명세서 소득세가 다르면 이 값을 조정하세요"
          value={input.taxDependents}
          onChange={(v) => set({ taxDependents: v })}
          options={Array.from({ length: 11 }, (_, i) => ({ value: i + 1, label: `${i + 1}명` }))}
        />
        <NumberInput
          label="8세 이상 20세 이하 자녀 수"
          hint={`간이세액표에서 자녀 수만큼 소득세를 뺍니다(${year}년 ${cd.from_month}월부터 1명 ${won(cd.one)}, 2명 ${won(cd.two)}, 3명부터 1명당 ${won(cd.per_extra)} 더). 원래 엑셀에는 없는 항목`}
          value={input.taxChildren}
          max={10}
          suffix="명"
          onChange={(v) => set({ taxChildren: Math.round(v) })}
        />
        <NumberInput
          label="6세 이하 자녀 수"
          hint={`가족수당 중 6세 이하 자녀분은 자녀 1명당 월 ${man(yd.official.nontaxable_childcare_per_child)} 원까지 세금을 매기지 않습니다. '실제 방식' 소득세·건강보험에만 반영(엑셀에는 없는 항목)`}
          value={input.childcareChildren}
          max={10}
          suffix="명"
          onChange={(v) => set({ childcareChildren: Math.round(v) })}
        />
        <Segmented<number>
          label="소득세 원천징수 비율"
          hint="학교에 80%·120%로 신청했다면 바꾸세요"
          value={input.taxRate}
          onChange={(v) => set({ taxRate: v })}
          options={[
            { value: 0.8, label: '80%' },
            { value: 1, label: '100%' },
            { value: 1.2, label: '120%' },
          ]}
        />
        {input.teacherType !== 'fixedTerm' ? (
          <YesNo label="연금 기여금 내는 기간을 다 채웠나요?" hint="공무원연금 기여금은 정해진 기간(최대 33~36년, 임용 시기에 따라 다름)을 다 내면 더 걷지 않습니다. 명세서에 기여금이 없다면 '예'" value={input.pensionDone} onChange={(v) => set({ pensionDone: v })} />
        ) : (
          <YesNo
            label="국민연금을 내지 않나요?"
            hint="만 60세 이상이거나 공무원연금을 받는 퇴직 교원 등은 국민연금 대상이 아닙니다"
            value={input.pensionDone}
            onChange={(v) => set({ pensionDone: v })}
          />
        )}
        <MoneyInput label="월 교직원공제회비" value={input.deductMutual} onChange={(v) => set({ deductMutual: v })} />
        <MoneyInput label="월 학교 급식비" value={input.deductSchoolMeal} onChange={(v) => set({ deductSchoolMeal: v })} />
        <MoneyInput label="월 상조회비" value={input.deductClub} onChange={(v) => set({ deductClub: v })} />
        <MoneyInput label="그 밖의 월 공제" hint="교직원 장학금 등 학교별 공제" value={input.deductOther} onChange={(v) => set({ deductOther: v })} />
      </Disclosure>
    </div>
  )
}

function FamilyHelper({ rates, value, onChange }: { rates: FamilyRates; value: number; onChange: (v: number) => void }) {
  const [open, setOpen] = useState(false)
  const [spouse, setSpouse] = useState(false)
  const [children, setChildren] = useState(0)
  const [others, setOthers] = useState(0)
  const computed = familyAllowance({ spouse, children, others }, rates)
  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <MoneyInput label="월 가족수당" hint={`${familyRuleText(rates)} 원`} value={value} onChange={onChange} />
      <button type="button" className="self-start text-sm font-medium text-accent underline-offset-4 hover:underline" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? '계산 도우미 닫기' : '가족 구성으로 계산하기'}
      </button>
      {open ? (
        <div className="grid gap-3 rounded-xl bg-sunken p-3 sm:grid-cols-3">
          <YesNo label="배우자" value={spouse} onChange={setSpouse} />
          <NumberInput label="자녀 수" value={children} max={10} suffix="명" onChange={(v) => setChildren(Math.round(v))} />
          <NumberInput label="그 밖의 부양가족" hint="부모 등" value={others} max={4} suffix="명" onChange={(v) => setOthers(Math.round(v))} />
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <span className="tabular text-sm text-ink">계산 결과 월 {won(computed)}</span>
            <Button variant="primary" onClick={() => onChange(computed)}>
              이 금액 적용
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function MonthlyGrid({ input, set }: { input: SalaryInput; set: Set }) {
  const update = (key: 'attendance' | 'overtimeHours', i: number, v: number) => {
    const next = [...input[key]]
    next[i] = Math.max(0, Math.round(v))
    set({ [key]: next } as Partial<SalaryInput>)
  }
  const def = defaultInput(input.year)
  return (
    <div className="sm:col-span-2">
      <p className="mb-3 text-sm leading-relaxed text-ink-soft">
        각 달 급여에는 <strong className="text-ink">지난달</strong> 출근일수와 초과근무시간이 반영됩니다. 출근일수는 15일 이상이면 15로 넣으세요(정액분 10시간을 모두 받습니다).
        조퇴·외출·지각한 날은 빼고 셉니다. 기본값은 방학을 반영한 예시입니다.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {[MONTH_LABELS.slice(1, 7), MONTH_LABELS.slice(7)].map((group, gi) => (
          <table key={gi} className="tabular w-full overflow-hidden rounded-xl text-sm ring-1 ring-line">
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
                          className="h-10 w-full rounded-md border border-line bg-surface px-2 text-center text-base text-ink outline-none focus:border-accent"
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

function OtherPayGrid({ input, set }: { input: SalaryInput; set: Set }) {
  const [open, setOpen] = useState(input.otherPay.some((v) => v > 0))
  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <button type="button" className="self-start text-sm font-medium text-accent underline-offset-4 hover:underline" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? '달마다 다른 기타 지급 닫기' : '달마다 다른 기타 지급 넣기 (소급분·연가보상비 등)'}
      </button>
      {open ? (
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-sunken p-3 sm:grid-cols-4 lg:grid-cols-6">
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
function BonusTable({ input }: { input: SalaryInput }) {
  const d = getYearData(input.year)
  const rows = (['S', 'A', 'B'] as BonusGrade[]).map((g) => ({ g, v: performanceBonus(d, input.teacherType, g, input.bonusMonths) }))
  return (
    <div className="sm:col-span-2">
      <table className="tabular w-full overflow-hidden rounded-xl text-sm ring-1 ring-line">
        <caption className="pb-2 text-left text-sm font-medium text-ink">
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
                {i < rows.length - 1 ? <span className="block text-xs text-ink-soft">{rows[i + 1].g}등급보다 {won(r.v - rows[i + 1].v)} 많음</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
