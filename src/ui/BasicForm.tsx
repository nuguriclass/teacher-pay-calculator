import { MAX_GRADE, MIN_GRADE, monthlyGrades, monthlyYears, type SalaryInput, type TeacherType } from '../calc'
import { Segmented, Select, YesNo, NumberInput, monthOptions } from './fields'

type Set = (patch: Partial<SalaryInput>) => void

const GRADES = Array.from({ length: MAX_GRADE - MIN_GRADE + 1 }, (_, i) => MIN_GRADE + i)
const gradeOpt = (g: number) => ({ value: g, label: g <= 40 ? `${g}호봉` : `40호봉 + 근속가봉 ${g - 40}회` })

/** 오늘이 계산 연도 안이면 이번 달, 아니면 1월 */
export function currentMonthIndex(year: number): number {
  const now = new Date()
  return now.getFullYear() === year ? now.getMonth() : 0
}

/**
 * 교사는 '1월 1일 호봉'보다 '지금 호봉'을 안다. 화면에서는 지금 호봉·지금 재직년수를 묻고,
 * 계산 엔진에는 1월 1일 기준 값으로 바꿔 넘긴다.
 */
export function BasicForm({ input, set }: { input: SalaryInput; set: Set }) {
  const isTeacher = input.teacherType === 'regular' || input.teacherType === 'fixedTerm'
  const cur = currentMonthIndex(input.year)
  const g = monthlyGrades(input)
  const y = monthlyYears(input, g)
  const curGrade = g[cur]
  const curYears = y[cur]
  const label = cur === 0 ? '1월 1일' : `지금(${cur + 1}월)`

  // 지금 값을 바꾸면 같은 차이만큼 1월 값을 옮긴다
  const setCurrentGrade = (v: number) => set({ grade: Math.min(MAX_GRADE, Math.max(MIN_GRADE, input.grade + (v - curGrade))) })
  const setCurrentYears = (v: number) => set({ years: Math.max(0, input.years + (v - curYears)) })
  // 승급월을 바꿔도 '지금 호봉'은 그대로 두고 1월 호봉을 다시 맞춘다
  const setStep = (m: number | null) => {
    const next = { ...input, stepMonth: m }
    const ng = monthlyGrades(next)
    const ny = monthlyYears(next, ng)
    set({
      stepMonth: m,
      grade: Math.min(MAX_GRADE, Math.max(MIN_GRADE, input.grade + (curGrade - ng[cur]))),
      years: Math.max(0, input.years + (curYears - ny[cur])),
    })
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Segmented<TeacherType>
          label="어떤 자리에서 근무하시나요?"
          value={input.teacherType}
          onChange={(v) =>
            set(
              v === 'fixedTerm'
                ? { teacherType: v, pensionDone: false }
                : v === 'vicePrincipal' || v === 'principal'
                  ? { teacherType: v, homeroom: false, departmentHead: false }
                  : { teacherType: v },
            )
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
        options={GRADES.map(gradeOpt)}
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
          <YesNo label="담임을 맡고 계신가요?" hint="담임수당 월 20만 원" value={input.homeroom} onChange={(v) => set({ homeroom: v })} />
          <YesNo label="부장(보직교사)을 맡고 계신가요?" hint="보직교사수당 월 15만 원" value={input.departmentHead} onChange={(v) => set({ departmentHead: v })} />
        </>
      ) : (
        <p className="rounded-lg bg-sunken p-3 text-sm text-ink-soft sm:col-span-2">
          {input.teacherType === 'vicePrincipal'
            ? '교감 직급보조비(월 30만 원)가 자동으로 들어갑니다. 시간외근무수당은 교감 단가로 계산합니다.'
            : '교장 직급보조비(월 45만 원)와 관리업무수당(본봉의 7.8%)이 자동으로 들어갑니다. 시간외근무수당은 없습니다.'}
        </p>
      )}
    </div>
  )
}
