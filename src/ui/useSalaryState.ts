import { useCallback, useEffect, useState } from 'react'
import { CURRENT_YEAR, defaultInput, type CalcMode, type SalaryInput } from '../calc'
import { rollToYear } from './util'
import { clearLocal, loadLocal, readFromUrl, saveLocal } from './persist'

/** 주소의 #s= 공유 조건을 지운다 (새로고침해도 내 수정이 유지되도록) */
function clearHash() {
  try {
    history.replaceState(null, '', window.location.pathname + window.location.search)
  } catch {
    /* noop */
  }
}

function initialState(): { input: SalaryInput; mode: CalcMode; fromLink: boolean } {
  const fromUrl = readFromUrl()
  if (fromUrl) {
    clearHash()
    return { ...fromUrl, fromLink: true }
  }
  const local = loadLocal()
  if (local) return { ...local, fromLink: false }
  return { input: defaultInput(), mode: 'compat', fromLink: false }
}

/**
 * 화면 상태: 입력값·계산 방식과 저장·공유 규칙.
 * - 처음 열 때: 공유 링크(#s=) > 이 기기 저장값 > 기본값
 * - 공유 링크로 연 동안(linkView)은 내 저장값을 덮어쓰지 않는다. 값을 고치거나 keepShared()를 부르면 내 것으로 저장
 * - reset()은 저장값을 지우고, 되돌리기 함수를 돌려준다
 */
export function useSalaryState() {
  const [init] = useState(initialState)
  const [input, setInput] = useState<SalaryInput>(init.input)
  const [mode, setMode] = useState<CalcMode>(init.mode)
  const [linkView, setLinkView] = useState(init.fromLink)
  // 이 기기에 저장된 내 입력이 있는지 (처음 온 동료에게는 '내 입력으로 돌아가기'를 보이지 않는다)
  const [hasMine, setHasMine] = useState(() => loadLocal() !== null)

  const set = useCallback((patch: Partial<SalaryInput>) => {
    setLinkView(false)
    setInput((prev) => ({ ...prev, ...patch }))
  }, [])

  useEffect(() => {
    if (!linkView) saveLocal({ input, mode })
  }, [input, mode, linkView])
  // (hasMine은 공유 링크를 열 때마다 다시 확인한다: 위 onHash)

  // 열린 탭에 공유 링크를 붙여넣은 경우(주소의 # 부분만 바뀜)에도 적용
  useEffect(() => {
    const onHash = () => {
      const shared = readFromUrl()
      if (!shared) return
      clearHash()
      setHasMine(loadLocal() !== null)
      setInput(shared.input)
      setMode(shared.mode)
      setLinkView(true)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const reset = (): (() => void) => {
    // 공유받은 조건을 보는 중이면 '내 입력'을 되돌릴 대상으로 삼는다
    const prev = linkView ? (loadLocal() ?? { input: defaultInput(), mode: 'compat' as CalcMode }) : { input, mode }
    clearLocal()
    setLinkView(false)
    setInput(defaultInput())
    setMode('compat')
    return () => {
      setInput(prev.input)
      setMode(prev.mode)
    }
  }

  const backToMine = () => {
    const local = loadLocal()
    setInput(local?.input ?? defaultInput())
    setMode(local?.mode ?? 'compat')
    setLinkView(false)
  }

  // 저장된 입력이 작년 것이고 새해 기준표가 나왔으면 넘기기를 제안한다
  const canRoll = !linkView && input.year < CURRENT_YEAR
  const rollToCurrent = () => {
    setInput(rollToYear(input, CURRENT_YEAR))
    setLinkView(false)
  }

  return { input, mode, setMode, set, linkView, hasMine, keepShared: () => setLinkView(false), reset, backToMine, canRoll, rollToCurrent }
}
