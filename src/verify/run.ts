/**
 * 브라우저 안에서 엑셀 정답지 30세트를 다시 계산해 일치 여부를 보여준다.
 * (tests/compat.test.ts 와 같은 비교를 화면용으로)
 */
import fixtures from './excel_fixtures.json'
import { calculateCompat } from '../calc/compat'
import { fromExcel, ROW_MAP, type ExcelInputs } from './excelAdapter'

export interface CaseResult {
  id: string
  name: string
  checked: number
  matched: number
  mismatches: { item: string; month: number; excel: number; app: number }[]
  excelNetTotal: number
  appNetTotal: number
}

interface Fixture {
  id: string
  name: string
  inputs: ExcelInputs
  expected: Record<string, { months: number[]; total: number } | number | string>
}

export function runVerification(): CaseResult[] {
  return (fixtures as unknown as Fixture[]).map((fx) => {
    const r = calculateCompat(fromExcel(fx.inputs))
    let checked = 0
    let matched = 0
    const mismatches: CaseResult['mismatches'] = []
    for (const [item, get] of Object.entries(ROW_MAP)) {
      const exp = fx.expected[item] as { months: number[] }
      const got = get(r).months
      exp.months.forEach((v, i) => {
        checked++
        if (Math.abs(v - got[i]) < 0.5) matched++
        else mismatches.push({ item, month: i + 1, excel: v, app: got[i] })
      })
    }
    const net = fx.expected['실수령액'] as { total: number }
    return { id: fx.id, name: fx.name.replace(/^S\d+\s*/, ''), checked, matched, mismatches, excelNetTotal: net.total, appNetTotal: r.netPay.total }
  })
}
