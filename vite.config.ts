import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * 카카오톡·문자 미리보기 그림은 절대 주소여야 뜬다.
 * 배포할 때 사이트 주소를 알면(GitHub Actions의 SITE_URL, Netlify가 넣어 주는 URL) og:image·og:url을 절대 주소로 바꾼다.
 * 주소를 모르면 index.html의 상대 주소(./og.png)를 그대로 둔다.
 */
function absoluteOgImage(): Plugin {
  const raw = process.env.SITE_URL || process.env.URL || ''
  const site = raw && !raw.endsWith('/') ? `${raw}/` : raw
  return {
    name: 'absolute-og-image',
    transformIndexHtml(html) {
      if (!/^https?:\/\//.test(site)) return html
      return html
        .replace('<meta property="og:image" content="./og.png" />', `<meta property="og:image" content="${site}og.png" />\n    <meta property="og:url" content="${site}" />`)
    },
  }
}

// 정적 배포(GitHub Pages 하위 경로 포함)를 위해 상대 경로로 빌드
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), absoluteOgImage()],
  // 조금 오래된 휴대폰 브라우저까지 (화면 스타일은 Tailwind v4 기준 iOS 15.4·Chrome 99 이상)
  build: { target: ['es2020', 'safari15', 'chrome99'] },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
