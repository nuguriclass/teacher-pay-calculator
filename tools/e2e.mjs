// 화면 동작 점검: 실행 전 `npm run build && npx vite preview --port 4173` (playwright 필요)
import { chromium } from 'playwright'
const URL = process.argv[2] || 'http://localhost:4173/'
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', permissions: ['clipboard-read', 'clipboard-write'] })
const p = await ctx.newPage()
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) process.exitCode = 1 }
const typical = async () => (await p.locator('text=보통 달 받는 돈').locator('..').innerText())

await p.goto(URL, { waitUntil: 'networkidle' })
const t0 = await typical()
await p.getByLabel(/호봉$/).first().selectOption('30')
const t1 = await typical()
ok(t0 !== t1, '호봉을 바꾸면 보통 달 금액이 바뀐다')

await p.getByRole('radiogroup', { name: '부장(보직교사)을 맡고 계신가요?' }).getByRole('radio', { name: '예' }).click()
const t2 = await typical()
ok(t2 !== t1, '부장을 켜면 금액이 바뀐다')

await p.reload({ waitUntil: 'networkidle' })
ok((await typical()) === t2, '새로고침해도 입력이 유지된다')

await p.getByText('공유', { exact: true }).click()
await p.getByRole('button', { name: /내 조건 포함 공유/ }).click()
const link = await p.evaluate(() => navigator.clipboard.readText())
ok(/#s=/.test(link), '조건 포함 링크가 복사된다')

const p2 = await ctx.newPage()
await p2.goto(URL, { waitUntil: 'networkidle' })
await p2.getByRole('button', { name: '처음부터' }).click()
const fresh = await p2.locator('text=보통 달 받는 돈').locator('..').innerText()
await p2.goto(link, { waitUntil: 'networkidle' })
ok(await p2.getByText('공유받은 조건으로 보고 있습니다').isVisible(), '공유 링크로 열면 안내 띠가 보인다')
ok((await p2.locator('text=보통 달 받는 돈').locator('..').innerText()) === t2, '공유받은 조건으로 계산된다')
await p2.getByRole('button', { name: '내 입력으로 돌아가기' }).click()
ok((await p2.locator('text=보통 달 받는 돈').locator('..').innerText()) === fresh, '내 입력으로 돌아갈 수 있다')
ok(!(await p2.url()).includes('#s='), '주소에서 공유 조건이 지워진다')

await p.getByRole('button', { name: '처음부터' }).click()
ok((await typical()) !== t2, '처음부터를 누르면 기본값으로')
await p.getByRole('button', { name: '되돌리기' }).click()
ok((await typical()) === t2, '되돌리기로 복구된다')

await p.getByRole('button', { name: '지금 확인하기' }).click()
await p.getByText(/개 중 .*1원까지 같습니다/).waitFor()
{
  const t = (await p.getByText(/개 중 [\d,]+개/).first().textContent()) ?? ''
  const m = /([\d,]+)개 중 ([\d,]+)개/.exec(t)
  ok(!!m && m[1] === m[2] && Number(m[1].replace(/,/g, '')) >= 14256, `브라우저 검증 ${m?.[2]}/${m?.[1]}`)
}

await p.getByRole('button', { name: /3월 실수령/ }).first().click()
ok(await p.getByRole('heading', { name: '3월 급여명세서' }).isVisible(), '차트 막대를 누르면 그 달 명세서')

ok(errors.length === 0, `페이지 오류 없음 ${errors.join(' | ')}`)
await b.close()
