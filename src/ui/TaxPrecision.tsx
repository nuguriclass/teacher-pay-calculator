import { useId, useState } from 'react'
import { DEDUCTION_ITEMS, SETTLEMENT_ITEMS, patchMonths, type MonthlyOverride, type SalaryInput } from '../calc'
import { Select, YesNo } from './fields'
import { ds } from './ds'
import { Button } from './layout'

const deductionNames: Record<(typeof DEDUCTION_ITEMS)[number], string> = {
  incomeTax: '소득세 고지액', localTax: '지방소득세 고지액', pension: '연금·기여금 고지액', health: '건강보험 고지액', longTermCare: '장기요양 고지액', employment: '고용보험 고지액',
  deductMutual: '교직원공제회비', deductSchoolMeal: '학교 급식비', deductClub: '상조회비', deductOther: '기타 공제',
  incomeTaxAdjustment: '소득세 정산', localTaxAdjustment: '지방소득세 정산', pensionAdjustment: '연금 정산', healthAdjustment: '건강보험 정산', longTermCareAdjustment: '장기요양 정산', otherAdjustment: '기타 정산·반납금',
}

/** 미입력과 0원, 환급 음수를 구별한다. 입력 도중의 '-'도 유지 */
function OptionalAmount({ label, value, onChange, signed = false }: { label: string; value?: number | null; onChange: (v: number | undefined) => void; signed?: boolean }) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  return <div className="flex min-w-0 flex-col gap-1.5">
    <label htmlFor={id} className={ds.label}>{label}</label>
    <input id={id} type="text" inputMode={signed ? 'text' : 'numeric'} className={`${ds.control} tabular`} placeholder="자동 / 공통값" value={draft ?? (value == null ? '' : String(value))}
      onFocus={() => setDraft(value == null ? '' : String(value))}
      onChange={e => setDraft(e.target.value.replace(signed ? /[^\d-]/g : /[^\d]/g, ''))}
      onBlur={e => {
        const raw = e.target.value.trim()
        if (raw === '') onChange(undefined)
        else if (/^-?\d+$/.test(raw)) onChange(Math.max(signed ? -100000000 : 0, Math.min(100000000, Number(raw))))
        setDraft(null)
      }} />
  </div>
}

export function TaxPrecision({ input, set }: { input: SalaryInput; set: (p: Partial<SalaryInput>) => void }) {
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(0)
  const m = input.monthlyOverrides?.[from] ?? {}
  const update = (patch: MonthlyOverride) => set({ monthlyOverrides: patchMonths(input, from, to, patch) })
  const months = Array.from({ length: 12 }, (_, i) => ({ value: i, label: `${i + 1}월` }))
  const changed = input.monthlyOverrides?.flatMap((x, i) => Object.keys(x).length ? [`${i + 1}월`] : []) ?? []
  return <details className="sm:col-span-2 min-w-0 rounded-panel border border-line p-4">
    <summary className="cursor-pointer text-body-sm font-semibold text-ink">월별 가족·고지액·정산 설정{changed.length ? ` (${changed.join('·')})` : ''}</summary>
    <div className="mt-4 space-y-5">
      <p className={ds.hint}>미입력은 자동 계산 또는 위 공통값을 사용합니다. 0은 확정 0원입니다. 입력값은 이 기기에 저장되며 조건 공유 링크에도 포함됩니다. 나이스 기본방식은 이달까지 반영된 상여누계의 1/12을 정기 과세급여에 더합니다.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="상여 세금 계산 방식" value={input.bonusTaxMethod ?? 'neis'} options={[{ value: 'neis', label: '나이스: 기지급 상여누계 / 12 (기본)' }, { value: 'payment', label: '상여 지급월에 원천징수' }, { value: 'monthly', label: '연간 확정 상여 / 12' }]} onChange={v => set({ bonusTaxMethod: v as SalaryInput['bonusTaxMethod'] })} />
        {(input.bonusTaxMethod ?? 'neis') === 'neis' ? <YesNo label="성과급을 월말에 따로 받나요?" hint="월말 별도 지급이면 정기급여 세금에는 다음 달부터 반영합니다" value={input.performanceTaxNextMonth ?? false} onChange={v => set({ performanceTaxNextMonth: v })} /> : null}
        {input.bonusTaxMethod === 'monthly' ? <OptionalAmount label="연간 과세상여 기준액 (원)" value={input.annualTaxableBonus} onChange={v => set({ annualTaxableBonus: v ?? null })} /> : null}
        <OptionalAmount label="고지 연금 기준소득월액 (원)" value={input.pensionMonthlyIncome} onChange={v => set({ pensionMonthlyIncome: v ?? null })} />
        <OptionalAmount label="고지 건강보험 보수월액 (원)" value={input.healthMonthlyWage} onChange={v => set({ healthMonthlyWage: v ?? null })} />
      </div>
      <p className={ds.hint}>매월 분할은 금액·지급대상기간이 미리 정해진 연간 상여를 12개월로 나누어 징수하는 학교에서 선택하세요. 기준액이 비어 있으면 계산된 연간 정근수당·명절휴가비·성과급 합계를 사용합니다. 지급총액은 바뀌지 않습니다. 개인 고지액은 아래 월별 칸에 입력하면 기준액보다 우선합니다.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="수정 시작월" value={from} options={months} onChange={v => { setFrom(v); setTo(Math.max(v, to)) }} />
        <Select label="수정 마지막월" value={to} options={months.filter(x => x.value >= from)} onChange={setTo} />
      </div>
      <p className="text-body-sm font-medium text-ink">아래에는 {from + 1}월 값을 표시합니다. 값을 고치면 {from + 1}월{to > from ? `부터 ${to + 1}월까지` : '에'} 적용합니다.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {(input.bonusTaxMethod ?? 'neis') === 'neis' ? <OptionalAmount key={`bonus-${from}`} label="이달 반영 상여누계 (학교 확인액, 원)" value={m.neisBonusCumulative} onChange={v => update({ neisBonusCumulative: v })} /> : null}
        <OptionalAmount key={`family-${from}`} label="가족수당 실제 지급액 (소급 포함, 원)" value={m.familyAllowance} onChange={v => update({ familyAllowance: v })} />
        <Select label="이 기간 소득세 공제가족 (본인 포함)" value={m.taxDependents ?? 0} options={[{ value: 0, label: `공통값 (${input.taxDependents}명)` }, ...Array.from({ length: 20 }, (_, i) => ({ value: i + 1, label: `${i + 1}명` }))]} onChange={v => update({ taxDependents: v || undefined })} />
        {(['taxChildren', 'childcareChildren'] as const).map(k => <Select key={k} label={k === 'taxChildren' ? '이 기간 8~20세 공제대상 자녀' : '이 기간 6세 이하 보육자녀'} value={m[k] ?? -1} options={[{ value: -1, label: `공통값 (${input[k]}명)` }, ...Array.from({ length: 11 }, (_, i) => ({ value: i, label: `${i}명` }))]} onChange={v => update({ [k]: v < 0 ? undefined : v })} />)}
        <Select label="이 기간 소득세 징수율" value={m.taxRate ?? 0} options={[{ value: 0, label: `공통값 (${input.taxRate * 100}%)` }, ...[0.8, 1, 1.2].map(v => ({ value: v, label: `${v * 100}%` }))]} onChange={v => update({ taxRate: v || undefined })} />
      </div>
      <p className={ds.hint}>배우자 가족수당과 소득세 공제가족은 별개입니다. 배우자는 연 소득금액 100만원 이하(근로소득만 있으면 총급여 500만원 이하) 등 기본공제 요건을 확인하세요. 징수율 변경은 학교에 신청한 달부터 연말까지 입력하세요.</p>
      <p className={ds.hint}>상여누계는 학교 세금내역에서 확인한 금액만 입력하세요. 별도 지급 상여까지 포함한 누계로 대체하며 뒤 달에도 이어집니다. 이후 계산된 상여는 누계에 추가합니다. 명세서 세금에서 역산한 금액으로 공제요건을 판단하지 않습니다.</p>
      <h4 className={ds.eyebrow}>월별 고지액과 개인 공제 (원)</h4>
      <div className="grid gap-4 sm:grid-cols-2">
        {DEDUCTION_ITEMS.filter(k => !(SETTLEMENT_ITEMS as readonly string[]).includes(k)).map(k => <OptionalAmount key={`${k}-${from}`} label={deductionNames[k]} value={m[k]} onChange={v => update({ [k]: v })} />)}
      </div>
      <p className={ds.hint}>소득세 고지액을 입력하면 자동 예상세액을 대신 사용합니다. 지방세가 비어 있으면 해당 소득세의 10%를 계산합니다. 건강보험 고지액 입력 시 장기요양도 다시 계산하며, 장기요양 고지액이 있으면 그 금액을 사용합니다.</p>
      <h4 className={ds.eyebrow}>추징과 환급 (원)</h4>
      <p className={ds.hint}>추가 공제는 양수, 환급은 음수로 입력하세요. 예: 건강보험 환급 2만원은 -20000. 소득세 연말정산은 정기 소득세와 별도이며 지방세 정산도 각각 입력합니다.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {SETTLEMENT_ITEMS.map(k => <OptionalAmount key={`${k}-${from}`} signed label={deductionNames[k]} value={m[k]} onChange={v => update({ [k]: v })} />)}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => set({ monthlyOverrides: Array.from({ length: 12 }, (_, i) => ({ ...(i >= from && i <= to ? m : input.monthlyOverrides?.[i]) })) })}>시작월 설정을 선택 기간에 복사</Button>
        <Button onClick={() => set({ monthlyOverrides: Array.from({ length: 12 }, (_, i) => i >= from && i <= to ? {} : { ...input.monthlyOverrides?.[i] }) })}>선택 기간의 월별 설정 지우기</Button>
      </div>
    </div>
  </details>
}
