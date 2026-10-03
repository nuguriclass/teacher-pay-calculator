import { Component, type ReactNode } from 'react'
import { clearLocal } from './persist'

/** 계산 중 예기치 못한 오류가 나도 흰 화면 대신 복구 버튼을 보여준다 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-title font-semibold text-ink">계산 중 문제가 생겼습니다</h1>
        <p className="mt-2 text-body-sm text-ink-soft">저장된 입력 내용이 맞지 않을 수 있습니다. 아래 버튼을 누르면 처음 상태로 다시 시작합니다.</p>
        <button
          type="button"
          className="mt-6 min-h-11 rounded-control bg-accent px-5 font-medium text-on-accent"
          onClick={() => {
            clearLocal()
            window.location.hash = ''
            window.location.reload()
          }}
        >
          처음부터 다시 시작
        </button>
        <p className="mt-6 text-caption text-ink-soft">오류 내용: {this.state.error.message}</p>
      </div>
    )
  }
}
