import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { calculate, CURRENT_YEAR, defaultInput, getYearData, gradeLabel, man, TEACHER_TYPE_LABEL, won, type CalcMode } from './calc'
import { InputSteps, LiveResult } from './ui/InputSteps'
import { Button, Card, Notice } from './ui/layout'
import { ds } from './ui/ds'
import { GridInputs, MonthInputRows } from './ui/GridView'
import { Segmented } from './ui/fields'
import { useView, type InputView } from './ui/useView'
import { MonthlyChart } from './ui/MonthlyChart'
import { MonthTable } from './ui/MonthTable'
import { MonthPicker } from './ui/Payslip'
import { SlipView } from './ui/SlipView'
import { Scenarios } from './ui/Scenarios'
import { Summary } from './ui/Summary'
import { currentMonthIndex, nearestWorkedMonth } from './ui/util'
import { FlowCard, Hero } from './ui/Hero'
import { FutureCard } from './ui/FutureCard'
import { TabBar } from './ui/TabBar'
import { TAB_ORDER, type TabId } from './ui/tabs'
import { About } from './ui/About'
import { Faq } from './ui/Faq'
import { TaxLinks } from './ui/TaxLinks'
import { shareUrl } from './ui/persist'
import { useSalaryState } from './ui/useSalaryState'
import { SITE } from './ui/site'

/** 화면에 보이는 계산은 법령대로 계산하는 방식 하나다(2026-10-04 결정). 엑셀 재현 계산(compat)은 내부 검사용 */
const MODE: CalcMode = 'standard'

export default function App() {
  const { input, set, linkView, hasMine, keepShared, reset: resetState, backToMine, canRoll, rollToCurrent } = useSalaryState()
  const [view, setView] = useView()
  const [pickedMonth, setMonth] = useState(() => currentMonthIndex(input.year))
  const [printDate] = useState(() => new Date().toLocaleDateString('ko-KR'))
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const mode = MODE
  const result = useMemo(() => calculate(input, MODE), [input])
  // 고른 달에 근무하지 않았으면(발령 전·퇴직 후) 가장 가까운 근무한 달을 보여 준다
  const month = nearestWorkedMonth(result, pickedMonth)
  const datesInvalid = input.workStart > input.workEnd
  // 아무것도 바꾸지 않은 첫 화면: 보이는 금액이 예시임을 알린다
  const isExample = useMemo(() => !linkView && JSON.stringify(input) === JSON.stringify(defaultInput(input.year)), [input, linkView])
  // 처음 온 사람(예시 조건 그대로)은 입력부터, 한 번이라도 입력했거나 공유 링크로 온 사람은 한눈에부터
  const [tab, setTabState] = useState<TabId>(() => (isExample ? 'input' : 'glance'))
  const [dir, setDir] = useState<'right' | 'left'>('right')
  const [printAll, setPrintAll] = useState(false)
  const [slipView, setSlipView] = useState<'month' | 'year'>('month')
  const setTab = (t: TabId) => {
    if (t === tab) return
    setDir(TAB_ORDER.indexOf(t) > TAB_ORDER.indexOf(tab) ? 'right' : 'left')
    setTabState(t)
    window.scrollTo({ top: 0 })
  }
  const openSlip = () => {
    setSlipView('month')
    setTab('slip')
  }
  const linkSeen = useRef(linkView)
  useEffect(() => {
    // 공유 링크를 열면 결과부터 보여 준다
    if (linkView && !linkSeen.current) setTabState('glance')
    linkSeen.current = linkView
  }, [linkView])
  useEffect(() => {
    // 인쇄할 때는 한눈에·명세서·12개월 표를 모두 펼친다
    const before = () => flushSync(() => setPrintAll(true))
    const after = () => setPrintAll(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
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

  const grid = view === 'grid'
  const datesNotice = (
    <Notice tone="bad" role="alert" className="font-medium">
      마지막 근무일이 발령일보다 빠릅니다. 입력 탭에서 날짜를 고치면 계산됩니다.
    </Notice>
  )
  const warnings =
    !datesInvalid && result.warnings.length ? (
      <Notice tone="warn" role="status">
        <ul className="space-y-1">
          {result.warnings.map((w, i) => (
            <li key={i}>⚠ {w.message}</li>
          ))}
        </ul>
      </Notice>
    ) : null
  const tableCard = (withInputs: boolean) => (
    <Card
      id="table"
      title={withInputs ? `${input.year}년 12개월 급여` : '12개월 전체 표'}
      subtitle={withInputs ? '색칠된 줄은 달마다 직접 고르는 칸입니다. 옆으로 밀어서 보세요' : '월 이름을 누르면 그 달 명세서로 넘어갑니다. 옆으로 밀어서 보세요'}
      className="print-break"
    >
      {datesInvalid ? (
        <p className="text-body-sm text-ink-soft">날짜를 고치면 표가 나옵니다.</p>
      ) : (
        <MonthTable
          r={result}
          inputRows={withInputs ? <MonthInputRows input={input} set={set} selected={month} /> : undefined}
          selected={month}
          onSelect={(i) => {
            setMonth(i)
            if (!withInputs) setSlipView('month')
          }}
        />
      )}
    </Card>
  )

  const inputPanel = (
    <>
      {isExample ? (
        <Notice>
          지금 보이는 금액은 <strong>예시 조건</strong>(정교사·담임·기본 호봉)입니다. 아래에서 내 호봉부터 고르면 바로 내 금액으로 바뀝니다.
        </Notice>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="w-full max-w-sm">
          <Segmented<InputView>
            label="입력 화면"
            value={view}
            onChange={setView}
            options={[
              { value: 'easy', label: '차례로 답하기' },
              { value: 'grid', label: '한 화면에 모두' },
            ]}
          />
        </div>
        <p className="text-body-sm text-ink-soft">{grid ? '모든 조건을 한 화면에서 고릅니다. 호봉·재직년수는 1월 1일 기준' : '네 단계로 나눠 묻습니다. 1단계만 답해도 계산됩니다'}</p>
      </div>
      {grid ? (
        <>
          <Card id="basic" title="모든 조건" subtitle="고르는 즉시 아래 12개월 표와 실시간 결과가 바뀝니다">
            <GridInputs input={input} set={set} />
          </Card>
          {tableCard(true)}
        </>
      ) : (
        <InputSteps input={input} set={set} mode={mode} onDone={() => setTab('glance')} />
      )}
      <LiveResult r={result} month={month} invalid={datesInvalid} onGo={() => setTab('glance')} />
    </>
  )

  const glancePanel = (
    <>
      {datesInvalid ? datesNotice : <Hero r={result} month={month} onMonth={setMonth} example={isExample} />}
      {warnings}
      {datesInvalid ? null : (
        <>
          <Card id="chart" title="달마다 받는 돈" subtitle="막대를 누르면 그 달로 바뀝니다">
            <MonthlyChart r={result} selected={month} onSelect={setMonth} onOpenSlip={openSlip} />
          </Card>
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title={`${month + 1}월에 들어오고 나가는 돈`}>
              <FlowCard r={result} month={month} onOpenSlip={openSlip} />
            </Card>
            <Card id="summary" title={`${input.year}년 합계`}>
              <Summary r={result} />
            </Card>
          </div>
          {input.year === CURRENT_YEAR && getYearData(input.year).projection ? (
            <Card id="future" title="앞으로 내 월급은?" subtitle="해마다 호봉이 오르고 봉급표가 인상된다고 가정한 예상값">
              <FutureCard input={input} r={result} d={getYearData(input.year)} />
            </Card>
          ) : null}
        </>
      )}
    </>
  )

  const monthSlip = (
    <Card id="payslip-anchor" title={<span id="payslip-title" tabIndex={-1} className="outline-none">{`${month + 1}월 급여명세서`}</span>}>
      {datesInvalid ? (
        datesNotice
      ) : (
        <>
          <MonthPicker r={result} selected={month} onSelect={setMonth} />
          <div className="mt-5">
            <SlipView r={result} month={month} input={input} mode={mode} set={set} />
          </div>
        </>
      )}
    </Card>
  )
  const slipPanel = printAll ? (
    <>
      {monthSlip}
      {tableCard(false)}
    </>
  ) : (
    <>
      <div className="no-print w-full max-w-xs">
        <Segmented<'month' | 'year'>
          label="보기"
          value={slipView}
          onChange={setSlipView}
          options={[
            { value: 'month', label: '한 달' },
            { value: 'year', label: '12개월 표' },
          ]}
        />
      </div>
      <div key={slipView} className="animate-pop">
        {slipView === 'month' ? monthSlip : tableCard(false)}
      </div>
    </>
  )

  const morePanel = (
    <>
      <Card id="compare" title="이렇게 바뀌면?" subtitle="지금 조건에서 하나만 바꿨을 때 연간 실수령액 차이">
        <Scenarios input={input} mode={mode} />
      </Card>
      <Faq />
      <TaxLinks />
      <About />
    </>
  )

  const panels: Record<TabId, React.ReactNode> = { input: inputPanel, glance: glancePanel, slip: slipPanel, more: morePanel }

  return (
    <div className="min-h-dvh pb-24 sm:pb-0">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h1 className="text-title font-semibold text-ink sm:text-heading">{SITE.name}</h1>
            <p className="text-balance text-caption text-ink-soft sm:text-body-sm">
              {input.year}년 공무원 보수·수당 규정 기준 · 입력한 내용은 이 기기에만 저장
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <details className="relative">
              <summary className={`${ds.button.base} ${ds.button.secondary} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>공유</summary>
              <div className={`absolute left-0 z-50 mt-2 w-64 p-2 sm:left-auto sm:right-0 ${ds.floating}`}>
                <button type="button" className="block min-h-11 w-full rounded-control px-3 text-left text-body-sm text-ink hover:bg-sunken" onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; void share(false) }}>
                  계산기만 공유
                </button>
                <button type="button" className="block min-h-11 w-full rounded-control px-3 text-left text-body-sm text-ink hover:bg-sunken" onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; void share(true) }}>
                  내 조건 포함 공유
                  <span className="block text-caption text-ink-soft">호봉·수당·공제 등 입력한 내용이 링크에 담깁니다</span>
                </button>
              </div>
            </details>
            <Button onClick={() => window.print()}>인쇄·PDF</Button>
            <Button onClick={reset}>처음부터</Button>
          </div>
        </div>
      </header>
      <TabBar tab={tab} onTab={setTab} />

      {canRoll ? (
        <div className="no-print mx-auto mt-4 max-w-5xl px-4 sm:px-6">
          <Notice className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {CURRENT_YEAR}년 봉급표가 나왔습니다. 지금은 저장해 둔 {input.year}년 조건으로 계산하고 있습니다.
            </span>
            <Button variant="primary" onClick={rollToCurrent}>
              {CURRENT_YEAR}년으로 넘기기
            </Button>
          </Notice>
        </div>
      ) : null}
      {linkView ? (
        <div className="no-print mx-auto mt-4 max-w-5xl px-4 sm:px-6">
          <Notice className="flex flex-wrap items-center justify-between gap-3">
            <span>{hasMine ? '공유받은 조건으로 보고 있습니다. 내 입력은 그대로 보관되어 있습니다.' : '동료가 보낸 조건으로 계산한 결과입니다. 내 호봉으로 바꿔 보려면 입력 탭에서 고치세요.'}</span>
            <span className="flex gap-2">
              {hasMine ? <Button onClick={backToMine}>내 입력으로 돌아가기</Button> : null}
              <Button variant="primary" onClick={keepShared}>
                이 조건을 내 것으로
              </Button>
            </span>
          </Notice>
        </div>
      ) : null}

      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
        <p className="mb-4 hidden text-body-sm print:block">
          {TEACHER_TYPE_LABEL[input.teacherType]} · 1월 {gradeLabel(input.grade)} · 재직 {input.years}년 · {input.homeroom ? '담임' : '비담임'}
          {input.departmentHead ? ' · 부장' : ''} · 성과급 {input.bonusGrade ? `${input.bonusGrade}등급` : '없음'} · 출력일{' '}
          {printDate}
        </p>
        {printAll ? (
          <div className="space-y-5">
            {glancePanel}
            {slipPanel}
          </div>
        ) : (
          <div
            key={tab}
            id="tabpanel"
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
            className={`space-y-5 ${dir === 'right' ? 'animate-tab-from-right' : 'animate-tab-from-left'}`}
          >
            {panels[tab]}
          </div>
        )}
      </main>

      <footer className="border-t border-line py-6 text-center text-caption text-ink-soft">
        {SITE.name} v{SITE.version} · {datesInvalid ? '' : `연간 실수령 ${won(result.netPay.total)} · `}계산은 모두 이 브라우저 안에서 이뤄집니다
      </footer>

      {toast ? (
        <div role="status" aria-live="polite" className="no-print fixed inset-x-0 bottom-24 z-50 mx-auto flex w-fit max-w-[90vw] items-center gap-3 rounded-pill bg-ink px-4 py-2.5 text-body-sm text-surface shadow-float sm:bottom-4">
          {toast.text}
          {toast.undo ? (
            <button type="button" className="min-h-8 rounded-pill px-2 font-semibold underline underline-offset-4" onClick={toast.undo}>
              되돌리기
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
