/**
 * 입력값 보관: URL(공유 링크)과 브라우저 저장소(다시 열었을 때 복원).
 * 서버로는 아무것도 보내지 않는다 (CLAUDE.md 규칙 5).
 */
import { defaultInput, type CalcMode, type SalaryInput } from '../calc'

const STORAGE_KEY = 'teacher-pay:v1'

export interface Saved {
  input: SalaryInput
  mode: CalcMode
}

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  const bin = atob(b64)
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/** 기본값과 다른 항목만 담는다 → 링크가 짧아진다 */
function diffFromDefault(input: SalaryInput): Partial<SalaryInput> {
  const def = defaultInput(input.year) as unknown as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(input)) {
    if (JSON.stringify(v) !== JSON.stringify(def[k])) out[k] = v
  }
  return out as Partial<SalaryInput>
}

/** 저장된 값을 현재 스키마에 맞춰 안전하게 복원 (모르는 키·잘못된 타입은 버린다) */
export function sanitize(partial: unknown, year?: number): SalaryInput {
  const base = defaultInput(year ?? 2026)
  if (!partial || typeof partial !== 'object') return base
  const src = partial as Record<string, unknown>
  const out = { ...base } as unknown as Record<string, unknown>
  for (const [k, def] of Object.entries(base)) {
    const v = src[k]
    if (v === undefined) continue
    if (Array.isArray(def)) {
      if (Array.isArray(v) && v.length === def.length && v.every((x) => typeof x === 'number' && Number.isFinite(x))) out[k] = v
    } else if (def === null || typeof def === typeof v || v === null) {
      if (typeof v === 'number' && !Number.isFinite(v)) continue
      out[k] = v
    }
  }
  const r = out as unknown as SalaryInput
  r.grade = clamp(Math.round(r.grade), 8, 50)
  r.years = clamp(Math.round(r.years), 0, 45)
  r.taxDependents = clamp(Math.round(r.taxDependents), 1, 11)
  if (![0.8, 1, 1.2].includes(r.taxRate)) r.taxRate = 1
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.workStart)) r.workStart = base.workStart
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.workEnd)) r.workEnd = base.workEnd
  if (!['regular', 'fixedTerm', 'vicePrincipal', 'principal'].includes(r.teacherType)) r.teacherType = 'regular'
  if (r.bonusGrade !== null && !['S', 'A', 'B'].includes(r.bonusGrade)) r.bonusGrade = null
  return r
}

function clamp(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo
  return Math.min(hi, Math.max(lo, n))
}

export function encodeShare(saved: Saved): string {
  const payload = { v: 1, m: saved.mode === 'standard' ? 's' : 'c', d: diffFromDefault(saved.input), y: saved.input.year }
  return toBase64Url(JSON.stringify(payload))
}

export function decodeShare(code: string): Saved | null {
  try {
    const p = JSON.parse(fromBase64Url(code)) as { v?: number; m?: string; d?: unknown; y?: number }
    if (p.v !== 1) return null
    return { input: sanitize(p.d, p.y), mode: p.m === 's' ? 'standard' : 'compat' }
  } catch {
    return null
  }
}

export function readFromUrl(): Saved | null {
  try {
    const m = /[#&]s=([A-Za-z0-9_-]+)/.exec(window.location.hash)
    return m ? decodeShare(m[1]) : null
  } catch {
    return null
  }
}

export function shareUrl(saved: Saved): string {
  const u = new URL(window.location.href)
  u.hash = `s=${encodeShare(saved)}`
  return u.toString()
}

export function loadLocal(): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as { input?: unknown; mode?: string }
    return { input: sanitize(p.input), mode: p.mode === 'standard' ? 'standard' : 'compat' }
  } catch {
    return null
  }
}

export function saveLocal(saved: Saved): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
  } catch {
    /* 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 조용히 넘어간다 */
  }
}

export function clearLocal(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* noop */
  }
}
