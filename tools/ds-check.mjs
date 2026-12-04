// 디자인 시스템 지키기 검사 (docs/디자인-시스템.md). npm run verify에 들어 있다.
// 화면 코드(src/**/*.tsx, src/ui/**/*.ts)에서 토큰 밖의 색·글자 크기·둥글기·그림자·글자 굵기를 찾는다.
// 꼭 필요한 예외는 그 줄 끝에 `// ds-allow: 이유` 를 단다.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const files = []
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.tsx$/.test(f) || (/\.ts$/.test(f) && p.replaceAll('\\', '/').includes('/src/ui/'))) files.push(p)
  }
}
walk(join(root, 'src'))

const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black'
const RULES = [
  [/#[0-9a-fA-F]{3,8}\b(?![\w-])/, '색 값을 직접 쓰지 말고 토큰(bg-surface, text-ink-soft …)을 쓰세요'],
  [/\b(rgba?|hsla?|oklch)\(/, '색 값을 직접 쓰지 말고 토큰을 쓰세요'],
  [/(?<![\w-])text-(xs|sm|base|lg|xl|[2-9]xl)\b/, '글자 크기는 text-caption·label·body-sm·body·lead·title·heading·display·jumbo만'],
  [/(?<![\w-])rounded(-(none|xs|sm|md|lg|xl|2xl|3xl|full))?(?![\w-])/, '둥글기는 rounded-control·panel·card·pill만'],
  [/(?<![\w-])shadow(-(xs|sm|md|lg|xl|2xl|inner))?(?![\w-])/, '그림자는 shadow-thumb·shadow-float만 (떠 있는 것에만)'],
  [/(?<![\w-])(text|bg|border|ring|fill|stroke|rounded|shadow|outline|decoration)-\[/, '임의 값 대신 토큰을 쓰세요'],
  [new RegExp(`(?<![\\w-])(text|bg|border|ring|fill|stroke|from|via|to|outline|decoration|divide|placeholder)-(${PALETTE})(-\\d{2,3})?\\b`), 'Tailwind 기본 색 대신 토큰 색을 쓰세요'],
  [/(?<![\w-])font-(thin|extralight|light|bold|extrabold|black)\b/, '글자 굵기는 font-normal·medium·semibold만'],
  [/(?<![\w-])bg-(good|warn|bad)\/\d+/, '상태 바탕은 bg-good-soft·warn-soft·bad-soft (또는 Notice 컴포넌트)'],
]

let bad = 0
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split('\n')
  lines.forEach((line, i) => {
    if (line.includes('ds-allow')) return
    // 주석 줄과 SVG 속성 값(var(--c-…))은 건너뛴다
    const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '')
    for (const [re, msg] of RULES) {
      const m = code.match(re)
      if (m) {
        bad++
        console.log(`${relative(root, f)}:${i + 1}  '${m[0]}'  ${msg}`)
      }
    }
  })
}
if (bad) {
  console.log(`\n디자인 시스템 밖의 값 ${bad}곳. docs/디자인-시스템.md를 보고 토큰으로 바꾸세요.`)
  process.exit(1)
} else console.log(`디자인 시스템 검사 통과 (${files.length}개 파일)`)
