/**
 * 디자인 시스템 조합표 (docs/디자인-시스템.md).
 * 화면을 새로 만들 때는 여기 이름을 먼저 쓰고, 없으면 여기에 추가한 뒤 쓴다.
 * 토큰(색·글자·둥글기·그림자)은 src/index.css의 @theme에 있다.
 */

/** 입력 칸 높이: 기본 44px(손가락), 촘촘한 표·격자 40px, 표 안 32px. 글자는 항상 16px 이상(아이폰 확대 방지) */
const controlBase =
  'w-full min-w-0 rounded-control border border-line bg-surface text-ink outline-none transition-colors duration-150 ease-out placeholder:text-ink-faint hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/25 disabled:opacity-50 aria-[invalid=true]:border-bad'

export const ds = {
  control: `${controlBase} h-11 px-3 text-body`,
  controlCompact: `${controlBase} h-10 px-2.5 text-body`,
  controlCell: `${controlBase} h-8 px-1 text-body-sm`,
  /** 칸 옆 단위(원·%·년) */
  unit: 'pointer-events-none absolute inset-y-0 right-3 flex items-center text-body-sm text-ink-soft',

  label: 'text-body-sm font-medium text-ink',
  labelCompact: 'text-label font-medium text-ink',
  hint: 'text-caption text-ink-soft',
  error: 'text-caption font-medium text-bad',
  /** 묶음 제목(엑셀처럼 화면의 열 이름 등) */
  eyebrow: 'text-caption font-semibold tracking-wide text-ink-soft',

  button: {
    base: 'inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-3.5 text-body-sm font-medium transition duration-150 ease-out active:scale-[0.97] disabled:opacity-50',
    primary: 'bg-accent text-on-accent hover:bg-accent-strong',
    secondary: 'bg-surface text-ink ring-1 ring-line hover:bg-sunken hover:ring-line-strong',
    quiet: 'text-ink-soft hover:bg-sunken hover:text-ink',
  },
  link: 'font-medium text-accent underline underline-offset-4 hover:text-accent-strong',

  /** 둥글기 역할: 카드(16) > 안쪽 묶음(12) > 칸·버튼(8) > 알약 */
  card: 'rounded-card border border-line bg-surface',
  panel: 'rounded-panel border border-line',
  well: 'rounded-panel bg-sunken',

  segmentedTrack: 'flex flex-wrap gap-1 rounded-panel bg-sunken p-1',
  segmentedItem: 'min-h-10 flex-1 rounded-control px-3 text-body-sm font-medium transition-colors duration-150 ease-out',
  segmentedOn: 'bg-surface text-ink shadow-thumb ring-1 ring-line',
  segmentedOff: 'text-ink-soft hover:text-ink',

  /** 직접 고르는 칸이 있는 표 줄(엑셀의 입력 칸) */
  fieldRow: 'bg-field',

  notice: {
    base: 'rounded-panel border p-3 text-body-sm text-ink',
    info: 'border-accent/30 bg-accent-soft',
    good: 'border-good/30 bg-good-soft',
    warn: 'border-warn/30 bg-warn-soft',
    bad: 'border-bad/30 bg-bad-soft',
  },

  floating: 'rounded-panel border border-line bg-surface shadow-float',
} as const

export type Tone = 'info' | 'good' | 'warn' | 'bad'
