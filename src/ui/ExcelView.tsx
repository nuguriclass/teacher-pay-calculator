import { useId, useState, type ReactNode } from 'react'
import { getYearData, gradeLabel, MAX_GRADE, MIN_GRADE, num, won, type SalaryInput, type TeacherType } from '../calc'
import { monthOptions, specialOptions } from './util'

type Set = (patch: Partial<SalaryInput>) => void
type Opt<T> = { value: T; label: string }

/**
 * 엑셀 ver19 급여명세서 위쪽 입력 칸(1~6행)을 같은 이름·같은 순서로 옮긴 화면.
 * 엑셀 표의 열(D·G·J·M·O)을 한 묶음씩 세로로 놓는다. 휴대폰에서는 묶음이 차례로 쌓인다.
 * 값은 모두 1월 1일 기준(엑셀과 같음). '쉽게' 화면과 같은 입력값을 쓴다.
 */

const fieldCls =
  'h-10 w-full min-w-0 rounded-md border border-line bg-surface px-2.5 text-[15px] text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/25'

function Cell({ label, htmlFor, note, children }: { label: string; htmlFor: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={htmlFor} className="text-[13px] font-medium leading-snug text-ink">
        {label}
      </label>
      {children}
      {note ? <p className="text-xs leading-snug text-ink-soft">{note}</p> : null}
    </div>
  )
}

function XSelect<T extends string | number>({ label, value, options, onChange, note }: { label: string; value: T; options: Opt<T>[]; onChange: (v: T) => void; note?: ReactNode }) {
  const id = useId()
  // 목록에 없는 값(쉽게 화면에서 직접 넣은 금액 등)도 지금 값으로 보여 준다
  const opts = options.some((o) => o.value === value) ? options : [...options, { value, label: typeof value === 'number' ? `${num(value)} (직접 입력)` : String(value) }]
  return (
    <Cell label={label} htmlFor={id} note={note}>
      <select
        id={id}
        className={fieldCls}
        value={String(value)}
        onChange={(e) => {
          const found = opts.find((o) => String(o.value) === e.target.value)
          if (found) onChange(found.value)
        }}
      >
        {opts.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </Cell>
  )
}

function XMoney({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const id = useId()
  return (
    <Cell label={label} htmlFor={id}>
      <span className="relative block">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          className={`${fieldCls} tabular pr-8 text-right`}
          value={value ? num(value) : ''}
          placeholder="0"
          onChange={(e) => {
            const v = Number(e.target.value.replace(/[^\d]/g, '') || 0)
            onChange(Math.min(v, 100000000))
          }}
        />
        <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-ink-soft">
          원
        </span>
      </span>
    </Cell>
  )
}

const wonLabel = (v: number) => (v === 0 ? '0원' : v % 10000 === 0 ? `${v / 10000}만원` : `${num(v)}원`)
const range = (from: number, to: number, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)
const yn = [
  { value: 1, label: 'Y' },
  { value: 0, label: 'N' },
]

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid min-w-0 grid-cols-2 content-start gap-3 sm:grid-cols-1">
      <legend className="col-span-2 mb-2 w-full border-b border-line pb-1.5 text-xs font-semibold tracking-wide text-ink-soft">{title}</legend>
      {children}
    </fieldset>
  )
}

function RaiseRate({ input, set }: { input: SalaryInput; set: Set }) {
  const id = useId()
  const official = getYearData(input.year).raise_rate
  const shown = Math.round((input.raiseRate ?? official) * 10000) / 100
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <Cell
      label="보수인상률"
      htmlFor={id}
      note={
        input.raiseRate === null ? (
          `${input.year}년 고시 ${shown}%`
        ) : (
          <>
            고시 {Math.round(official * 10000) / 100}%와 다름 ·{' '}
            <button type="button" className="font-medium text-accent underline underline-offset-2" onClick={() => set({ raiseRate: null })}>
              고시값으로
            </button>
          </>
        )
      }
    >
      <span className="relative block">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          className={`${fieldCls} tabular pr-7 text-right`}
          value={draft ?? String(shown)}
          onChange={(e) => {
            const t = e.target.value.replace(/[^\d.]/g, '')
            setDraft(t)
            const v = Number(t)
            if (t !== '' && Number.isFinite(v) && v >= 0 && v <= 20) {
              const r = Math.round(v * 100) / 10000
              set({ raiseRate: r === official ? null : r })
            }
          }}
          onBlur={() => setDraft(null)}
        />
        <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-ink-soft">
          %
        </span>
      </span>
    </Cell>
  )
}

export function ExcelInputs({ input, set }: { input: SalaryInput; set: Set }) {
  const yd = getYearData(input.year)
  const year = input.year
  const isTeacher = input.teacherType === 'regular' || input.teacherType === 'fixedTerm'
  const startId = useId()
  const endId = useId()
  const dateErr =
    input.workStart > input.workEnd
      ? '끝 날짜가 시작 날짜보다 빠릅니다'
      : input.workStart < `${year}-01-01` || input.workEnd > `${year}-12-31`
        ? `${year}년 안의 날짜로 넣어 주세요`
        : null

  const grades = range(MIN_GRADE, MAX_GRADE).map((g) => ({ value: g, label: gradeLabel(g) }))
  const months = (none: string) => monthOptions(none).filter((o) => o.value !== 1)

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <XSelect<TeacherType>
          label="교원의 종류"
          value={input.teacherType}
          onChange={(v) =>
            set({
              teacherType: v,
              ...(v === 'fixedTerm' || input.teacherType === 'fixedTerm' ? { pensionDone: false } : {}),
              ...(v === 'vicePrincipal' || v === 'principal' ? { homeroom: false, departmentHead: false } : {}),
            })
          }
          options={[
            { value: 'regular', label: '정교사' },
            { value: 'fixedTerm', label: '기간제교사' },
            { value: 'vicePrincipal', label: '교감' },
            { value: 'principal', label: '교장' },
          ]}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[13px] font-medium text-ink" id={`${startId}-l`}>
            근무기간(시작~끝)
          </span>
          <div className="flex items-center gap-2" role="group" aria-labelledby={`${startId}-l`}>
            <input id={startId} aria-label="근무 시작일" type="date" min={`${year}-01-01`} max={`${year}-12-31`} className={fieldCls} value={input.workStart} onChange={(e) => e.target.value && set({ workStart: e.target.value })} />
            <span aria-hidden="true" className="text-ink-soft">
              ~
            </span>
            <input id={endId} aria-label="근무 종료일" type="date" min={`${year}-01-01`} max={`${year}-12-31`} className={fieldCls} value={input.workEnd} onChange={(e) => e.target.value && set({ workEnd: e.target.value })} />
          </div>
          {dateErr ? (
            <p role="alert" className="text-xs font-medium text-bad">
              {dateErr}
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-5">
        <Group title="호봉·경력">
          <XSelect<number> label="1월 1일 기준 본인 호봉은?" value={input.grade} options={grades} onChange={(v) => set({ grade: v })} />
          <XSelect<number> label="1월 1일 기준 재직 년수는?" value={input.years} options={range(0, 40).map((n) => ({ value: n, label: `${n}년` }))} onChange={(v) => set({ years: v })} />
          <XSelect<number> label="호봉 승급월은?(1월 승급 생략)" value={input.stepMonth ?? 0} options={months('해당없음')} onChange={(v) => set({ stepMonth: v === 0 ? null : v })} />
          <XSelect<number>
            label="전년 7월~12월 월급받은 개월?"
            value={input.prevH2Months ?? -1}
            options={[...range(0, 6).map((n) => ({ value: n, label: `${n}개월` })), { value: -1, label: '해당없음' }]}
            onChange={(v) => set({ prevH2Months: v < 0 ? null : v })}
            note="15일 이상 근무한 달만 1개월"
          />
        </Group>

        <Group title="성과상여금·연구비">
          <XSelect<string>
            label="성과급 등급?"
            value={input.bonusGrade ?? 'none'}
            options={[
              { value: 'S', label: 'S' },
              { value: 'A', label: 'A' },
              { value: 'B', label: 'B' },
              { value: 'none', label: '해당없음' },
            ]}
            onChange={(v) => set({ bonusGrade: v === 'none' ? null : (v as 'S' | 'A' | 'B') })}
          />
          <XSelect<number> label="성과 지급월?" value={input.bonusMonth ?? 0} options={monthOptions('해당없음')} onChange={(v) => set({ bonusMonth: v === 0 ? null : v })} />
          <XSelect<number> label="성과급개월수?" value={input.bonusMonths} options={range(1, 12).map((n) => ({ value: n, label: `${n}개월` }))} onChange={(v) => set({ bonusMonths: v })} />
          <XSelect<number>
            label="교원연구비?"
            value={input.researchAllowance}
            options={[0, ...range(50000, 125000, 5000)].map((v) => ({ value: v, label: wonLabel(v) }))}
            onChange={(v) => set({ researchAllowance: v })}
            note={`재직 5년 미만은 자동 ${won(yd.allowances.research_under_5_years)}`}
          />
        </Group>

        <Group title="명절·수당">
          <XSelect<number> label="설날은?" value={input.seolMonth} options={[1, 2].map((m) => ({ value: m, label: `${m}월` }))} onChange={(v) => set({ seolMonth: v })} />
          <XSelect<number> label="추석은?" value={input.chuseokMonth} options={[9, 10].map((m) => ({ value: m, label: `${m}월` }))} onChange={(v) => set({ chuseokMonth: v })} />
          <XSelect<number> label="보전및직책?" value={input.positionSupplement} options={range(0, 20000, 5000).map((v) => ({ value: v, label: wonLabel(v) }))} onChange={(v) => set({ positionSupplement: v })} />
          <XSelect<number> label="정액급식비?" value={input.mealAllowance} options={[0, ...range(140000, 210000, 10000)].map((v) => ({ value: v, label: wonLabel(v) }))} onChange={(v) => set({ mealAllowance: v })} />
        </Group>

        <Group title="맡은 일·연금">
          {isTeacher ? (
            <>
              <XSelect<number> label="담임여부?" value={input.homeroom ? 1 : 0} options={yn} onChange={(v) => set({ homeroom: v === 1 })} />
              <XSelect<number> label="부장여부?" value={input.departmentHead ? 1 : 0} options={yn} onChange={(v) => set({ departmentHead: v === 1 })} />
            </>
          ) : null}
          <XSelect<number> label="원로교사?" value={input.seniorTeacher ? 1 : 0} options={yn} onChange={(v) => set({ seniorTeacher: v === 1 })} />
          <XSelect<number>
            label={input.teacherType === 'fixedTerm' ? '국민연금 안 냄?' : '기여금 완료?'}
            value={input.pensionDone ? 1 : 0}
            options={yn}
            onChange={(v) => set({ pensionDone: v === 1 })}
            note={input.teacherType === 'fixedTerm' ? '국민연금을 내지 않으면 Y' : undefined}
          />
        </Group>

        <Group title="가족·그 밖에">
          <XSelect<number> label="가족수당?" value={input.familyAllowance} options={[0, ...range(20000, 200000, 10000)].map((v) => ({ value: v, label: wonLabel(v) }))} onChange={(v) => set({ familyAllowance: v })} />
          <RaiseRate input={input} set={set} />
          <XSelect<number> label="1정후 호봉반영" value={input.cert1Month ?? 0} options={months('해당없음')} onChange={(v) => set({ cert1Month: v === 0 ? null : v })} />
          <XSelect<number>
            label="소득세징수율"
            value={input.taxRate}
            options={yd.income_tax.collection_rate_options.map((r) => ({ value: r, label: `${Math.round(r * 100)}%` }))}
            onChange={(v) => set({ taxRate: v })}
          />
        </Group>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-4 border-t border-line pt-5 sm:gap-x-5 lg:grid-cols-4">
        <XSelect label="특수업무수당" value={input.specialAllowance} options={specialOptions(yd)} onChange={(v) => set({ specialAllowance: v })} />
        <XSelect<number> label="소득세 공제대상 가족 수(본인 포함)" value={input.taxDependents} options={range(1, 11).map((n) => ({ value: n, label: `${n}명` }))} onChange={(v) => set({ taxDependents: v })} />
        <XMoney label="기타1 수당(매월)" value={input.otherAllowance1} onChange={(v) => set({ otherAllowance1: v })} />
        <XMoney label="기타2 수당(매월)" value={input.otherAllowance2} onChange={(v) => set({ otherAllowance2: v })} />
        <XMoney label="교직원공제회비" value={input.deductMutual} onChange={(v) => set({ deductMutual: v })} />
        <XMoney label="급식비" value={input.deductSchoolMeal} onChange={(v) => set({ deductSchoolMeal: v })} />
        <XMoney label="상조회비" value={input.deductClub} onChange={(v) => set({ deductClub: v })} />
        <XMoney label="기타 공제(장학금 등)" value={input.deductOther} onChange={(v) => set({ deductOther: v })} />
      </div>

      <details className="rounded-lg border border-line px-4">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-ink">엑셀에 없는 항목 (실제 방식 소득세용)</summary>
        <div className="grid grid-cols-2 gap-4 pb-4 lg:grid-cols-4">
          <XSelect<number> label="8세 이상 20세 이하 자녀 수" value={input.taxChildren} options={range(0, 10).map((n) => ({ value: n, label: `${n}명` }))} onChange={(v) => set({ taxChildren: v })} />
          <XSelect<number> label="6세 이하 자녀 수" value={input.childcareChildren} options={range(0, 10).map((n) => ({ value: n, label: `${n}명` }))} onChange={(v) => set({ childcareChildren: v })} />
        </div>
      </details>
    </div>
  )
}

/** 12개월 표 안의 입력 줄 (엑셀 30행 전월출근일수·32행 전월초과근무시간·27행 기타) */
export function MonthInputRows({ input, set, selected }: { input: SalaryInput; set: Set; selected: number }) {
  const upd = (key: 'attendance' | 'overtimeHours' | 'otherPay', i: number, v: number) => {
    const next = [...input[key]]
    next[i] = v
    set({ [key]: next } as Partial<SalaryInput>)
  }
  const cellCls = (i: number) => `px-1 py-1 ${i === selected ? 'bg-accent-soft' : ''}`
  const sel = 'h-8 w-full min-w-[3.25rem] rounded border border-line bg-surface px-1 text-right text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/25'
  const rows: { key: 'attendance' | 'overtimeHours'; label: string; max: number; unit: string }[] =
    input.teacherType === 'principal'
      ? []
      : [
          { key: 'attendance', label: '전월출근일수', max: 15, unit: '일' },
          { key: 'overtimeHours', label: '전월초과근무시간', max: 114, unit: '시간' },
        ]
  return (
    <>
      {rows.map((row) => (
        <tr key={row.key} className="border-t border-line bg-accent-soft/60">
          <th scope="row" className="sticky-col whitespace-nowrap bg-surface px-3 py-1 text-left font-medium text-ink">
            {row.label}
          </th>
          {input[row.key].map((v, i) => (
            <td key={i} className={cellCls(i)}>
              {i === 0 ? null : (
                <select aria-label={`${i + 1}월 급여의 ${row.label}`} className={sel} value={v} onChange={(e) => upd(row.key, i, Number(e.target.value))}>
                  {[...range(0, row.max), ...(v > row.max ? [v] : [])].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              )}
            </td>
          ))}
          <td className="px-3 py-1 text-right text-xs text-ink-soft">{row.unit}</td>
        </tr>
      ))}
      <tr className="border-t border-line bg-accent-soft/60">
        <th scope="row" className="sticky-col whitespace-nowrap bg-surface px-3 py-1 text-left font-medium text-ink">
          기타 (달마다)
        </th>
        {input.otherPay.map((v, i) => (
          <td key={i} className={cellCls(i)}>
            <input
              aria-label={`${i + 1}월 기타 지급`}
              type="text"
              inputMode="numeric"
              className={`${sel} tabular`}
              value={v ? num(v) : ''}
              placeholder="0"
              onChange={(e) => upd('otherPay', i, Math.min(Number(e.target.value.replace(/[^\d]/g, '') || 0), 100000000))}
            />
          </td>
        ))}
        <td className="px-3 py-1 text-right text-xs text-ink-soft">원</td>
      </tr>
    </>
  )
}
