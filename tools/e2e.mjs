// 화면 동작 점검(51항목): 실행 전 `npm run build && npx vite preview --port 4173` (playwright 필요)
import { chromium } from 'playwright'
const URL = process.argv[2] || 'http://localhost:4173/'
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', permissions: ['clipboard-read', 'clipboard-write'] })
const p = await ctx.newPage()
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) process.exitCode = 1 }
/** 탭 고르기 (입력 · 한눈에 · 명세서 · 더보기) */
const go = (pg, name) => pg.getByRole('tab', { name, exact: true }).click()
const typicalOf = async (pg) => {
  await go(pg, '한눈에')
  return pg.locator('text=보통 달 받는 돈').locator('..').innerText()
}
const typical = () => typicalOf(p)
const selectedTab = (pg) => pg.locator('[role=tab][aria-selected=true]').innerText()

await p.goto(URL, { waitUntil: 'networkidle' })
ok((await selectedTab(p)).includes('입력') && (await p.getByRole('button', { name: /자리·호봉/ }).isVisible()), '처음 오면 입력 탭부터')
const t0 = await typical()
await go(p, '입력')
await p.getByLabel(/호봉$/).first().selectOption('30')
await p.waitForTimeout(300)
ok(/\+[\d,]+원/.test(await p.locator('.sticky').last().innerText()), '입력을 바꾸면 아래 실시간 결과에 바뀐 금액이 뜬다')
const t1 = await typical()
ok(t0 !== t1, '호봉을 바꾸면 보통 달 금액이 바뀐다')

await go(p, '입력')
await p.getByRole('radiogroup', { name: '부장(보직교사)을 맡고 계신가요?' }).getByRole('radio', { name: '예' }).click()
const t2 = await typical()
ok(t2 !== t1, '부장을 켜면 금액이 바뀐다')

await p.reload({ waitUntil: 'networkidle' })
ok((await selectedTab(p)).includes('한눈에'), '입력한 적이 있으면 한눈에 탭부터')
ok((await typical()) === t2, '새로고침해도 입력이 유지된다')

// 한눈에: 달 버튼을 누르면 큰 숫자가 그 달로 바뀐다
{
  const hero = p.locator('section[aria-label$="실수령액"]')
  await hero.getByRole('button', { name: /^4월/ }).click()
  await p.waitForTimeout(900)
  const label = await hero.getAttribute('aria-label')
  const big = await hero.locator('.text-jumbo .sr-only').innerText()
  const bar = await p.locator('[data-bar="3"]').getAttribute('aria-label')
  ok(label === '4월 실수령액' && !!bar && bar.includes(big), '히어로의 달 버튼으로 달을 바꾼다')
}

// 탭: 화살표 키로 옮긴다
await p.getByRole('tab', { name: '한눈에', exact: true }).focus()
await p.keyboard.press('ArrowRight')
ok((await selectedTab(p)).includes('명세서') && (await p.getByRole('heading', { name: /월 급여명세서/ }).isVisible()), '탭을 화살표 키로 옮긴다')

await p.getByText('공유', { exact: true }).click()
await p.getByRole('button', { name: /내 조건 포함 공유/ }).click()
const link = await p.evaluate(() => navigator.clipboard.readText())
ok(/#s=/.test(link), '조건 포함 링크가 복사된다')

const p2 = await ctx.newPage()
await p2.goto(URL, { waitUntil: 'networkidle' })
await p2.getByRole('button', { name: '처음부터' }).click()
const fresh = await typicalOf(p2)
await p2.goto(link, { waitUntil: 'networkidle' })
ok(await p2.getByText('공유받은 조건으로 보고 있습니다').isVisible(), '공유 링크로 열면 안내 띠가 보인다')
ok((await typicalOf(p2)) === t2, '공유받은 조건으로 계산된다')
await p2.getByRole('button', { name: '내 입력으로 돌아가기' }).click()
ok((await typicalOf(p2)) === fresh, '내 입력으로 돌아갈 수 있다')
ok(!(await p2.url()).includes('#s='), '주소에서 공유 조건이 지워진다')

await p.getByRole('button', { name: '처음부터' }).click()
ok((await typical()) !== t2, '처음부터를 누르면 기본값으로')
await p.getByRole('button', { name: '되돌리기' }).click()
ok((await typical()) === t2, '되돌리기로 복구된다')

await go(p, '한눈에')
await p.getByRole('button', { name: /3월 실수령/ }).first().click()
await p.getByRole('link', { name: /명세서 보기/ }).click()
ok(await p.getByRole('heading', { name: '3월 급여명세서' }).isVisible(), '차트 막대를 누르고 명세서 보기로 그 달 명세서')

// 명세서 탭: 항목을 누르면 설명, 보통 달과 다른 항목 배지, 내 명세서와 비교, 12개월 표 전환
{
  await go(p, '명세서')
  await p.getByRole('button', { name: '1월', exact: true }).click()
  ok(await p.getByText('이번 달만').first().isVisible(), '명세서: 보통 달에 없는 항목에 배지')
  const row = p.getByRole('button', { name: /정근수당.*원/ }).first()
  await row.click()
  ok((await row.getAttribute('aria-expanded')) === 'true' && (await p.getByText(/본봉 × /).first().isVisible()), '명세서: 항목을 누르면 계산 방법이 펼쳐진다')
  await p.getByLabel('내 명세서와 비교').check()
  await p.getByLabel('내 명세서 지급 합계').fill('1')
  ok(await p.getByText(/계산이 [\d,]+원 많음/).first().isVisible(), '명세서: 내 명세서 금액을 넣으면 차이를 보여 준다')
  await p.getByRole('radio', { name: '12개월 표' }).click()
  ok(await p.locator('#table').isVisible(), '명세서: 12개월 표로 바꿔 본다')
  await p.getByRole('button', { name: '5월 명세서 보기' }).click()
  ok(await p.getByRole('heading', { name: '5월 급여명세서' }).isVisible(), '명세서: 표의 월 이름을 누르면 그 달 명세서로')
}

// 차트: 한 번 Tab으로 들어와 화살표로 달 이동
await go(p, '한눈에')
await p.locator('[data-bar="2"]').focus()
await p.keyboard.press('ArrowRight')
await p.waitForTimeout(400)
ok((await p.evaluate(() => document.activeElement?.getAttribute('data-bar'))) === '3' && (await p.locator('section[aria-label="4월 실수령액"]').isVisible()), '차트에서 화살표로 달을 옮긴다')

// 처음 온 동료가 공유 링크를 열면 '내 입력으로 돌아가기'가 없고 결과부터 보인다
{
  const c3 = await b.newContext({ viewport: { width: 390, height: 844 } })
  const p3 = await c3.newPage()
  await p3.goto(link, { waitUntil: 'networkidle' })
  ok((await p3.getByText('동료가 보낸 조건').isVisible()) && (await p3.getByRole('button', { name: '내 입력으로 돌아가기' }).count()) === 0, '처음 온 사람에게는 공유 안내만')
  ok((await selectedTab(p3)).includes('한눈에'), '공유 링크는 한눈에 탭부터')
  await c3.close()
}

// 기간제·올해 임용: 근무 기간을 기본 질문에서, 경력 0년 입력, 날짜 오류 표시
await p.getByRole('button', { name: '처음부터' }).click()
await go(p, '입력')
await p.getByRole('radio', { name: '기간제' }).click()
await p.locator('input[type=date]').first().fill('2026-09-01')
const yrs = p.getByLabel(/교육경력/)
await yrs.fill('0')
await yrs.blur()
ok((await yrs.inputValue()) === '0', '경력 0년을 넣을 수 있다')
await go(p, '한눈에')
ok(await p.getByText(/근무 \d+개월 평균/).first().isVisible(), '중간 임용이면 근무 개월 평균으로 표시')
await go(p, '입력')
await p.locator('input[type=date]').nth(1).fill('2026-06-30')
ok(await p.getByRole('alert').filter({ hasText: '발령일보다 빠릅니다' }).first().isVisible(), '날짜 순서 오류를 칸 옆에 보여준다')

// 날짜가 거꾸로면 요약 대신 안내
await go(p, '한눈에')
ok(await p.getByText('날짜를 고치면 계산됩니다').isVisible(), '날짜가 거꾸로면 계산 대신 안내')

// 지금 8호봉에서 승급 달을 고르면 막고 안내
await p.getByRole('button', { name: '처음부터' }).click()
await go(p, '입력')
await p.getByLabel(/호봉$/).first().selectOption('8')
await p.getByLabel('올해 호봉이 오르는(오른) 달').selectOption('9')
ok((await p.getByLabel(/호봉$/).first().inputValue()) === '8' && (await p.locator('#basic [role=status]').innerText()).includes('수 없습니다'), '지킬 수 없는 승급 달은 막고 안내')

// 단계 묶음: 다음 단계를 열면 지난 단계에 ✓
await p.getByRole('button', { name: '처음부터' }).click()
await go(p, '입력')
await p.getByRole('button', { name: /다음: 수당/ }).click()
ok((await p.getByLabel('월 정액급식비').isVisible()) && (await p.getByRole('button', { name: /자리·호봉.*확인함/ }).count()) === 1, '다음 단계를 열면 지난 단계에 ✓가 붙는다')

// 입력 탭의 '결과 한눈에 보기'
await go(p, '입력')
await p.getByRole('button', { name: '결과 보기 →' }).click()
ok((await selectedTab(p)).includes('한눈에'), '입력을 마치고 결과 탭으로 넘어간다')

// 브라우저 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서도 동작
{
  const c4 = await b.newContext({ viewport: { width: 390, height: 844 } })
  const p4 = await c4.newPage()
  const e4 = []
  p4.on('pageerror', (e) => e4.push(e.message))
  await p4.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked') } }))
  await p4.goto(URL, { waitUntil: 'networkidle' })
  await p4.getByLabel(/호봉$/).first().selectOption('30')
  await p4.getByRole('button', { name: '처음부터' }).click()
  await go(p4, '한눈에')
  ok(e4.length === 0 && (await p4.getByText('보통 달 받는 돈').first().isVisible()), '저장소가 막혀도 동작')
  await c4.close()
}

// 한 화면에 모두: 드롭다운 격자, 보수인상률, 표 안의 출근일수 칸
{
  const c5 = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR' })
  const p5 = await c5.newPage()
  p5.on('pageerror', (e) => errors.push(e.message))
  await p5.goto(URL, { waitUntil: 'networkidle' })
  await p5.getByRole('radio', { name: '한 화면에 모두' }).click()
  ok(await p5.getByLabel('1월 1일 호봉').isVisible(), '한 화면에 모두: 모든 칸이 한 화면에 보인다')
  const net = async () => (await p5.locator('#table tr', { hasText: '실수령액' }).last().innerText())
  const n0 = await net()
  await p5.getByLabel('1월 1일 호봉').selectOption('30')
  const n1 = await net()
  ok(n0 !== n1, '한 화면에 모두: 호봉을 고르면 12개월 표가 바뀐다')
  await p5.getByLabel('보수인상률').fill('5')
  const n2 = await net()
  await go(p5, '한눈에')
  const warned = await p5.getByText(/보수인상률을 5%로 바꿔 계산했습니다/).first().isVisible()
  await go(p5, '입력')
  ok(n2 !== n1 && warned, '보수인상률을 바꾸면 금액과 안내가 바뀐다')
  await p5.getByLabel('3월 급여의 지난달 출근일수').selectOption('0')
  ok((await net()) !== n2, '표 안의 출근일수 칸을 바꾸면 그 달 금액이 바뀐다')
  await p5.reload({ waitUntil: 'networkidle' })
  await go(p5, '입력')
  ok(await p5.getByLabel('1월 1일 호봉').isVisible(), '새로고침해도 한 화면에 모두가 유지된다')
  await p5.getByRole('radio', { name: '차례로 답하기' }).click()
  ok(await p5.getByRole('button', { name: /자리·호봉/ }).isVisible(), '차례로 답하기로 돌아갈 수 있다')
  // 화면 어디에도 '엑셀'이라는 말이 없다 (두 입력 화면 × 탭 4개)
  const found = []
  for (const v of ['차례로 답하기', '한 화면에 모두']) {
    await go(p5, '입력')
    await p5.getByRole('radio', { name: v }).click()
    for (const t of ['입력', '한눈에', '명세서', '더보기']) {
      await go(p5, t)
      await p5.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
      const text = await p5.evaluate(() => document.body.innerText + document.title)
      if (/엑셀|ver19/.test(text)) found.push(`${v}/${t}`)
    }
  }
  ok(found.length === 0, `화면에 '엑셀'이 없다 ${found.join(' ')}`)
  await c5.close()
}

// 앞으로 카드: 연도 바꾸기·가정 바꾸기·정년까지
{
  const c6 = await b.newContext({ viewport: { width: 390, height: 844 } })
  const p6 = await c6.newPage()
  await p6.goto(URL, { waitUntil: 'networkidle' })
  await go(p6, '한눈에')
  const card = p6.locator('#future')
  ok((await card.isVisible()) && (await card.innerText()).includes('1년 뒤 · 2027년'), "한눈에 탭 '앞으로' 카드는 1년 뒤부터 보여 준다")
  const amount = async () => (await card.locator('[aria-live=polite]').innerText()).trim()
  const num = (t) => Number(t.replace(/\D/g, ''))
  const slider = card.getByRole('slider')
  await slider.fill('10')
  await p6.waitForTimeout(900)
  const a10 = await amount()
  ok((await card.innerText()).includes('10년 뒤 · 2036년'), `태어난 해가 없으면 10년 뒤까지 ${a10}`)
  await card.getByRole('button', { name: '가정 바꾸기' }).click()
  await card.getByLabel('그 뒤 매년 인상률').fill('0')
  await p6.waitForTimeout(900)
  ok(num(await amount()) < num(a10), '인상률을 0%로 바꾸면 10년 뒤 금액이 줄어든다')
  await card.getByRole('button', { name: '기본값으로' }).click()
  await p6.waitForTimeout(900)
  ok((await amount()) === a10, '기본값으로 돌아간다')
  await card.getByLabel('수당 매년 인상률').fill('0')
  await p6.waitForTimeout(900)
  ok(num(await amount()) < num(a10) && (await card.innerText()).includes('수당 매년 0%'), '수당 인상률을 0%로 바꾸면 금액이 줄어든다')
  await card.getByRole('button', { name: '기본값으로' }).click()
  await p6.waitForTimeout(900)
  await card.getByLabel('태어난 달').selectOption('5')
  await card.getByLabel('태어난 해').selectOption('1990')
  ok((await card.innerText()).includes('2052년 8월 31일') && (await slider.getAttribute('max')) === '26', '1990년 5월생이면 2052년 8월 31일 정년, 26년 뒤까지')
  await slider.fill('26')
  await p6.waitForTimeout(300)
  const txt = await card.innerText()
  ok(txt.includes('정년 해') && /정년까지 실수령 합계\s*\d+억/.test(txt) && txt.includes('(8월까지)'), '정년 해: 8월까지 실수령·정년까지 합계(억 단위)')
  await p6.reload({ waitUntil: 'networkidle' })
  await go(p6, '한눈에')
  ok((await card.innerText()).includes('2052년 8월 31일'), '태어난 해·월은 새로고침해도 이 기기에 남는다')
  await card.getByRole('img').scrollIntoViewIfNeeded()
  const box = await card.getByRole('img').boundingBox()
  await p6.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  ok((await card.innerText()).includes('13년 뒤 · 2039년'), '그래프 가운데를 누르면 그해로 바뀐다')
  await card.getByRole('button', { name: '지우기' }).click()
  ok((await slider.getAttribute('max')) === '10', '지우기를 누르면 다시 10년 뒤까지')
  // 재직년수 어림 = 지금 호봉 − 8 (교사는 9호봉부터 시작해 0년차)
  await go(p6, '입력')
  await p6.getByLabel(/^지금.*호봉$/).first().selectOption('20')
  await p6.getByRole('button', { name: '모르면 호봉으로 어림잡기' }).click()
  ok((await p6.getByLabel(/^지금.*교육경력/).first().inputValue()) === '12', '모르면 호봉으로 어림잡기: 20호봉 → 12년')
  await c6.close()
}

ok(errors.length === 0, `페이지 오류 없음 ${errors.join(' | ')}`)
await b.close()
