import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { calculate, defaultInput, gradeLabel, man, TEACHER_TYPE_LABEL, won, type CalcMode, type SalaryInput } from './calc'
import { BasicForm } from './ui/BasicForm'
import { DetailSettings } from './ui/DetailSettings'
import { Badge, Button, Card } from './ui/layout'
import { ModePanel } from './ui/ModePanel'
import { MonthlyChart } from './ui/MonthlyChart'
import { MonthTable } from './ui/MonthTable'
import { MonthPicker, Payslip } from './ui/Payslip'
import { Scenarios } from './ui/Scenarios'
import { SlipMatch } from './ui/SlipMatch'
import { Summary } from './ui/Summary'
import { About } from './ui/About'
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
  const init = useRef(initialState())
  const [input, setInput] = useState<SalaryInput>(init.current.input)
  const [mode, setMode] = useState<CalcMode>(init.current.mode)
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return now.getFullYear() === init.current.input.year ? now.getMonth() : 0
  })
  const [showVerify, setShowVerify] = useState(false)
  const [toast, setToast] = useState<string | null>(init.current.fromLink ? '공유받은 조건으로 계산했습니다' : null)

  const result = useMemo(() => calculate(input, mode), [input, mode])
  const set = useCallback((patch: Partial<SalaryInput>) => setInput((prev) => ({ ...prev, ...patch })), [])

  useEffect(() => {
    saveLocal({ input, mode })
  }, [input, mode])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(t)
  }, [toast])

  useEffect(() => {
    document.title = `${SITE.name} · 월평균 ${man(result.averageNetPay)}원`
  }, [result.averageNetPay])

  const share = async () => {
    const url = shareUrl({ input, mode })
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
        await navigator.share({ title: SITE.name, text: `내 조건의 ${input.year}년 월급 계산`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setToast('링크를 복사했습니다. 붙여넣어 공유하세요')
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return // 공유 창을 닫은 경우
      window.prompt('아래 링크를 복사하세요', url)
    }
  }

  const reset = () => {
    clearLocal()
    history.replaceState(null, '', window.location.pathname + window.location.search)
    setInput(defaultInput())
    setMode('compat')
    setToast('처음 상태로 되돌렸습니다')
  }

  return (
    <div className="min-h-dvh pb-16 sm:pb-0">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{SITE.name}</h1>
            <p className="text-sm text-ink-soft">{SITE.tagline}</p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <Button variant="primary" onClick={share}>
              링크로 공유
            </Button>
            <Button onClick={() => window.print()}>인쇄·PDF</Button>
            <Button onClick={reset}>처음부터</Button>
          </div>
        </div>
        <div className="mx-auto flex max-w-5xl flex-wrap gap-2 px-4 pb-4 sm:px-6">
          <Badge tone="accent">{input.year}년 봉급표 기준</Badge>
          {mode === 'compat' ? <Badge tone="good">엑셀 ver19와 1원까지 일치 검증</Badge> : <Badge>월별 실제 방식(참고값)</Badge>}
          <Badge>입력값은 이 기기에만 저장</Badge>
        </div>
      </header>
      <nav aria-label="바로 가기" className="no-print sticky top-0 z-30 border-t border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 py-2 text-sm sm:px-5">
          {[
            ['basic', '내 조건'],
            ['summary', '한눈에'],
            ['settings', '자세히'],
            ['payslip-anchor', '월 명세서'],
            ['table', '12개월 표'],
            ['compare', '비교'],
            ['verify', '검증'],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className="shrink-0 rounded-full px-3 py-1.5 text-ink-soft hover:bg-sunken hover:text-ink">
              {label}
            </a>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <p className="hidden text-sm print:block">
          {TEACHER_TYPE_LABEL[input.teacherType]} · 1월 {gradeLabel(input.grade)} · 재직 {input.years}년 · {input.homeroom ? '담임' : '비담임'}
          {input.departmentHead ? ' · 부장' : ''} · 성과급 {input.bonusGrade ? `${input.bonusGrade}등급` : '없음'} · {mode === 'compat' ? '엑셀 호환 계산' : '월별 실제 방식(참고)'} · 출력일{' '}
          {new Date().toLocaleDateString('ko-KR')}
        </p>
        <Card id="basic" className="no-print" title="내 조건" subtitle="네 가지만 답하면 바로 계산됩니다. 나머지는 아래 '자세히 설정'에서 바꿀 수 있습니다">
          <BasicForm input={input} set={set} />
        </Card>

        <Card id="summary" title={`${input.year}년 내 월급 한눈에`} subtitle={mode === 'compat' ? '엑셀과 같은 방식으로 계산' : '월별 실제 방식으로 계산 (참고값)'}>
          <Summary r={result} />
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
          <DetailSettings input={input} set={set} />
        </Card>

        <Card id="payslip-anchor" title={`${month + 1}월 급여명세서`} subtitle="항목 아래 작은 글씨가 그 금액이 나온 이유입니다">
          <MonthPicker r={result} selected={month} onSelect={setMonth} />
          <div className="mt-4">
            <Payslip r={result} month={month} />
          </div>
          <details className="no-print mt-5 rounded-xl border border-line px-4">
            <summary className="flex min-h-12 cursor-pointer items-center font-medium text-ink">내 명세서와 맞춰보기</summary>
            <div className="pb-4">
              <SlipMatch r={result} month={month} input={input} mode={mode} set={set} />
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
          subtitle="엑셀 파일에 30가지 조건을 넣어 얻은 정답을 이 기기에서 바로 다시 계산해 확인합니다"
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
            <p className="text-sm text-ink-soft">신규 1년차부터 50호봉, 교감·교장·기간제, 성과급 S·A·B, 중도 발령·퇴직, 초과근무, 학교 공제까지 30가지 조건을 담았습니다.</p>
          )}
        </Card>

        <About />
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-ink-soft">
        {SITE.name} v{SITE.version} · 연간 실수령 {won(result.netPay.total)} · 계산은 모두 이 브라우저 안에서 이뤄집니다
      </footer>

      <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur sm:hidden" aria-live="polite">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs text-ink-soft">월평균 실수령</span>
          <span className="tabular text-lg font-semibold text-ink">{won(result.averageNetPay)}</span>
          <span className="tabular text-xs text-ink-soft">연 {man(result.netPay.total)}원</span>
        </div>
      </div>

      {toast ? (
        <div role="status" aria-live="polite" className="no-print fixed inset-x-0 bottom-20 z-50 sm:bottom-4 mx-auto w-fit max-w-[90vw] rounded-full bg-ink px-4 py-2.5 text-sm text-surface shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  )
}
