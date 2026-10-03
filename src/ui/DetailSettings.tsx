import { getYearData, man, pct, SPECIAL_CODE, specialAmount, won, type BonusGrade, type CalcMode, type SalaryInput, type SpecialAllowanceKind } from '../calc'
import { MoneyInput, NumberInput, Segmented, Select, YesNo } from './fields'
import { currentMonthIndex, monthOptions, reanchor } from './util'
import { Disclosure } from './layout'
import { WorkPeriodFields } from './WorkPeriod'
import { BonusTable, FamilyHelper, MonthlyGrid, OtherPayGrid } from './SettingsParts'

type Set = (patch: Partial<SalaryInput>) => void

const md = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`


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
          hint={
            input.familyAllowance === 0 && input.childcareChildren > 0
              ? "가족수당이 0원이라 지금은 계산에 영향이 없습니다. 위 '가족수당·급식비·연구비 등 수당'에서 가족수당을 넣어 주세요"
              : `가족수당 중 6세 이하 자녀분은 자녀 1명당 월 ${man(yd.official.nontaxable_childcare_per_child)} 원까지 세금을 매기지 않습니다. 배우자·부모 몫은 빼지 않습니다. '실제 방식' 소득세·보험료 계산에만 반영(엑셀에는 없는 항목)`
          }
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

