import { getYearData, man, monthlyGrades, rate, type CalcMode, type SalaryInput, type TeacherType } from '../calc'
import { Segmented, Select, YesNo, NumberInput } from './fields'
import { currentMonthIndex, janGradeFor, janYearsFor, monthOptions, reachableGrades, reanchor, yearsFor } from './util'

type Set = (patch: Partial<SalaryInput>) => void

const gradeOpt = (g: number) => ({ value: g, label: g <= 40 ? `${g}호봉` : `40호봉 + 근속가봉 ${g - 40}회` })

/**
 * 교사는 '1월 1일 호봉'보다 '지금 호봉'을 안다. 화면에서는 지금 호봉·지금 재직년수를 묻고,
 * 계산 엔진에는 1월 1일 기준 값으로 바꿔 넘긴다.
 */
export function BasicForm({ input, set, mode }: { input: SalaryInput; set: Set; mode: CalcMode }) {
  const al = getYearData(input.year).allowances
  const isTeacher = input.teacherType === 'regular' || input.teacherType === 'fixedTerm'
  const cur = currentMonthIndex(input.year)
  const curGrade = monthlyGrades(input)[cur]
  const curYears = yearsFor(input, mode)[cur]
  const label = cur === 0 ? '1월 1일' : `지금(${cur + 1}월)`
  const grades = reachableGrades(input, cur)

  // 지금 값을 고르면 그 값이 나오는 1월 값을 찾아 넣는다
  const setCurrentGrade = (v: number) => {
    const g0 = janGradeFor(input, cur, v)
    if (g0 !== null) set({ grade: g0 })
  }
  const setCurrentYears = (v: number) => {
    const y0 = janYearsFor(input, cur, v, mode)
    set({ years: y0 ?? Math.max(0, input.years + (v - curYears)) })
  }
  const setStep = (m: number | null) => set(reanchor(input, { stepMonth: m }, cur, mode))

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Segmented<TeacherType>
          label="어떤 자리에서 근무하시나요?"
          value={input.teacherType}
          onChange={(v) =>
            set({
              teacherType: v,
              // 직위가 바뀌면 그 직위에 없는 선택은 끈다 (화면에서 숨겨진 값이 계산에 남지 않도록)
              ...(v === 'fixedTerm' || input.teacherType === 'fixedTerm' ? { pensionDone: false } : {}),
              ...(v === 'vicePrincipal' || v === 'principal' ? { homeroom: false, departmentHead: false } : {}),
            })
          }
          options={[
            { value: 'regular', label: '정교사' },
            { value: 'fixedTerm', label: '기간제' },
            { value: 'vicePrincipal', label: '교감' },
            { value: 'principal', label: '교장' },
          ]}
        />
      </div>
      <Select<number>
        label={`${label} 호봉`}
        hint="급여명세서 맨 위나 나이스 인사기록에서 확인할 수 있습니다. 40호봉 다음은 근속가봉(월 81,000원)이 최대 10회 붙습니다"
        value={curGrade}
        onChange={setCurrentGrade}
        options={grades.map(gradeOpt)}
      />
      <Select<number>
        label="올해 호봉이 오르는(오른) 달"
        hint="해마다 정해진 달에 1호봉씩 오릅니다. 보통 3월에 발령받았다면 3월입니다"
        value={input.stepMonth ?? 0}
        onChange={(v) => setStep(v === 0 ? null : v)}
        options={[{ value: 0, label: '올해는 오르지 않음' }, ...monthOptions().filter((o) => o.value >= 2)]}
      />
      <NumberInput
        label={`${label} 교육경력(재직년수)`}
        hint={
          <>
            정근수당·가산금 계산에 씁니다.{' '}
            <button type="button" className="inline-flex min-h-8 items-center font-medium text-accent underline underline-offset-4" onClick={() => setCurrentYears(Math.max(0, curGrade - 9))}>
              모르면 호봉으로 어림잡기
            </button>
          </>
        }
        value={curYears}
        min={0}
        max={45}
        suffix="년"
        onChange={(v) => setCurrentYears(Math.round(v))}
      />
      {isTeacher ? (
        <>
          <YesNo label="담임을 맡고 계신가요?" hint={`담임수당 월 ${man(al.homeroom)} 원`} value={input.homeroom} onChange={(v) => set({ homeroom: v })} />
          <YesNo label="부장(보직교사)을 맡고 계신가요?" hint={`보직교사수당 월 ${man(al.department_head)} 원`} value={input.departmentHead} onChange={(v) => set({ departmentHead: v })} />
        </>
      ) : (
        <p className="rounded-lg bg-sunken p-3 text-sm text-ink-soft sm:col-span-2">
          {input.teacherType === 'vicePrincipal'
            ? `교감 직급보조비(월 ${man(al.vice_principal_position)} 원)가 자동으로 들어갑니다. 시간외근무수당은 교감 단가로 계산합니다.`
            : `교장 직급보조비(월 ${man(al.principal_position)} 원)와 관리업무수당(본봉의 ${rate(al.principal_management_rate)})이 자동으로 들어갑니다. 시간외근무수당은 없습니다.`}
        </p>
      )}
    </div>
  )
}
