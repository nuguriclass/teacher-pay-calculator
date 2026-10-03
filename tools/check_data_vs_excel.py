"""data/{연도}.json의 표가 엑셀 원본과 같은지 칸 단위로 대조한다.

사용법: python3 tools/check_data_vs_excel.py <엑셀 파일(수식 재계산된 것)> [src/data/2026.json]
- 집계표 B~G열: 호봉별 본봉 (올해 E열, 작년 C열, 재작년 G열)
- 집계표 AL~AR열: 호봉별 기준소득월액·기여금 (1~4월 AM·AN, 5~12월 AQ·AR)
- '… 근로소득 간이세액표' 시트: 월급여 구간별 공제가족 1~11명 세액
2026-10-03 실행 결과: 본봉 129칸, 기여금표 172칸, 간이세액표 7,117칸 모두 일치.
"""
import json, sys
import openpyxl

xlsx = sys.argv[1]
data_path = sys.argv[2] if len(sys.argv) > 2 else "src/data/2026.json"
d = json.load(open(data_path))
y = d["year"]
wb = openpyxl.load_workbook(xlsx, data_only=True)
bad = 0


def report(name, n, diffs):
    global bad
    bad += len(diffs)
    print(f"{name}: {n}칸 확인, 다른 칸 {len(diffs)}")
    for x in diffs[:20]:
        print("   ", x)


ws = wb["집계표"]
n, diffs = 0, []
for r in range(4, 80):
    g = ws.cell(r, 2).value
    if not isinstance(g, int):
        continue
    row = d["salary_table"].get(str(g))
    for col, key in ((5, f"base_{y}"), (3, f"base_{y-1}"), (7, f"base_{y-2}")):
        n += 1
        v = ws.cell(r, col).value
        if not row or v != row.get(key):
            diffs.append((g, key, v, row and row.get(key)))
report("본봉", n, diffs)

n, diffs = 0, []
rows = d["pension_table"]["rows"]
for r in range(5, 80):
    g = ws.cell(r, 38).value
    if not isinstance(g, (int, float)):
        continue
    row = rows.get(str(int(g)))
    for col, key in ((39, "std_income_jan_apr"), (40, "contribution_jan_apr"), (43, "std_income_may_dec"), (44, "contribution_may_dec")):
        n += 1
        v = ws.cell(r, col).value
        if not row or v is None or abs(v - row[key]) > 0.01:
            diffs.append((int(g), key, v, row and row.get(key)))
report("기여금표", n, diffs)

sheet = next(s for s in wb.sheetnames if "간이세액표" in s)
ws = wb[sheet]
byk = {r["from_k"]: r for r in d["income_tax"]["simplified_table"]}
n, diffs = 0, []
for r in range(4, ws.max_row + 1):
    a = ws.cell(r, 1).value
    if not isinstance(a, (int, float)):
        continue
    vals = [ws.cell(r, c).value for c in range(4, 15)]
    vals = [v if isinstance(v, (int, float)) else 0 for v in vals]
    row = byk.get(a)
    if not row:
        if any(vals):
            diffs.append((a, "행 없음"))
        continue
    for i, v in enumerate(vals):
        n += 1
        if abs(v - row["by_dependents"][i]) > 0.5:
            diffs.append((a, i + 1, v, row["by_dependents"][i]))
report(f"간이세액표({sheet})", n, diffs)

sys.exit(1 if bad else 0)
