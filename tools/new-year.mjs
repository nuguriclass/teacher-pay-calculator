// 사용법: node tools/new-year.mjs 2027 0.035
// 2026.json(또는 전년 파일)을 복사해 새해 데이터 뼈대를 만든다. 결과는 반드시 고시 원문과 대조할 것 (tools/new-year.md)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..') // 어느 폴더에서 실행해도 같은 곳을 본다

const year = Number(process.argv[2])
const unitOf = (d, g) => (d.salary_table[String(g)][`base_${d.year}`] * 0.55 * 1.5) / 209

// 본봉을 고시 값으로 바꾼 뒤: node tools/new-year.mjs 2027 --overtime → 초과근무 단가만 다시 계산
if (process.argv[3] === '--overtime') {
  const p = join(ROOT, 'src/data', `${year}.json`)
  const d = JSON.parse(readFileSync(p, 'utf8'))
  d.overtime.unit_rate = Object.fromEntries(Object.entries(d.overtime.reference_grade).map(([k, g]) => [k, Math.round(unitOf(d, g) * 1e6) / 1e6]))
  writeFileSync(p, JSON.stringify(d, null, 1) + '\n')
  console.log(`${p} 초과근무 단가를 다시 계산했습니다:`, d.overtime.unit_rate)
  process.exit(0)
}

const rate = Number(process.argv[3])
if (!year || !Number.isFinite(rate)) {
  console.error('사용법: node tools/new-year.mjs <연도> <인상률 예: 0.035>   |   node tools/new-year.mjs <연도> --overtime')
  process.exit(1)
}
if (rate < 0 || rate > 0.2) {
  console.error(`인상률은 소수로 넣습니다 (3.5% → 0.035). 받은 값: ${rate}`)
  process.exit(1)
}
const prevPath = join(ROOT, 'src/data', `${year - 1}.json`)
const outPath = join(ROOT, 'src/data', `${year}.json`)
if (!existsSync(prevPath)) throw new Error(`${prevPath} 가 없습니다`)
if (existsSync(outPath)) throw new Error(`${outPath} 가 이미 있습니다`)
const d = JSON.parse(readFileSync(prevPath, 'utf8'))

const round100 = (x) => Math.round(x / 100) * 100
const grades = Object.keys(d.salary_table).map(Number).sort((a, b) => a - b)
const prevKey = `base_${year - 1}`
const addon = d.salary_table['41'][prevKey] - d.salary_table['40'][prevKey] // 근속가봉
const newAddon = round100(addon * (1 + rate))
for (const g of grades) {
  const row = d.salary_table[String(g)]
  delete row[`base_${year - 3}`]
  row[`base_${year}`] = g <= 40 ? round100(row[prevKey] * (1 + rate)) : 0
}
for (const g of grades.filter((g) => g > 40)) d.salary_table[String(g)][`base_${year}`] = d.salary_table['40'][`base_${year}`] + newAddon * (g - 40)

// 초과근무 단가: 기준호봉 본봉 × 55% ÷ 209 × 150%
const ref = d.overtime.reference_grade // { vice_principal: 25, grade_30_plus: 23, grade_20_29: 21, grade_le_19: 18 }
d.year = year
d.overtime.unit_rate = Object.fromEntries(Object.entries(ref).map(([k, g]) => [k, Math.round(unitOf(d, g) * 1e6) / 1e6]))
// 엑셀 원본 대조용 참고 표는 새해에 맞지 않으므로 지운다 (계산은 unit_rate만 쓴다)
delete d.overtime.table_by_hours
delete d.overtime.fixed_10h

// 성과급: 올해 표 금액을 전년 금액으로 옮긴다 (확정 지급액으로 교체 필요)
for (const k of ['regular_teacher', 'fixed_term', 'vice_principal', 'principal']) {
  const t = d.performance_bonus[k]
  t.prev_year = { S: t.S, A: t.A, B: t.B }
}
// 자녀 차감: 전년 마지막(가장 최근) 개정값을 1월부터 적용
const cd = d.income_tax.child_deduction
cd.periods = [{ ...cd.periods[cd.periods.length - 1], from_month: 1 }]

// 국민연금 상·하한: 전년 12월 값으로 1~12월을 채운다 (매년 7월 바뀌므로 7~12월은 새 고시값으로 교체)
const np = d.official.national_pension
np.income_cap_by_month = Array(12).fill(np.income_cap_by_month[11])
np.income_floor_by_month = Array(12).fill(np.income_floor_by_month[11])

// 달력: 2월 일수는 계산, 설·추석 달은 아래 표 (없는 해는 확인 필요 목록에 남는다)
// 설날·추석날 (음력 1/1, 8/15). 명절휴가비 기준일. 반드시 달력으로 한 번 더 확인 (_needs_review에 남겨 둔다)
const LUNAR = {
  2027: ['2027-02-07', '2027-09-15'], // 한국 설날은 한국 시각 기준이라 중국 춘절(2/6)과 하루 다를 수 있다
  2028: ['2028-01-27', '2028-10-03'],
  2029: ['2029-02-13', '2029-09-22'],
  2030: ['2030-02-03', '2030-09-12'],
}
d.calendar.days_in_month = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(year, i + 1, 0)).getUTCDate())
if (LUNAR[year]) {
  const [seol, chuseok] = LUNAR[year]
  d.calendar.seol_month = Number(seol.slice(5, 7))
  d.calendar.chuseok_month = Number(chuseok.slice(5, 7))
  d.official.holiday_dates = { seol, chuseok }
  d.official.sources.holiday_dates = `${year}년 설날 ${seol}, 추석 ${chuseok} (tools/new-year.mjs 표 — 달력으로 확인)`
} else delete d.official.holiday_dates

// 사람이 고시 원문으로 바꿔야 하는 값. 이 목록이 비어 있지 않으면 `npm run verify`가 실패해 배포되지 않는다.
// 하나씩 바꾸고 목록에서 지운다. (tools/new-year.md 2단계 표)
d._needs_review = [
  'salary_table: 본봉이 일괄 인상률 가계산 (저연차 추가 인상 미반영) → 공무원보수규정 별표 11. 바꾼 뒤 `node tools/new-year.mjs <연도> --overtime`으로 초과근무 단가 재계산',
  'pension_table.rows: 전년 기여금표 그대로 → 공무원연금공단',
  'performance_bonus: S·A·B 금액 → 교육청 공문 (prev_year는 전년 표 금액으로 옮겨 둠)',
  'allowances·official.standard_amounts·official.family_allowance: 수당 금액 → 공무원수당 등에 관한 규정',
  'insurance: 건강보험료율·장기요양 → 보건복지부',
  'official.national_pension: 요율·7월 이후 상하한 → 국민연금공단',
  'income_tax.simplified_table·child_deduction: 간이세액표 → 국세청',
  `calendar·official.holiday_dates: 설·추석 날짜 확인${LUNAR[year] ? ` (스크립트 값 ${LUNAR[year].join(', ')})` : ' (스크립트 표에 없음 — 직접 입력)'}`,
]

d.year = year
d.raise_rate = rate
d.extracted_at = new Date().toISOString().slice(0, 10)
d.source = `${year - 1}.json에서 tools/new-year.mjs로 만든 가계산 뼈대 — 고시 원문 대조 전`
d.notes = [`${year}년 본봉은 전년 × (1+${rate}) 가계산. 인사혁신처 고시 원문으로 바꿀 것`]
writeFileSync(outPath, JSON.stringify(d, null, 1) + '\n')
console.log(`${outPath} 생성. 앱은 바로 ${year}년을 기본 연도로 씁니다.`)
console.log(`확인 필요 ${d._needs_review.length}개(_needs_review)를 고시 값으로 바꾸고 목록에서 지워야 npm run verify가 통과합니다.`)
