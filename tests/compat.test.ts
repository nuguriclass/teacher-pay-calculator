/**
 * 엑셀 ver19 1원 일치 테스트.
 * 정답지: src/verify/excel_fixtures.json (엑셀 파일에 입력 36세트를 넣고 LibreOffice로 재계산한 값. 다시 만들기: tools/make_samples.py → recalc → tools/extract_fixtures.py)
 */
import { describe, expect, it } from 'vitest'
import fixtures from '../src/verify/excel_fixtures.json'
import { calculateCompat } from '../src/calc/compat'
import { fromExcel, ROW_MAP, type ExcelInputs } from '../src/verify/excelAdapter'

interface Fixture {
  id: string
  name: string
  inputs: ExcelInputs
  expected: Record<string, { months: number[]; total: number } | number | string>
}

const TOL = 0.5 // 1원 단위 일치

describe.each(fixtures as unknown as Fixture[])('$id $name', (fx) => {
  const r = calculateCompat(fromExcel(fx.inputs))

  it('호봉·년수·근무일수가 엑셀과 같다', () => {
    const e = fx.expected as Record<string, { months: number[] }>
    expect(r.grades).toEqual(e['호봉'].months)
    expect(r.years).toEqual(e['년수'].months)
    expect(r.workDays).toEqual(e['근무일수'].months)
  })

  for (const [name, get] of Object.entries(ROW_MAP)) {
    it(`${name} 월별 금액이 엑셀과 1원 단위로 같다`, () => {
      const exp = fx.expected[name] as { months: number[]; total: number }
      const got = get(r)
      const diffs = exp.months
        .map((v, i) => ({ month: i + 1, excel: v, app: got.months[i] }))
        .filter((x) => Math.abs(x.excel - x.app) >= TOL)
      expect(diffs).toEqual([])
    })
  }

  it('월평균 실수령액이 엑셀과 같다', () => {
    expect(r.averageNetPay).toBe(fx.expected['월평균실수령액'])
  })
})
