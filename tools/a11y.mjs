// 접근성 점검 (axe-core): npm i -D playwright axe-core 후, 빌드·미리보기를 띄우고 node tools/a11y.mjs
// 입력 화면 2종(쉽게·엑셀처럼) × 밝은·어두운 화면 × 탭 4개를 모두 검사한다
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
let total = 0
for (const [scheme, view] of [['light', 'easy'], ['dark', 'easy'], ['light', 'excel'], ['dark', 'excel']]) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: 'ko-KR' })
  await p.addInitScript((v) => { try { localStorage.setItem('teacher-pay:view', v) } catch { /* 저장 불가 */ } }, view)
  await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' })
  await p.addScriptTag({ content: axe })
  for (const tab of ['입력', '한눈에', '명세서', '더보기']) {
    await p.getByRole('tab', { name: tab, exact: true }).click()
    await p.waitForTimeout(500)
    await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
    // 펼치는 도우미·검증 결과까지 연 상태로 검사
    for (const name of [/가족 구성으로 계산하기/, /달마다 다른 기타 지급/, /지금 확인하기/]) {
      const btn = p.getByRole('button', { name }).first()
      if (await btn.count()) await btn.click()
    }
    if (tab === '더보기') await p.getByText(/개 중 .*1원까지 같습니다/).waitFor({ timeout: 20000 }).catch(() => {})
    await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
    await p.waitForTimeout(800) // 탭 넘김·숫자 굴림이 끝난 뒤
    const res = await p.evaluate(async () => await window.axe.run(document, { resultTypes: ['violations'] }))
    total += res.violations.length
    console.log('==', scheme, view, tab, 'violations', res.violations.length)
    for (const v of res.violations) console.log(v.impact, v.id, v.nodes.length, '|', v.help, '|', v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; '))
  }
  await p.close()
}
console.log('total violations', total)
await b.close()
