// 접근성 점검 (axe-core): npm i -D playwright axe-core 후, 빌드·미리보기를 띄우고 node tools/a11y.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
for (const scheme of ['light', 'dark']) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: 'ko-KR' })
  await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' })
  await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
  await p.addScriptTag({ content: axe })
  const res = await p.evaluate(async () => await window.axe.run(document, { resultTypes: ['violations'] }))
  console.log('==', scheme, 'violations', res.violations.length)
  for (const v of res.violations) console.log(v.impact, v.id, v.nodes.length, '|', v.help, '|', v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; '))
  await p.close()
}
await b.close()
