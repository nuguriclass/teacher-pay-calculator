import { MAX_GRADE, MIN_GRADE, type SalaryInput, type TeacherType } from '../calc'
import { NumberInput, Segmented, Select, YesNo } from './fields'

type Set = (patch: Partial<SalaryInput>) => void

const GRADES = Array.from({ length: MAX_GRADE - MIN_GRADE + 1 }, (_, i) => MIN_GRADE + i)

export function BasicForm({ input, set }: { input: SalaryInput; set: Set }) {
  const isTeacher = input.teacherType === 'regular' || input.teacherType === 'fixedTerm'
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
        label="1월 1일 기준 호봉"
        hint="급여명세서나 나이스 인사기록에서 확인할 수 있습니다. 교원 최고 호봉은 40호봉이고, 그 뒤로는 근속가봉(월 81,000원)이 최대 10회 붙습니다"
        value={input.grade}
        onChange={(v) => set({ grade: v })}
        options={GRADES.map((g) => ({ value: g, label: g <= 40 ? `${g}호봉` : `40호봉 + 근속가봉 ${g - 40}회` }))}
      />
      <NumberInput
        label="1월 1일 기준 재직년수"
        hint={
          <>
            정근수당·가산금 계산에 씁니다 (교육경력 연수).{' '}
            <button type="button" className="font-medium text-accent underline-offset-4 hover:underline" onClick={() => set({ years: Math.max(0, input.grade - 9) })}>
              모르면 호봉으로 어림잡기
            </button>
          </>
        }
        value={input.years}
        min={0}
        max={45}
        suffix="년"
        onChange={(v) => set({ years: Math.round(v) })}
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
