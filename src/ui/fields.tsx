import { useId, useState, type ReactNode } from 'react'

/** 입력칸이 도움말·오류 문구를 화면낭독기로 읽히도록 연결할 id 목록 */
function describedBy(id: string, hint?: ReactNode, error?: ReactNode): string | undefined {
  const ids = [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: ReactNode; error?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-err` : undefined} role="alert" className="text-sm font-medium text-bad">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={htmlFor ? `${htmlFor}-hint` : undefined} className="text-xs leading-relaxed text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

const inputCls =
  'h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/25 disabled:opacity-50'

export function Select<T extends string | number>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string
  hint?: ReactNode
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <select
        id={id}
        aria-describedby={describedBy(id, hint)}
        className={inputCls}
        value={String(value)}
        onChange={(e) => {
          const raw = e.target.value
          const found = options.find((o) => String(o.value) === raw)
          if (found) onChange(found.value)
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function NumberInput({
  label,
  hint,
  value,
  onChange,
  min = 0,
  max,
  suffix,
}: {
  label: string
  hint?: ReactNode
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
}) {
  const id = useId()
  // 입력 중(draft)에는 글자 그대로 두고(지우고 다시 쓰기 가능), 범위 맞추기는 칸을 벗어날 때
  const [draft, setDraft] = useState<string | null>(null)
  const text = draft ?? String(value)
  const commit = (raw: string) => {
    const n = Number(raw)
    const v = raw.trim() === '' || !Number.isFinite(n) ? min : n
    const c = Math.max(min, max !== undefined ? Math.min(max, v) : v)
    setDraft(null)
    if (c !== value) onChange(c)
  }
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="relative">
        <input
          id={id}
          aria-describedby={describedBy(id, hint)}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className={`${inputCls} tabular ${suffix ? 'pr-10' : ''}`}
          value={text}
          onFocus={() => setDraft(String(value))}
          onChange={(e) => {
            // 소수점 아래는 버린다 ('3.5' → 3, '35'가 되지 않게)
            const raw = e.target.value.split(/[.,]/)[0].replace(/[^0-9]/g, '')
            setDraft(raw)
            const n = Number(raw)
            if (raw !== '' && n >= min && (max === undefined || n <= max)) onChange(n)
          }}
          onBlur={(e) => commit(e.target.value)}
        />
        {suffix ? <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-soft">{suffix}</span> : null}
      </div>
    </Field>
  )
}

export function DateInput({
  label,
  hint,
  error,
  value,
  onChange,
  min,
  max,
}: {
  label: string
  hint?: ReactNode
  error?: ReactNode
  value: string
  onChange: (v: string) => void
  min?: string
  max?: string
}) {
  const id = useId()
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <input
        id={id}
        type="date"
        aria-describedby={describedBy(id, hint, error)}
        aria-invalid={error ? true : undefined}
        className={`${inputCls} ${error ? 'border-bad' : ''}`}
        value={value}
        min={min}
        max={max}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
    </Field>
  )
}

export function Segmented<T extends string | number | boolean>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string
  hint?: ReactNode
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5" role="radiogroup" aria-labelledby={id} aria-describedby={hint ? `${id}-hint` : undefined}>
      <span id={id} className="text-sm font-medium text-ink">
        {label}
      </span>
      <div className="flex flex-wrap gap-1 rounded-xl bg-sunken p-1">
        {options.map((o, idx) => {
          const active = o.value === value
          return (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active || (idx === 0 && !options.some((x) => x.value === value)) ? 0 : -1}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => {
                const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
                if (!step) return
                e.preventDefault()
                const next = (idx + step + options.length) % options.length
                onChange(options[next].value)
                const sib = e.currentTarget.parentElement?.children[next] as HTMLElement | undefined
                sib?.focus()
              }}
              className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-medium transition ${
                active ? 'bg-surface text-ink shadow-sm ring-1 ring-line' : 'text-ink-soft hover:text-ink'
              }`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
      {hint ? <p id={`${id}-hint`} className="text-xs leading-relaxed text-ink-soft">{hint}</p> : null}
    </div>
  )
}

export function YesNo({ label, hint, value, onChange }: { label: string; hint?: ReactNode; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Segmented
      label={label}
      hint={hint}
      value={value}
      onChange={onChange}
      options={[
        { value: true, label: '예' },
        { value: false, label: '아니요' },
      ]}
    />
  )
}


/** 금액 입력: 천 단위 쉼표로 보여주고 숫자만 받는다 */
export function MoneyInput({ label, hint, value, onChange, max = 100000000 }: { label: string; hint?: ReactNode; value: number; onChange: (v: number) => void; max?: number }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="relative">
        <input
          id={id}
          aria-describedby={describedBy(id, hint)}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className={`${inputCls} tabular pr-10`}
          value={value ? value.toLocaleString('ko-KR') : ''}
          placeholder="0"
          onChange={(e) => {
            const digits = e.target.value.replace(/[^0-9]/g, '')
            const v = digits ? Math.min(max, Number(digits)) : 0
            onChange(v)
          }}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-soft">원</span>
      </div>
    </Field>
  )
}
