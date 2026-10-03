/**
 * '실제 방식(참고)' 결과 고정 테스트.
 * 엑셀 정답지가 없는 계산 방식이라, 현재 결과를 스냅숏으로 고정해 둔다.
 * 규칙을 일부러 고쳤다면 `npx vitest run -u`로 스냅숏을 갱신하고, 바뀐 항목·달을 커밋 메시지에 적는다.
 * 의도하지 않은 변화(리팩터링 중 실수)는 이 테스트가 잡는다.
 */
import { describe, expect, it } from 'vitest'
import fixtures from '../src/verify/excel_fixtures.json'
import { calculateStandard } from '../src/calc/compat'
import { defaultInput } from '../src/calc/defaults'
import { PAY_ITEMS, DEDUCTION_ITEMS, type SalaryInput, type SalaryResult } from '../src/calc/types'
import { fromExcel, type ExcelInputs } from '../src/verify/excelAdapter'

function compact(r: SalaryResult) {
  const rows: Record<string, number[]> = {}
  for (const k of PAY_ITEMS) rows[k] = r.pay[k].months
  for (const k of DEDUCTION_ITEMS) rows[k] = r.deductions[k].months
  rows.net = r.netPay.months
  rows.grades = r.grades
  rows.years = r.years
  // 0만 있는 행은 생략해 스냅숏을 읽기 쉽게
  for (const k of Object.keys(rows)) if (rows[k].every((v) => v === 0)) delete rows[k]
  return rows
}

const base = defaultInput(2026)
const y = base.year
const EDGE: Array<[string, Partial<SalaryInput>]> = [
  ['기본값', {}],
  ['9월 임용 기간제', { teacherType: 'fixedTerm' as SalaryInput['teacherType'], workStart: `${y}-09-01`, prevH2Months: 0 }],
  ['3월 10일 임용', { workStart: `${y}-03-10`, prevH2Months: 0 }],
  ['8월 말 퇴직', { workEnd: `${y}-08-31` }],
  ['자녀 2명 공제가족 4명', { taxChildren: 2, taxDependents: 4 }],
  ['설 2월·추석 9월', { seolMonth: 2, chuseokMonth: 9 }],
]

describe('실제 방식 결과 고정', () => {
  for (const fx of fixtures as unknown as Array<{ id: string; inputs: ExcelInputs }>) {
    it(fx.id, () => {
      expect(compact(calculateStandard(fromExcel(fx.inputs)))).toMatchSnapshot()
    })
  }
  for (const [name, patch] of EDGE) {
    it(name, () => {
      expect(compact(calculateStandard({ ...base, ...patch }))).toMatchSnapshot()
    })
  }
})
