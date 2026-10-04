/** 서비스 이름·문구 — 이름이 정해지면 여기만 바꾸면 된다 (결정 Q7 미정, 가칭) */
export const SITE = {
  name: '교사 월급 계산기',
  tagline: '호봉만 넣으면 올해 달마다 받을 실수령액이 나옵니다',
  sourceWorkbook: '2026년 교원봉급표 급여명세서프로그램 ver19',
  version: '0.6.0',
  /** src/verify/excel_fixtures.json의 조건 수 (tests/integrity.test.ts가 실제 개수와 같은지 확인) */
  fixtureCount: 36,
  /** tests/fixtures/excel_random.json의 무작위 대조 조건 수 (화면 안내용, 테스트가 실제 개수와 비교) */
  randomFixtureCount: 240,
}
