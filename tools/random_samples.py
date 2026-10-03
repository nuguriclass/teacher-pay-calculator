"""무작위 입력으로 엑셀 사본을 만든다 (정답지 밖의 조합에서도 1원 일치하는지 확인용).

사용법: python3 random_samples.py <개수> <시드> [edge]   (orig.xlsx가 있는 폴더에서 실행, samples/rNNN.xlsx 생성)
→ 각 사본 recalc → python3 extract_fixtures.py samples/meta_random.json random_fixtures.json
"""
import json, random, sys, datetime, os, importlib.util
import openpyxl

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("ms", os.path.join(here, "make_samples.py"))
src = open(os.path.join(here, "make_samples.py"), encoding="utf-8").read()
# make_samples.py의 MAP·ATT_COLS만 가져온다 (샘플 생성 부분은 실행하지 않음)
head = src.split("BASE = {")[0]
ns = {}
exec(head, ns)
MAP, ATT_COLS = ns["MAP"], ns["ATT_COLS"]

n = int(sys.argv[1]) if len(sys.argv) > 1 else 20
rnd = random.Random(int(sys.argv[2]) if len(sys.argv) > 2 else 1)
# 세 번째 인자 edge: 연중 발령·퇴직, 교감·교장·기간제 비중을 높여 경계 조합을 더 많이 만든다
EDGE = len(sys.argv) > 3 and "edge" in sys.argv[3]
# 세 번째 인자에 other가 있으면 27행 기타·기타1·2 수당도 채운다 (예: edge,other)
OTHER = len(sys.argv) > 3 and "other" in sys.argv[3]
# dates: 시작·종료일을 1일·2일·15일·말일처럼 경계 날짜로
DATES = len(sys.argv) > 3 and "dates" in sys.argv[3]
# raise: 집계표 F1 보수인상률도 무작위로 바꾼다 (엑셀식 화면의 '보수인상률' 입력 확인용)
RAISE = len(sys.argv) > 3 and "raise" in sys.argv[3]


def date(m, d):
    if DATES:
        last = (datetime.datetime(2026 + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1)).day
        d = rnd.choice([1, 1, 2, 15, last, last])
    return datetime.datetime(2026, m, d)


def sample():
    p_full = 0.3 if EDGE else 0.7
    start = date(1, 1) if rnd.random() < p_full else date(rnd.randint(1, 11), rnd.randint(1, 28))
    end = date(12, 31) if rnd.random() < p_full + 0.05 else date(rnd.randint(start.month, 12), rnd.randint(1, 28))
    if end < start:
        end = date(12, 31)
    return {
        "teacher_type": rnd.choice([1, 2, 3, 4] if EDGE else [1, 1, 1, 2, 3, 4]),
        "grade_minus_7": rnd.randint(1, 43),
        "years": rnd.randint(0, 40),
        "step_month_minus_1": rnd.randint(1, 12),
        "cert1_month": rnd.choice([13, 13, 13] + list(range(2, 13))),
        "prev_h2_months": rnd.randint(0, 7),
        "bonus_grade_code": rnd.randint(1, 4),
        "bonus_month": rnd.choice([13] + list(range(1, 13))),
        "seol_month": rnd.choice([1, 2]),
        "chuseok_month": rnd.choice([9, 10]),
        "homeroom_code": rnd.randint(1, 2),
        "head_code": rnd.randint(1, 2),
        "senior_code": rnd.choice([2, 2, 2, 1]),
        "pension_done_code": rnd.choice([2, 2, 2, 1]),
        "family_code": rnd.randint(1, 20),
        "research_code": rnd.randint(1, 16),
        "meal_code": rnd.randint(1, 9),
        "position_supp_code": rnd.randint(1, 5),
        "special_code": rnd.randint(1, 8),
        "tax_dependents_code": rnd.randint(1, 11),
        "tax_rate": rnd.choice([0.8, 1, 1.2]),
        "work_start": start,
        "work_end": end,
        "deduct_mutual": rnd.choice([0, 0, 100000, 300000]),
        "deduct_meal": rnd.choice([0, 0, 80000]),
        "deduct_club": rnd.choice([0, 10000]),
        "deduct_other": rnd.choice([0, 50000]),
        "attendance": [rnd.randint(0, 15) for _ in range(11)],
        # 27행 기타(달마다), 기타1·2 수당(매월 같음): 소득세 기준액에서 빼는 항목인지까지 확인
        "other_pay": [rnd.choice([0, 0, 0, rnd.randint(1, 50) * 10000]) for _ in range(12)] if OTHER else [0] * 12,
        "other1": rnd.choice([0, 30000, 100000]) if OTHER else 0,
        "other2": rnd.choice([0, 20000]) if OTHER else 0,
        "overtime_hours": [rnd.choice([0, 0, rnd.randint(1, 60)]) for _ in range(11)],
        **({"raise_rate": rnd.choice([0, 0.01, 0.017, 0.025, 0.03, 0.045, 0.05, 0.068, 0.1])} if RAISE else {}),
    }


meta = []
for i in range(1, n + 1):
    s = sample()
    wb = openpyxl.load_workbook("orig.xlsx")
    for k, (sheet, cell) in MAP.items():
        wb[sheet][cell] = s[k]
    ws = wb["급여명세서"]
    for col, v in zip(ATT_COLS, s["attendance"]):
        ws[f"{col}30"] = v
    for col, v in zip(ATT_COLS, s["overtime_hours"]):
        ws[f"{col}32"] = v
    if OTHER:
        for col, v in zip("CDEFGHIJKLMN", s["other_pay"]):
            ws[f"{col}27"] = v
        ws["C34"] = s["other1"]
        ws["C35"] = s["other2"]
    if RAISE:
        wb["집계표"]["F1"] = s["raise_rate"]
    fn = f"samples/r{i:03d}.xlsx"
    wb.save(fn)
    inp = {k: (v.strftime("%Y-%m-%d") if isinstance(v, datetime.datetime) else v) for k, v in s.items()}
    meta.append({"id": f"R{i:03d}", "name": f"무작위 {i}", "file": fn, "inputs": inp})
json.dump(meta, open("samples/meta_random.json", "w"), ensure_ascii=False, indent=1)
print("made", len(meta))
