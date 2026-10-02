// 사용법: node tools/new-year.mjs 2027 0.035
// 2026.json(또는 전년 파일)을 복사해 새해 데이터 뼈대를 만든다. 결과는 반드시 고시 원문과 대조할 것 (tools/new-year.md)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const year = Number(process.argv[2])
const rate = Number(process.argv[3])
if (!year || !Number.isFinite(rate)) {
  console.error('사용법: node tools/new-year.mjs <연도> <인상률 예: 0.035>')
  process.exit(1)
}
const prevPath = `src/data/${year - 1}.json`
const outPath = `src/data/${year}.json`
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
const unit = (g) => (d.salary_table[String(g)][`base_${year}`] * 0.55 * 1.5) / 209
d.overtime.unit_rate = { vice_principal: unit(25), grade_30_plus: unit(23), grade_20_29: unit(21), grade_le_19: unit(18) }

// 성과급: 올해 표 금액을 전년 금액으로 옮긴다 (확정 지급액으로 교체 필요)
for (const k of ['regular_teacher', 'fixed_term', 'vice_principal', 'principal']) {
  const t = d.performance_bonus[k]
  t.prev_year = { S: t.S, A: t.A, B: t.B }
}
d.year = year
d.raise_rate = rate
d.extracted_at = new Date().toISOString().slice(0, 10)
d.source = `${year - 1}.json에서 tools/new-year.mjs로 만든 가계산 뼈대 — 고시 원문 대조 전`
d.notes = [`${year}년 본봉은 전년 × (1+${rate}) 가계산. 인사혁신처 고시 원문으로 바꿀 것`, '연금 기여금표·간이세액표·보험료율·명절 달은 그대로 복사됨 — 확인 필요']
writeFileSync(outPath, JSON.stringify(d, null, 1))
console.log(`${outPath} 생성. tools/new-year.md 2단계 표를 따라 고시 값으로 바꾸세요.`)
