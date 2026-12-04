# 교사 월급 계산기

## [웹앱 바로 실행](https://nuguriclass.github.io/teacher-pay-calculator/)

**접속 주소: https://nuguriclass.github.io/teacher-pay-calculator/**

설치 없이 PC·휴대폰 브라우저에서 사용할 수 있습니다. 호봉·재직년수·수당 조건으로 월별 실수령 예상액을 확인하세요.

[![검사 후 GitHub Pages 배포](https://github.com/nuguriclass/teacher-pay-calculator/actions/workflows/deploy.yml/badge.svg)](https://github.com/nuguriclass/teacher-pay-calculator/actions/workflows/deploy.yml)

### 이번에 바뀐 점

- 나이스 상여누계 / 12 방식으로 소득세 예상액 계산
- 월별 가족수당·공제가족·징수율 변경
- 개인 연금·보험 고지액, 월별 공제와 추징·환급 입력
- 6월 시간외 정액수당 계산 오류 수정

새 설정: **입력 → 세금·공제 → 월별 가족·고지액·정산 설정**

계산은 예상값입니다. 실제 원천징수는 학교 세금내역·고지액을 확인하세요. [검증 요약](docs/세금공제_검증결과_2026-12-04.md)

입력은 브라우저에 저장되며 서버로 보내지 않습니다. 조건 공유 링크에는 입력값이 포함됩니다.

## 처음 실행 (내 컴퓨터에서 보기)

Node.js 20 이상이 필요합니다 (https://nodejs.org 에서 LTS 설치). OneDrive 폴더 안에서 `npm install`을 하지 말고, 먼저 `C:\teacher-pay` 같은 일반 폴더로 복사하세요(node_modules 동기화 방지).

```bash
npm ci             # 처음 한 번 (package-lock.json 그대로 설치)
npm run dev        # http://localhost:5173 에서 열림
```

## 검사·빌드

```bash
npm test           # 엑셀 1원 일치 + 무결성 테스트
npm run verify     # 테스트 + 타입 검사 + 린트 + 빌드를 한 번에 (배포 전 검사와 같음)
npm run build      # dist/ 폴더에 배포용 파일 생성
npm run preview    # 빌드 결과를 http://localhost:4173 에서 확인
```

### 화면 동작 점검 (선택)

`tools/e2e.mjs`는 실제 브라우저로 18가지 동작(호봉 변경, 저장 유지, 공유 링크, 되돌리기, 검증 화면 등)을 확인합니다. Playwright가 필요합니다.

```bash
npm i -D playwright && npx playwright install chromium
npm run build && npx vite preview --port 4173 &
node tools/e2e.mjs            # 동작 51항목
npm i -D axe-core && node tools/a11y.mjs   # 접근성 (위반 0건이 기준)
```

## 배포 (하나 고르기)

`dist/` 폴더는 정적 파일뿐이라 어디든 올리면 됩니다. 상대 경로로 빌드되므로 하위 경로에 올려도 동작합니다.

| 방법 | 비용 | 하는 일 |
| --- | --- | --- |
| **GitHub Pages (권장)** | 무료 | 이 폴더를 GitHub 저장소로 올리고 Settings → Pages → Source를 "GitHub Actions"로 바꾸면 Actions 탭에서 `.github/workflows/deploy.yml`을 실행(Run workflow)해 빌드·배포. main 변경 시 자동 검사·배포합니다. `ci.yml`은 올릴 때마다 검사만 |
| Netlify | 무료 | app.netlify.com 에서 저장소 연결, Build command `npm run build`, Publish directory `dist` (`netlify.toml` 포함되어 있음) |
| Vercel | 무료 | vercel.com 에서 저장소 연결, Framework "Vite" 자동 인식 |
| 수동 | 무료 | `npm run build` 후 `dist/` 폴더를 Netlify Drop(app.netlify.com/drop)에 끌어다 놓기 |

## 미리보기 그림 (카카오톡·문자)

GitHub Pages(워크플로가 `SITE_URL`을 넣음)와 Netlify(`URL`을 넣음)는 빌드 때 `og:image`를 절대 주소로 자동으로 바꿉니다(`vite.config.ts`). 그 밖의 곳은 `SITE_URL=https://내주소/ npm run build`. 그림 원본은 `tools/og.html`.

## 폴더 구조

```
src/calc/      계산 엔진 (화면과 분리된 순수 함수)
  compat.ts    엑셀 호환 계산 + 월별 실제 방식 (특이점마다 [엑셀 특이점] 주석)
  data.ts      연도별 기준 데이터 접근 (VLOOKUP 근사 일치 재현)
  explain.ts   항목 이름, "왜 이 금액?" 설명 문장
  family.ts    가족수당 도우미 (인사혁신처 현행 금액)
  defaults.ts  첫 화면 기본값
src/data/2026.json   호봉표·기여금표·수당 단가·초과근무 단가·성과급·간이세액표
src/ui/        화면 (React + Tailwind)
src/verify/    엑셀 정답지(excel_fixtures.json)와 브라우저 내 검증 실행기
tests/         Vitest 테스트
tools/make_samples.py, extract_fixtures.py  엑셀에서 정답지를 다시 만드는 스크립트
docs/rules/    계산 규칙과 엑셀 특이점 설명
```

## 매년 1월에 할 일

`tools/new-year.md`를 따른다. 요약: `node tools/new-year.mjs 2027 0.035` → 새 파일의 `_needs_review` 목록을 고시 값으로 채우며 지우기 → `npm run verify`. 코드는 고치지 않는다.

## 개인정보

입력값은 서버로 보내지 않습니다. 브라우저 저장소(localStorage)와 공유 링크의 `#` 뒷부분에만 담기며, `#` 뒷부분은 웹서버에도 전송되지 않습니다.
