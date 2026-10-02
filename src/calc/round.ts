/**
 * 엑셀 반올림 함수 재현.
 * 엑셀은 계산 결과를 유효숫자 15자리로 다룬 뒤 자릿수 함수를 적용한다.
 * (예: 2495600*0.6 같은 값이 1497359.9999999998로 흔들려도 엑셀은 1497360으로 본다)
 */

/** 엑셀처럼 유효숫자 15자리로 정규화 */
export function xl(x: number): number {
  if (!Number.isFinite(x) || x === 0) return x
  return Number.parseFloat(x.toPrecision(15))
}

function scale(digits: number): number {
  return Math.pow(10, -digits)
}

/** ROUNDDOWN(x, digits) — 0 방향으로 버림 */
export function roundDown(x: number, digits = 0): number {
  const v = xl(x)
  const s = scale(digits)
  const q = xl(Math.abs(v) / s)
  return Math.sign(v) * Math.floor(q) * s || 0
}

/** ROUNDUP(x, digits) — 0에서 멀어지는 방향으로 올림 */
export function roundUp(x: number, digits = 0): number {
  const v = xl(x)
  const s = scale(digits)
  const q = xl(Math.abs(v) / s)
  return Math.sign(v) * Math.ceil(q) * s || 0
}

/** ROUND(x, digits) — 0.5는 0에서 멀어지는 방향 */
export function round(x: number, digits = 0): number {
  const v = xl(x)
  const s = scale(digits)
  const q = xl(Math.abs(v) / s)
  return Math.sign(v) * Math.floor(q + 0.5) * s || 0
}

export function sum(xs: number[]): number {
  let t = 0
  for (const x of xs) t += x
  return xl(t)
}
