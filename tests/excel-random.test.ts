/**
 * 무작위 입력 240세트 엑셀 대조 (tools/random_samples.py 40 20261003 → R001~, 40 7 → Q001~, 40 99 edge → E001~,
 * 24 314 other → O001~(27행 기타·기타1·2 수당 포함), 30 2718 edge,dates → D001~(1일·2일·15일·말일 경계 날짜),
 * 30 1618 edge,other,dates → M001~, 24 9091 raise,other → P001~ · 30 4242 edge,raise,dates → U001~(집계표 F1 보수인상률 0~10%) / LibreOffice 재계산 → extract_fixtures.py).
 * 정답지(src/verify/excel_fixtures.json)가 다루지 않는 조합까지 1원 일치를 확인한다. 화면 검증에는 쓰지 않는 테스트 전용 자료.
 * 제외 18세트: 엑셀 소득세 칸이 #VALUE!·#N/A 오류인 경우(1년 평균 기준액이 간이세액표의 빈칸·범위 밖). 앱은 0원으로 계산하고 화면에 안내한다.
 * 이 대조로 찾은 엑셀 특이점: 33행 초과근무수당이 8월(설이 1월일 때)·11월(기여금 완료일 때) 빈칸이 되는 것.
 */
import { describe, expect, it } from 'vitest'
import fixtures from './fixtures/excel_random.json'
import { calculateCompat } from '../src/calc/compat'
import { fromExcel, ROW_MAP, type ExcelInputs } from '../src/verify/excelAdapter'

interface Fx {
  id: string
  inputs: ExcelInputs
  expected: Record<string, { months: number[]; total: number } | number | string>
}

describe('무작위 입력 엑셀 대조', () => {
  for (const fx of fixtures as unknown as Fx[]) {
    it(fx.id, () => {
      const r = calculateCompat(fromExcel(fx.inputs))
      const diffs: string[] = []
      for (const [name, get] of Object.entries(ROW_MAP)) {
        const exp = fx.expected[name] as { months: number[] }
        const got = get(r).months
        exp.months.forEach((v, i) => {
          if (Math.abs(v - got[i]) >= 0.5) diffs.push(`${name} ${i + 1}월: 엑셀 ${v} / 앱 ${got[i]}`)
        })
      }
      expect(r.grades).toEqual((fx.expected['호봉'] as { months: number[] }).months)
      expect(diffs).toEqual([])
      expect(r.averageNetPay).toBe(fx.expected['월평균실수령액'])
    })
  }
})
