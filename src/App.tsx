import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { calculate, defaultInput, gradeLabel, man, TEACHER_TYPE_LABEL, won, type CalcMode, type SalaryInput } from './calc'
import { BasicForm } from './ui/BasicForm'
import { DetailSettings } from './ui/DetailSettings'
import { Button, Card } from './ui/layout'
import { ModePanel } from './ui/ModePanel'
import { MonthlyChart } from './ui/MonthlyChart'
import { MonthTable } from './ui/MonthTable'
import { MonthPicker, Payslip } from './ui/Payslip'
import { Scenarios } from './ui/Scenarios'
import { SlipMatch } from './ui/SlipMatch'
import { Summary } from './ui/Summary'
import { currentMonthIndex, typicalNet } from './ui/util'
import { About } from './ui/About'
import { Faq } from './ui/Faq'
import { TaxLinks } from './ui/TaxLinks'
import { clearLocal, loadLocal, readFromUrl, saveLocal, shareUrl } from './ui/persist'
import { SITE } from './ui/site'

const Verification = lazy(() => import('./ui/Verification'))

function initialState(): { input: SalaryInput; mode: CalcMode; fromLink: boolean } {
  const fromUrl = readFromUrl()
  if (fromUrl) {
    // 링크로 받은 조건은 한 번만 적용하고 주소를 정리한다 (새로고침해도 내 수정이 유지되도록)
    try {
      history.replaceState(null, '', window.location.pathname + window.location.search)
    } catch {
      /* noop */
    }
    return { ...fromUrl, fromLink: true }
  }
  const local = loadLocal()
  if (local) return { ...local, fromLink: false }
  return { input: defaultInput(), mode: 'compat', fromLink: false }
}

export default function App() {
  const [init] = useState(initialState)
  const [input, setInput] = useState<SalaryInput>(init.input)
  const [mode, setMode] = useState<CalcMode>(init.mode)
  const [month, setMonth] = useState(() => currentMonthIndex(init.input.year))
  const [showVerify, setShowVerify] = useState(false)
  const [printDate] = useState(() => new Date().toLocaleDateString('ko-KR'))
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  // 공유 링크로 들어온 경우: 내 저장값을 덮어쓰지 않고 보기만 한다 (수정하거나 '내 것으로'를 누르면 저장)
  const [linkView, setLinkView] = useState(init.fromLink)
  // 이 기기에 저장된 내 입력이 있는지 (처음 온 동료에게는 '내 입력으로 돌아가기'를 보이지 않는다)
  const [hasMine] = useState(() => loadLocal() !== null)

  const result = useMemo(() => calculate(input, mode), [input, mode])
  const set = useCallback((patch: Partial<SalaryInput>) => {
    setLinkView(false)
    setInput((prev) => ({ ...prev, ...patch }))
  }, [])

  useEffect(() => {
    if (!linkView) saveLocal({ input, mode })
  }, [input, mode, linkView])

  // 열린 탭에 공유 링크를 붙여넣은 경우(주소의 # 부분만 바뀜)에도 적용
  useEffect(() => {
    const onHash = () => {
      const shared = readFromUrl()
      if (!shared) return
      try {
        history.replaceState(null, '', window.location.pathname + window.location.search)
      } catch {
        /* noop */
      }
      setInput(shared.input)
      setMode(shared.mode)
      setLinkView(true)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), toast.undo ? 6000 : 2600)
    return () => window.clearTimeout(t)
  }, [toast])

  useEffect(() => {
    document.title = `${SITE.name} · 월평균 ${man(result.averageNetPay)}원`
  }, [result.averageNetPay])

  const share = async (withInput: boolean) => {
    const url = withInput ? shareUrl({ input, mode }) : window.location.href.split('#')[0]
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
        await navigator.share({ title: SITE.name, text: withInput ? `내 조건으로 계산한 ${input.year}년 월급` : SITE.tagline, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setToast({ text: withInput ? '내 조건이 담긴 링크를 복사했습니다' : '계산기 링크를 복사했습니다' })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return // 공유 창을 닫은 경우
      window.prompt('아래 링크를 복사하세요', url)
    }
  }

  const reset = () => {
    // 공유받은 조건을 보는 중이면 '내 입력'을 되돌릴 대상으로 삼는다
    const prev = linkView ? (loadLocal() ?? { input: defaultInput(), mode: 'compat' as CalcMode }) : { input, mode }
    clearLocal()
    setLinkView(false)
    setInput(defaultInput())
    setMode('compat')
    setToast({
      text: '입력을 모두 지웠습니다',
      undo: () => {
        setInput(prev.input)
        setMode(prev.mode)
        setToast(null)
      },
    })
  }

  const backToMine = () => {
    const local = loadLocal()
    setInput(local?.input ?? defaultInput())
    setMode(local?.mode ?? 'compat')
    setLinkView(false)
  }

  return (
    <div className="min-h-dvh pb-16 sm:pb-0">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{SITE.name}</h1>
            <p className="text-balance text-sm text-ink-soft">{SITE.tagline}</p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <details className="relative">
              <summary className="inline-flex min-h-10 cursor-pointer list-none items-center rounded-lg bg-accent px-3.5 text-sm font-medium text-on-accent [&::-webkit-details-marker]:hidden">공유</summary>
              <div className="absolute left-0 z-40 mt-2 w-64 rounded-xl border border-line bg-surface p-2 shadow-lg sm:left-auto sm:right-0">
                <button type="button" className="block min-h-11 w-full rounded-lg px-3 text-left text-sm text-ink hover:bg-sunken" onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; void share(false) }}>
                  계산기만 공유
                </button>
                <button type="button" className="block min-h-11 w-full rounded-lg px-3 text-left text-sm text-ink hover:bg-sunken" onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; void share(true) }}>
                  내 조건 포함 공유
                  <span className="block text-xs text-ink-soft">호봉·수당·공제 입력값이 링크에 담깁니다</span>
                </button>
              </div>
            </details>
            <Button onClick={() => window.print()}>인쇄·PDF</Button>
            <Button onClick={reset}>처음부터</Button>
          </div>
        </div>
        <p className="mx-auto max-w-5xl px-4 pb-3 text-xs text-ink-soft sm:px-6">
          {input.year}년 봉급표 ·{' '}
          {mode === 'compat' ? <span className="font-medium text-good">교사용 엑셀(ver19)과 같은 결과</span> : <span className="font-medium text-ink">실제 방식(참고값)</span>} · 입력값은 이 기기에만 저장
        </p>
      </header>
      <nav aria-label="바로 가기" className="no-print sticky top-0 z-30 border-t border-line bg-surface/95 backdrop-blur">
        <span aria-hidden="true" className="pointer-events-none absolute right-1 top-1/2 z-10 -translate-y-1/2 text-lg text-ink-soft sm:hidden">
          ›
        </span>
        <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 py-1 text-sm [mask-image:linear-gradient(to_right,black_85%,transparent)] sm:px-5 sm:[mask-image:none]">
          {[
            ['basic', '내 조건'],
            ['summary', '한눈에'],
            ['settings', '자세히'],
            ['payslip-anchor', '월 명세서'],
            ['table', '12개월 표'],
            ['compare', '이렇게 바뀌면'],
            ['verify', '정확도'],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className="inline-flex min-h-10 shrink-0 items-center rounded-full px-3 text-ink-soft hover:bg-sunken hover:text-ink">
              {label}
            </a>
          ))}
        </div>
      </nav>

      {linkView ? (
        <div className="no-print mx-auto mt-4 max-w-5xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accent-soft p-3 text-sm text-ink">
            <span>{hasMine ? '공유받은 조건으로 보고 있습니다. 내 입력은 그대로 보관되어 있습니다.' : '동료가 보낸 조건으로 계산한 결과입니다. 내 호봉으로 바꿔 보려면 아래 값을 고치세요.'}</span>
            <span className="flex gap-2">
              {hasMine ? <Button onClick={backToMine}>내 입력으로 돌아가기</Button> : null}
              <Button variant="primary" onClick={() => setLinkView(false)}>
                이 조건을 내 것으로
              </Button>
            </span>
          </div>
        </div>
      ) : null}

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <p className="hidden text-sm print:block">
          {TEACHER_TYPE_LABEL[input.teacherType]} · 1월 {gradeLabel(input.grade)} · 재직 {input.years}년 · {input.homeroom ? '담임' : '비담임'}
          {input.departmentHead ? ' · 부장' : ''} · 성과급 {input.bonusGrade ? `${input.bonusGrade}등급` : '없음'} · {mode === 'compat' ? '엑셀 호환 계산' : '실제 방식(참고)'} · 출력일{' '}
          {printDate}
        </p>
        <Card id="basic" className="no-print" title="내 조건" subtitle="네 가지만 답하면 바로 계산됩니다. 나머지는 아래 '자세히 설정'에서 바꿀 수 있습니다">
          <BasicForm input={input} set={set} mode={mode} />
        </Card>

        <Card id="summary" title={`${input.year}년 내 월급 한눈에`} subtitle={mode === 'compat' ? '엑셀과 같은 방식으로 계산' : '실제 방식으로 계산 (참고값)'}>
          <Summary r={result} onMode={setMode} />
          {result.warnings.length ? (
            <ul className="mt-4 space-y-1 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm text-ink" role="status">
              {result.warnings.map((w, i) => (
                <li key={i}>⚠ {w.message}</li>
              ))}
            </ul>
          ) : null}
          <div className="mt-5">
            <MonthlyChart r={result} selected={month} onSelect={setMonth} />
          </div>
        </Card>

        <Card id="settings" className="no-print" title="자세히 설정" subtitle="급여명세서와 맞춰 보려면 여기 값을 조정하세요">
          <DetailSettings input={input} set={set} mode={mode} />
        </Card>

        <Card id="payslip-anchor" title={`${month + 1}월 급여명세서`} subtitle="항목 아래 작은 글씨가 그 금액이 나온 이유입니다">
          <MonthPicker r={result} selected={month} onSelect={setMonth} />
          <div className="mt-4">
            <Payslip r={result} month={month} />
          </div>
          <details className="no-print mt-5 rounded-xl border border-line px-4">
            <summary className="flex min-h-12 cursor-pointer items-center font-medium text-ink">내 명세서와 맞춰보기</summary>
            <div className="pb-4">
              <SlipMatch r={result} month={month} input={input} mode={mode} set={set} onMode={setMode} />
            </div>
          </details>
        </Card>

        <Card id="table" title="12개월 전체 표" subtitle="월 이름을 누르면 그 달 명세서로 이동합니다. 옆으로 밀어서 보세요" className="print-break">
          <MonthTable
            r={result}
            selected={month}
            onSelect={(i) => {
              setMonth(i)
              document.getElementById('payslip-anchor')?.scrollIntoView({ behavior: 'smooth' })
            }}
          />
        </Card>

        <div className="no-print grid gap-5 md:grid-cols-2">
          <Card id="compare" title="이렇게 바뀌면?" subtitle="지금 조건에서 하나만 바꿨을 때 연간 실수령액 차이">
            <Scenarios input={input} mode={mode} />
          </Card>
          <Card title="계산 방식">
            <ModePanel input={input} mode={mode} onMode={setMode} />
          </Card>
        </div>

        <Card
          id="verify"
          className="no-print"
          title="엑셀과 정말 같은가요?"
          subtitle={`엑셀 파일에 ${SITE.fixtureCount}가지 조건을 넣어 얻은 정답을 이 기기에서 바로 다시 계산해 확인합니다`}
          actions={
            !showVerify ? (
              <Button variant="primary" onClick={() => setShowVerify(true)}>
                지금 확인하기
              </Button>
            ) : null
          }
        >
          {showVerify ? (
            <Suspense fallback={<p className="text-sm text-ink-soft">불러오는 중…</p>}>
              <Verification />
            </Suspense>
          ) : (
            <p className="text-sm text-ink-soft">신규 1년차부터 40호봉 근속가봉, 교감·교장·기간제, 성과급 S·A·B, 중도 발령·퇴직, 초과근무, 학교 공제까지 {SITE.fixtureCount}가지 조건을 담았습니다.</p>
          )}
        </Card>

        <Faq />

        <TaxLinks />

        <About />
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-ink-soft">
        {SITE.name} v{SITE.version} · 연간 실수령 {won(result.netPay.total)} · 계산은 모두 이 브라우저 안에서 이뤄집니다
      </footer>

      <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 py-2 backdrop-blur sm:hidden" aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-ink-soft">
            {month + 1}월 실수령
            <span className="tabular block text-lg font-semibold text-ink">{won(result.netPay.months[month])}</span>
          </span>
          <span className="text-right text-xs text-ink-soft">
            보통 달
            <span className="tabular block text-sm font-medium text-ink">{won(typicalNet(result))}</span>
          </span>
        </div>
      </div>

      {toast ? (
        <div role="status" aria-live="polite" className="no-print fixed inset-x-0 bottom-20 z-50 mx-auto flex w-fit max-w-[90vw] items-center gap-3 rounded-full bg-ink px-4 py-2.5 text-sm text-surface shadow-lg sm:bottom-4">
          {toast.text}
          {toast.undo ? (
            <button type="button" className="min-h-8 rounded-full px-2 font-semibold underline underline-offset-4" onClick={toast.undo}>
              되돌리기
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
