/** 화면 표시용 숫자 서식 (계산 아님) */
export function won(n: number): string {
  if (!Number.isFinite(n)) return '-'
  return `${Math.round(n).toLocaleString('ko-KR')}원`
}

export function num(n: number): string {
  if (!Number.isFinite(n)) return '-'
  return Math.round(n).toLocaleString('ko-KR')
}

/** 만원 단위 요약: 3,148,320 → "315만" */
export function man(n: number): string {
  if (!Number.isFinite(n)) return '-'
  return `${Math.round(n / 10000).toLocaleString('ko-KR')}만`
}

export function pct(r: number): string {
  return `${Math.round(r * 1000) / 10}%`
}
