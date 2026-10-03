import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { calculate, CURRENT_YEAR, defaultInput, gradeLabel, man, TEACHER_TYPE_LABEL, won } from './calc'
import { BasicForm } from './ui/BasicForm'
import { DetailSettings } from './ui/DetailSettings'
import { Button, Card } from './ui/layout'
import { ExcelInputs, MonthInputRows } from './ui/ExcelView'
import { Segmented } from './ui/fields'
import { useView, type InputView } from './ui/useView'
import { ModePanel } from './ui/ModePanel'
import { MonthlyChart } from './ui/MonthlyChart'
import { MonthTable } from './ui/MonthTable'
import { MonthPicker, Payslip } from './ui/Payslip'
import { Scenarios } from './ui/Scenarios'
import { SlipMatch } from './ui/SlipMatch'
import { Summary } from './ui/Summary'
import { currentMonthIndex, nearestWorkedMonth, typicalNet } from './ui/util'
import { About } from './ui/About'
import { Faq } from './ui/Faq'
import { TaxLinks } from './ui/TaxLinks'
import { shareUrl } from './ui/persist'
import { useSalaryState } from './ui/useSalaryState'
import { SITE } from './ui/site'

const Verification = lazy(() => import('./ui/Verification'))

export default function App() {
  const { input, mode, setMode, set, linkView, hasMine, keepShared, reset: resetState, backToMine, canRoll, rollToCurrent } = useSalaryState()
  const [view, setView] = useView()
  const [pickedMonth, setMonth] = useState(() => currentMonthIndex(input.year))
  const [showVerify, setShowVerify] = useState(false)
  const [printDate] = useState(() => new Date().toLocaleDateString('ko-KR'))
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const result = useMemo(() => calculate(input, mode), [input, mode])
  // 고른 달에 근무하지 않았으면(발령 전·퇴직 후) 가장 가까운 근무한 달을 보여 준다
  const month = nearestWorkedMonth(result, pickedMonth)
  const datesInvalid = input.workStart > input.workEnd
  // 아무것도 바꾸지 않은 첫 화면: 보이는 금액이 예시임을 알린다
  const isExample = useMemo(() => !linkView && JSON.stringify(input) === JSON.stringify(defaultInput(input.year)), [input, linkView])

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
      // 휴대폰·태블릿(손가락 입력)은 휴대폰 공유창(카카오톡 등), 컴퓨터는 링크 복사
      if (navigator.share && (window.matchMedia?.('(pointer: coarse)').matches || /Mobi|Android/i.test(navigator.userAgent))) {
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
    const undo = resetState()
    setToast({
      text: '입력을 모두 지웠습니다',
      undo: () => {
        undo()
        setToast(null)
      },
    })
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
                  <span className="block text-xs text-ink-soft">호봉·수당·공제 등 입력한 내용이 링크에 담깁니다</span>
                </button>
              </div>
            </details>
            <Button onClick={() => window.print()}>인쇄·PDF</Button>
            <Button onClick={reset}>처음부터</Button>
          </div>
        </div>
        <p className="mx-auto max-w-5xl px-4 pb-3 text-xs text-ink-soft sm:px-6">
          {input.year}년 봉급표 ·{' '}
          {mode === 'compat' ? <span className="font-medium text-good">교사용 엑셀(ver19)과 같은 결과</span> : <span className="font-medium text-ink">실제 방식(참고값)</span>} · 입력한 내용은 이 기기에만 저장
        </p>
      </header>
      <nav aria-label="바로 가기" className="no-print sticky top-0 z-30 border-t border-line bg-surface/95 backdrop-blur">
        <span aria-hidden="true" className="pointer-events-none absolute right-1 top-1/2 z-10 -translate-y-1/2 text-lg text-ink-soft sm:hidden">
          ›
        </span>
        <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 py-1 text-sm [mask-image:linear-gradient(to_right,black_85%,transparent)] sm:px-5 sm:[mask-image:none]">
          {(view === 'excel'
            ? [
                ['basic', '입력'],
                ['table', '12개월 명세서'],
                ['summary', '한눈에'],
                ['payslip-anchor', '월 명세서'],
                ['compare', '이렇게 바뀌면'],
                ['verify', '정확도'],
              ]
            : [
                ['basic', '내 조건'],
                ['summary', '한눈에'],
                ['settings', '자세히'],
                ['payslip-anchor', '월 명세서'],
                ['table', '12개월 표'],
                ['compare', '이렇게 바뀌면'],
                ['verify', '정확도'],
              ]
          ).map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className="inline-flex min-h-10 shrink-0 items-center rounded-full px-3 text-ink-soft hover:bg-sunken hover:text-ink">
              {label}
            </a>
          ))}
        </div>
      </nav>

      {canRoll ? (
        <div className="no-print mx-auto mt-4 max-w-5xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accent-soft p-3 text-sm text-ink">
            <span>
              {CURRENT_YEAR}년 봉급표가 나왔습니다. 지금은 저장해 둔 {input.year}년 조건으로 계산하고 있습니다.
            </span>
            <Button variant="primary" onClick={rollToCurrent}>
              {CURRENT_YEAR}년으로 넘기기
            </Button>
          </div>
        </div>
      ) : null}
      {linkView ? (
        <div className="no-print mx-auto mt-4 max-w-5xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accent-soft p-3 text-sm text-ink">
            <span>{hasMine ? '공유받은 조건으로 보고 있습니다. 내 입력은 그대로 보관되어 있습니다.' : '동료가 보낸 조건으로 계산한 결과입니다. 내 호봉으로 바꿔 보려면 아래 값을 고치세요.'}</span>
            <span className="flex gap-2">
              {hasMine ? <Button onClick={backToMine}>내 입력으로 돌아가기</Button> : null}
              <Button variant="primary" onClick={keepShared}>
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
        <div className="no-print flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="w-full max-w-sm">
            <Segmented<InputView>
              label="입력 화면"
              value={view}
              onChange={setView}
              options={[
                { value: 'easy', label: '쉽게 묻고 답하기' },
                { value: 'excel', label: '엑셀처럼 한 화면에' },
              ]}
            />
          </div>
          <p className="text-sm text-ink-soft">{view === 'excel' ? '엑셀 ver19 급여명세서와 같은 칸, 같은 순서입니다. 호봉·재직년수는 1월 1일 기준' : '질문에 답하면 바로 계산됩니다'}</p>
        </div>
        {view === 'excel' ? (
          <Card id="basic" className="no-print" title="급여명세서 입력" subtitle="엑셀 위쪽 입력 칸과 같은 이름입니다. 고르는 즉시 아래 12개월 명세서가 바뀝니다">
            <ExcelInputs input={input} set={set} />
          </Card>
        ) : (
          <Card id="basic" className="no-print" title="내 조건" subtitle="아래 질문에 답하면 바로 계산됩니다. 나머지는 '자세히 설정'에서 바꿀 수 있습니다">
            {isExample ? (
              <p className="mb-4 rounded-lg bg-accent-soft p-3 text-sm text-ink">
                지금 보이는 금액은 <strong>예시 조건</strong>(정교사·담임·기본 호봉)으로 계산한 것입니다. 아래에서 내 호봉부터 고르면 바로 내 금액으로 바뀝니다.
              </p>
            ) : null}
            <BasicForm input={input} set={set} mode={mode} />
          </Card>
        )}
        {view === 'excel' ? (
          <>
        <Card id="table" title={view === 'excel' ? `${input.year}년 월급명세서 및 연봉` : '12개월 전체 표'} subtitle={view === 'excel' ? '색칠된 줄은 직접 고르는 칸입니다(엑셀 30·32·27행). 월 이름을 누르면 그 달 명세서로 이동합니다' : '월 이름을 누르면 그 달 명세서로 이동합니다. 옆으로 밀어서 보세요'} className="print-break">
          {datesInvalid ? (
            <p className="text-sm text-ink-soft">날짜를 고치면 표가 나옵니다.</p>
          ) : (
          <MonthTable
            r={result}
            inputRows={view === 'excel' ? <MonthInputRows input={input} set={set} selected={month} /> : undefined}
            selected={month}
            onSelect={(i) => {
              setMonth(i)
              document.getElementById('payslip-anchor')?.scrollIntoView({ behavior: 'smooth' })
            }}
          />
          )}
        </Card>
        <Card id="summary" title={`${input.year}년 내 월급 한눈에`} subtitle={mode === 'compat' ? '엑셀과 같은 방식으로 계산' : '실제 방식으로 계산 (참고값)'}>
          {datesInvalid ? (
            <p className="rounded-xl border border-bad/40 bg-bad/10 p-4 text-sm font-medium text-ink" role="alert">
              마지막 근무일이 발령일보다 빠릅니다. 날짜를 고치면 계산됩니다.
            </p>
          ) : (
            <Summary r={result} onMode={setMode} />
          )}
          {!datesInvalid && result.warnings.length ? (
            <ul className="mt-4 space-y-1 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm text-ink" role="status">
              {result.warnings.map((w, i) => (
                <li key={i}>⚠ {w.message}</li>
              ))}
            </ul>
          ) : null}
          {datesInvalid ? null : (
            <div className="mt-5">
              <MonthlyChart r={result} selected={month} onSelect={setMonth} />
            </div>
          )}
        </Card>
        <Card id="payslip-anchor" title={<span id="payslip-title" tabIndex={-1} className="outline-none">{`${month + 1}월 급여명세서`}</span>} subtitle="항목 아래 작은 글씨가 그 금액이 나온 이유입니다">
          {datesInvalid ? (
            <p className="text-sm text-ink-soft">날짜를 고치면 명세서가 나옵니다.</p>
          ) : (
            <>
              <MonthPicker r={result} selected={month} onSelect={setMonth} />
              <div className="mt-4">
                <Payslip r={result} month={month} />
              </div>
            </>
          )}
          <details className={`no-print mt-5 rounded-xl border border-line px-4 ${datesInvalid ? 'hidden' : ''}`}>
            <summary className="flex min-h-12 cursor-pointer items-center font-medium text-ink">내 명세서와 맞춰보기</summary>
            <div className="pb-4">
              <SlipMatch r={result} month={month} input={input} mode={mode} set={set} onMode={setMode} />
            </div>
          </details>
        </Card>
          </>
        ) : (
          <>
        <Card id="summary" title={`${input.year}년 내 월급 한눈에`} subtitle={mode === 'compat' ? '엑셀과 같은 방식으로 계산' : '실제 방식으로 계산 (참고값)'}>
          {datesInvalid ? (
            <p className="rounded-xl border border-bad/40 bg-bad/10 p-4 text-sm font-medium text-ink" role="alert">
              마지막 근무일이 발령일보다 빠릅니다. 날짜를 고치면 계산됩니다.
            </p>
          ) : (
            <Summary r={result} onMode={setMode} />
          )}
          {!datesInvalid && result.warnings.length ? (
            <ul className="mt-4 space-y-1 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm text-ink" role="status">
              {result.warnings.map((w, i) => (
                <li key={i}>⚠ {w.message}</li>
              ))}
            </ul>
          ) : null}
          {datesInvalid ? null : (
            <div className="mt-5">
              <MonthlyChart r={result} selected={month} onSelect={setMonth} />
            </div>
          )}
        </Card>
        <Card id="settings" className="no-print" title="자세히 설정" subtitle="급여명세서와 맞춰 보려면 여기 값을 조정하세요">
          <DetailSettings input={input} set={set} mode={mode} />
        </Card>
        <Card id="payslip-anchor" title={<span id="payslip-title" tabIndex={-1} className="outline-none">{`${month + 1}월 급여명세서`}</span>} subtitle="항목 아래 작은 글씨가 그 금액이 나온 이유입니다">
          {datesInvalid ? (
            <p className="text-sm text-ink-soft">날짜를 고치면 명세서가 나옵니다.</p>
          ) : (
            <>
              <MonthPicker r={result} selected={month} onSelect={setMonth} />
              <div className="mt-4">
                <Payslip r={result} month={month} />
              </div>
            </>
          )}
          <details className={`no-print mt-5 rounded-xl border border-line px-4 ${datesInvalid ? 'hidden' : ''}`}>
            <summary className="flex min-h-12 cursor-pointer items-center font-medium text-ink">내 명세서와 맞춰보기</summary>
            <div className="pb-4">
              <SlipMatch r={result} month={month} input={input} mode={mode} set={set} onMode={setMode} />
            </div>
          </details>
        </Card>
        <Card id="table" title="12개월 전체 표" subtitle="월 이름을 누르면 그 달 명세서로 이동합니다. 옆으로 밀어서 보세요" className="print-break">
          {datesInvalid ? (
            <p className="text-sm text-ink-soft">날짜를 고치면 표가 나옵니다.</p>
          ) : (
          <MonthTable
            r={result}
            selected={month}
            onSelect={(i) => {
              setMonth(i)
              document.getElementById('payslip-anchor')?.scrollIntoView({ behavior: 'smooth' })
            }}
          />
          )}
        </Card>
          </>
        )}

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
        {SITE.name} v{SITE.version} · {datesInvalid ? '' : `연간 실수령 ${won(result.netPay.total)} · `}계산은 모두 이 브라우저 안에서 이뤄집니다
      </footer>

      <aside aria-label="이달 실수령 요약" className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 py-2 backdrop-blur sm:hidden">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-ink-soft">
            {isExample ? '예시 · ' : ''}
            {month + 1}월 실수령
            <span className="tabular block text-lg font-semibold text-ink">{datesInvalid ? '날짜 확인' : won(result.netPay.months[month])}</span>
          </span>
          <span className="text-right text-xs text-ink-soft">
            보통 달
            <span className="tabular block text-sm font-medium text-ink">{datesInvalid ? '-' : won(typicalNet(result))}</span>
          </span>
        </div>
      </aside>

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
