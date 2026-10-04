import { baseSalary, getYearData, man, won, MAX_GRADE, MIN_GRADE, monthlyGrades, rate, type CalcMode, type SalaryInput, type TeacherType } from '../calc'
import { Segmented, Select, YesNo, NumberInput } from './fields'
import { useState } from 'react'
import { WorkPeriodFields } from './WorkPeriod'
import { ds } from './ds'
import { currentMonthIndex, monthOptions, reanchor, setCurrentValues, yearsFor } from './util'

type Set = (patch: Partial<SalaryInput>) => void

const gradeOpt = (g: number) => ({ value: g, label: g <= 40 ? `${g}호봉` : `40호봉 + 근속가봉 ${g - 40}회` })

/**
 * 교사는 '1월 1일 호봉'보다 '지금 호봉'을 안다. 화면에서는 지금 호봉·지금 재직년수를 묻고,
 * 계산 엔진에는 1월 1일 기준 값으로 바꿔 넘긴다.
 */
export function BasicForm({ input, set, mode }: { input: SalaryInput; set: Set; mode: CalcMode }) {
  const yd = getYearData(input.year)
  const al = yd.allowances
  const isTeacher = input.teacherType === 'regular' || input.teacherType === 'fixedTerm'
  const cur = currentMonthIndex(input.year)
  const curGrade = monthlyGrades(input)[cur]
  const curYears = yearsFor(input, mode)[cur]
  const label = cur === 0 ? '1월 1일' : `지금(${cur + 1}월)`
  // 8~50호봉 모두 고를 수 있다 (올해 승급으로 나올 수 없는 값은 setCurrentValues가 승급월을 바꿔 맞춘다)
  const grades = Array.from({ length: MAX_GRADE - MIN_GRADE + 1 }, (_, i) => MIN_GRADE + i)
  // 1정 반영으로 50을 넘는 등 목록 밖 값도 지금 값으로는 보여 준다
  if (!grades.includes(curGrade) && Number.isFinite(curGrade)) grades.push(curGrade)

  // 지금 값을 고르면 그 값이 나오는 1월 값을 찾아 넣는다. 올해 승급으로는 나올 수 없는 값이면 승급월을 '올해는 오르지 않음'으로.
  // 그때 띄우는 안내는 호봉·승급 달·1정 달과 묶어 둔다: 이 값들이 다른 경로로 바뀌면(처음부터, 공유 링크) 저절로 사라지고,
  // 경력만 고쳐서는 사라지지 않는다
  const [note, setNote] = useState<{ for: string; text: string } | null>(null)
  const keyOf = (x: SalaryInput) => `${x.grade}|${x.stepMonth}|${x.cert1Month}`
  const stepNote = note && note.for === keyOf(input) ? note.text : null
  const setCurrent = (target: { grade?: number; years?: number }) => {
    const r = setCurrentValues(input, cur, mode, target)
    if (r) {
      set(r.patch)
      if (r.stepCleared || !stepNote) setNote(
        r.stepCleared
          ? {
              for: keyOf({ ...input, ...r.patch }),
              text:
                'cert1Month' in r.patch && input.cert1Month !== null
                  ? '입력하신 지금 호봉·경력에 맞추려고 승급 달을 "올해는 오르지 않음"으로, 1정 반영 달을 "해당 없음"으로 바꿨습니다. 다르면 다시 고르세요'
                  : '입력하신 지금 호봉·경력에 맞추려고 "올해는 오르지 않음"으로 바꿨습니다(올해 임용 등). 다르면 다시 고르세요',
            }
          : null,
      )
    } else if (target.years !== undefined) set({ years: Math.max(0, input.years + (target.years - curYears)) })
  }
  const setStep = (m: number | null) => {
    const patch = reanchor(input, { stepMonth: m }, cur, mode)
    const next = { ...input, ...patch }
    // 지금 호봉·경력을 지킬 수 없는 승급 달(예: 지금 8호봉·0년인데 이미 승급했다고 고름)이면 바꾸지 않고 알린다
    const gradeKept = monthlyGrades(next)[cur] === curGrade
    if (!gradeKept || yearsFor(next, mode)[cur] !== curYears) {
      setNote({
        for: keyOf(input),
        text:
          m === null
            ? '지금 호봉·경력을 그대로 두고는 바꿀 수 없습니다. 호봉이나 경력을 먼저 고쳐 주세요'
            : !gradeKept && curGrade <= MIN_GRADE
              ? `지금 ${curGrade}호봉이면 올해 ${m}월에 승급했을 수 없습니다. 올해 임용됐다면 "올해는 오르지 않음"이 맞습니다`
              : `지금 ${gradeKept ? `경력 ${curYears}년` : `${curGrade}호봉`}과 ${m}월 승급이 맞지 않아 바꾸지 않았습니다. 호봉·경력을 먼저 확인해 주세요`,
      })
      return
    }
    set(patch)
  }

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
        hint={`급여명세서 맨 위나 나이스 인사기록에서 확인할 수 있습니다. 40호봉 다음은 근속가봉(월 ${won(baseSalary(yd, 41) - baseSalary(yd, 40))})이 최대 10회 붙습니다`}
        value={curGrade}
        onChange={(v) => setCurrent({ grade: v })}
        options={grades.map(gradeOpt)}
      />
      <Select<number>
        label="올해 호봉이 오르는(오른) 달"
        hint='해마다 정해진 달에 1호봉씩 오릅니다. 보통 3월에 발령받았다면 3월입니다. 올해 처음 임용됐다면 "올해는 오르지 않음"'
        value={input.stepMonth ?? 0}
        onChange={(v) => setStep(v === 0 ? null : v)}
        options={[{ value: 0, label: '올해는 오르지 않음' }, ...monthOptions().filter((o) => o.value >= 2)]}
      />
      {/* 자동으로 바꾼 값·막은 값 안내: 화면낭독기도 읽도록 status */}
      <p role="status" className={stepNote ? `${ds.notice.base} ${ds.notice.info} sm:col-span-2` : 'sr-only'}>
        {stepNote ?? ''}
      </p>
      <NumberInput
        label={`${label} 교육경력(재직년수)`}
        hint={
          <>
            정근수당·가산금 계산에 씁니다.{' '}
            <button type="button" className="inline-flex min-h-8 items-center font-medium text-accent underline underline-offset-4" onClick={() => setCurrent({ years: Math.max(0, curGrade - 8) })}>
              모르면 호봉으로 어림잡기
            </button>
          </>
        }
        value={curYears}
        min={0}
        max={45}
        suffix="년"
        onChange={(v) => setCurrent({ years: Math.round(v) })}
      />
      {input.teacherType === 'fixedTerm' || (isTeacher && curYears === 0) ? (
        <>
          <p className="text-body-sm text-ink-soft sm:col-span-2">
            {input.teacherType === 'fixedTerm'
              ? '기간제는 계약 기간만 계산합니다. 올해 근무 기간을 넣어 주세요.'
              : '올해 임용됐다면 발령일을 넣어 주세요. 발령 전 달의 급여·정근수당·명절휴가비가 빠집니다.'}
          </p>
          <WorkPeriodFields input={input} set={set} />
        </>
      ) : null}
      {isTeacher ? (
        <>
          <YesNo label="담임을 맡고 계신가요?" hint={`담임수당 월 ${man(al.homeroom)} 원`} value={input.homeroom} onChange={(v) => set({ homeroom: v })} />
          <YesNo label="부장(보직교사)을 맡고 계신가요?" hint={`보직교사수당 월 ${man(al.department_head)} 원`} value={input.departmentHead} onChange={(v) => set({ departmentHead: v })} />
        </>
      ) : (
        <p className="rounded-control bg-sunken p-3 text-body-sm text-ink-soft sm:col-span-2">
          {input.teacherType === 'vicePrincipal'
            ? `교감 직급보조비(월 ${man(al.vice_principal_position)} 원)가 자동으로 들어갑니다. 시간외근무수당은 교감 단가로 계산합니다.`
            : `교장 직급보조비(월 ${man(al.principal_position)} 원)와 관리업무수당(본봉의 ${rate(al.principal_management_rate)})이 자동으로 들어갑니다. 시간외근무수당은 없습니다.`}
        </p>
      )}
    </div>
  )
}
