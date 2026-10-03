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

/** 요율을 소수 셋째 자리까지 그대로: 0.03595 → "3.595%" */
export function rate(r: number): string {
  return `${parseFloat((r * 100).toFixed(3))}%`
}

/** 41~50호봉은 '40호봉 + 근속가봉 n회' (교원 최고 호봉은 40호봉) */
export function gradeLabel(g: number): string {
  return g > 40 ? `40호봉+가봉${g - 40}` : `${g}호봉`
}
