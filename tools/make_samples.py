"""엑셀 ver19에 입력 조합을 넣은 사본 30개를 만든다. (재계산은 recalc.py로 별도 실행)"""
import json, copy, datetime, warnings
import openpyxl
warnings.filterwarnings("ignore")

# 입력 셀 매핑 (급여명세서 시트 기준, 집계표는 접두사)
MAP = {
    "teacher_type":        ("집계표", "M39"),   # 1 정교사 2 기간제 3 교감 4 교장
    "grade_minus_7":       ("급여명세서", "Y3"), # D3 = Y3+7 → 호봉
    "years":               ("급여명세서", "D4"),
    "step_month_minus_1":  ("집계표", "I18"),   # D5 = I18+1 (12 → 13 = 해당없음)
    "cert1_month":         ("급여명세서", "O5"), # 1정 반영월, 13 = 없음
    "prev_h2_months":      ("급여명세서", "D6"), # 전년 7~12월 수령 개월, 7 = 코드(정근 0)
    "bonus_grade_code":    ("급여명세서", "AA3"),# 1 S 2 A 3 B 4 없음
    "bonus_month":         ("급여명세서", "G4"), # 13 = 없음
    "seol_month":          ("급여명세서", "J3"),
    "chuseok_month":       ("급여명세서", "J4"),
    "homeroom_code":       ("급여명세서", "AC3"),# 1 Y 2 N
    "head_code":           ("급여명세서", "AC4"),# 1 Y 2 N
    "senior_code":         ("급여명세서", "AB5"),# 1 Y 2 N
    "pension_done_code":   ("급여명세서", "AC6"),# 1 Y 2 N
    "family_code":         ("급여명세서", "AA5"),# 1=0, n=n만원
    "research_code":       ("급여명세서", "AB6"),
    "meal_code":           ("급여명세서", "AB9"),
    "position_supp_code":  ("급여명세서", "AB10"),
    "special_code":        ("급여명세서", "B29"),
    "tax_dependents_code": ("급여명세서", "B37"),# 열 = B37+1 → 가족수 = B37
    "tax_rate":            ("급여명세서", "O6"),
    "work_start":          ("급여명세서", "M1"),
    "work_end":            ("급여명세서", "O1"),
    "deduct_mutual":       ("급여명세서", "C43"),
    "deduct_meal":         ("급여명세서", "C44"),
    "deduct_club":         ("급여명세서", "C45"),
    "deduct_other":        ("급여명세서", "C46"),
}
ATT_COLS = "DEFGHIJKLMN"  # D30..N30 전월 출근일수(2~12월), D32..N32 초과근무시간

BASE = {
    "teacher_type": 1, "grade_minus_7": 2, "years": 14, "step_month_minus_1": 12, "cert1_month": 13,
    "prev_h2_months": 7, "bonus_grade_code": 4, "bonus_month": 13, "seol_month": 2, "chuseok_month": 9,
    "homeroom_code": 1, "head_code": 2, "senior_code": 2, "pension_done_code": 2, "family_code": 1,
    "research_code": 7, "meal_code": 4, "position_supp_code": 1, "special_code": 8, "tax_dependents_code": 2,
    "tax_rate": 1, "work_start": datetime.datetime(2026, 1, 1), "work_end": datetime.datetime(2026, 12, 31),
    "deduct_mutual": 0, "deduct_meal": 0, "deduct_club": 0, "deduct_other": 0,
    "attendance": [0, 5, 15, 15, 15, 15, 10, 7, 15, 15, 15],  # 2월..12월
    "overtime_hours": [0] * 11,
}

def S(**kw):
    s = copy.deepcopy(BASE); s.update(kw); return s

samples = [
 ("S01 기본(정교사 9호봉 14년 담임)", S()),
 ("S02 신규 1년차 8호봉, 전년 6개월 수령", S(grade_minus_7=1, years=1, prev_h2_months=6, homeroom_code=2, research_code=2)),
 ("S03 정교사 15호봉 5년차 담임, 3월 승급", S(grade_minus_7=8, years=5, step_month_minus_1=2, prev_h2_months=6)),
 ("S04 정교사 20호봉 10년차 부장, 정근 50% 진입", S(grade_minus_7=13, years=10, head_code=1, homeroom_code=2, prev_h2_months=6)),
 ("S05 정교사 26호봉 16년차, 성과급 S 9월", S(grade_minus_7=19, years=16, bonus_grade_code=1, bonus_month=9, prev_h2_months=6)),
 ("S06 정교사 26호봉 16년차, 성과급 A 9월", S(grade_minus_7=19, years=16, bonus_grade_code=2, bonus_month=9, prev_h2_months=6)),
 ("S07 정교사 26호봉 16년차, 성과급 B 9월", S(grade_minus_7=19, years=16, bonus_grade_code=3, bonus_month=9, prev_h2_months=6)),
 ("S08 정교사 30호봉 20년차, 추가가산금 진입", S(grade_minus_7=23, years=20, prev_h2_months=6)),
 ("S09 정교사 35호봉 25년차, 추가가산금 3만", S(grade_minus_7=28, years=25, prev_h2_months=6)),
 ("S10 정교사 40호봉 30년차 원로교사", S(grade_minus_7=33, years=30, senior_code=1, prev_h2_months=6, homeroom_code=2)),
 ("S11 정교사 45호봉 35년차 기여금 완료", S(grade_minus_7=38, years=35, pension_done_code=1, prev_h2_months=6, homeroom_code=2)),
 ("S12 정교사 50호봉 40년차(상한)", S(grade_minus_7=43, years=40, prev_h2_months=6, homeroom_code=2)),
 ("S13 교감 30호봉 22년차", S(teacher_type=3, grade_minus_7=23, years=22, homeroom_code=2, prev_h2_months=6)),
 ("S14 교감 32호봉 24년차 성과급 S 9월", S(teacher_type=3, grade_minus_7=25, years=24, homeroom_code=2, bonus_grade_code=1, bonus_month=9, prev_h2_months=6)),
 ("S15 교장 35호봉 27년차", S(teacher_type=4, grade_minus_7=28, years=27, homeroom_code=2, prev_h2_months=6)),
 ("S16 교장 38호봉 30년차 성과급 A 9월", S(teacher_type=4, grade_minus_7=31, years=30, homeroom_code=2, bonus_grade_code=2, bonus_month=9, prev_h2_months=6)),
 ("S17 기간제 12호봉 3년차", S(teacher_type=2, grade_minus_7=5, years=3, prev_h2_months=6)),
 ("S18 기간제 18호봉 8년차 성과급 B 9월", S(teacher_type=2, grade_minus_7=11, years=8, bonus_grade_code=3, bonus_month=9, prev_h2_months=6)),
 ("S19 가족수당 배우자+자녀2 (14만)", S(family_code=14, prev_h2_months=6)),
 ("S20 가족수당 배우자 4만", S(family_code=4, prev_h2_months=6)),
 ("S21 1정 연수 후 9월 호봉 반영", S(grade_minus_7=5, years=3, cert1_month=9, prev_h2_months=6, research_code=2)),
 ("S22 3월 1일 발령(중도 시작)", S(grade_minus_7=1, years=0, prev_h2_months=7, work_start=datetime.datetime(2026, 3, 1), homeroom_code=2, research_code=2)),
 ("S23 8월 31일 퇴직(중도 종료)", S(grade_minus_7=33, years=30, prev_h2_months=6, work_end=datetime.datetime(2026, 8, 31), homeroom_code=2)),
 ("S24 초과근무 매월 20시간", S(prev_h2_months=6, overtime_hours=[20] * 11)),
 ("S25 초과근무 변동 + 출근일수 변동", S(prev_h2_months=6, overtime_hours=[0, 10, 30, 5, 0, 57, 0, 12, 8, 40, 15], attendance=[0, 3, 12, 15, 10, 15, 20, 5, 15, 14, 15])),
 ("S26 학교 공제 입력(공제비·급식비·상조회비·기타)", S(prev_h2_months=6, deduct_mutual=300000, deduct_meal=80000, deduct_club=10000, deduct_other=50000)),
 ("S27 소득세 공제가족 4명, 징수율 120%", S(prev_h2_months=6, tax_dependents_code=4, tax_rate=1.2)),
 ("S28 소득세 공제가족 1명, 징수율 80%", S(prev_h2_months=6, tax_dependents_code=1, tax_rate=0.8)),
 ("S29 보건교사 수당 + 보전및직책 코드5", S(prev_h2_months=6, special_code=3, position_supp_code=5, homeroom_code=2)),
 ("S30 설 1월·추석 10월(명절 월 변경), 급식비 코드 6", S(prev_h2_months=6, seol_month=1, chuseok_month=10, meal_code=6)),

 # 2026-10-03 추가: 연중 늦게 시작·중간에 끝나는 경우 (기여금 이월 로직 확인)
 ("S31 9월 1일 발령 정교사", S(grade_minus_7=2, years=1, prev_h2_months=7, work_start=datetime.datetime(2026, 9, 1), homeroom_code=2, research_code=2)),
 ("S32 10월 1일 발령 정교사", S(grade_minus_7=2, years=1, prev_h2_months=7, work_start=datetime.datetime(2026, 10, 1), homeroom_code=2, research_code=2)),
 ("S33 9월 1일 기간제", S(teacher_type=2, grade_minus_7=8, years=5, prev_h2_months=7, work_start=datetime.datetime(2026, 9, 1))),
 ("S34 3월 10일 발령(월 중간 시작)", S(grade_minus_7=1, years=0, prev_h2_months=7, work_start=datetime.datetime(2026, 3, 10), homeroom_code=2, research_code=2)),
 ("S35 5월 15일 퇴직(월 중간 종료)", S(grade_minus_7=20, years=18, prev_h2_months=6, work_end=datetime.datetime(2026, 5, 15))),
 ("S36 12월 승급", S(grade_minus_7=10, years=8, step_month_minus_1=11, prev_h2_months=6)),
]
assert len(samples) == 36

meta = []
for i, (name, s) in enumerate(samples, 1):
    wb = openpyxl.load_workbook("orig.xlsx")
    for k, (sheet, cell) in MAP.items():
        wb[sheet][cell] = s[k]
    ws = wb["급여명세서"]
    for col, v in zip(ATT_COLS, s["attendance"]):
        ws[f"{col}30"] = v
    for col, v in zip(ATT_COLS, s["overtime_hours"]):
        ws[f"{col}32"] = v
    fn = f"samples/s{i:02d}.xlsx"
    wb.save(fn)
    inp = {k: (v.strftime("%Y-%m-%d") if isinstance(v, datetime.datetime) else v) for k, v in s.items()}
    meta.append({"id": f"S{i:02d}", "name": name, "file": fn, "inputs": inp})
json.dump(meta, open("samples/meta.json", "w"), ensure_ascii=False, indent=1)
print("made", len(meta))
