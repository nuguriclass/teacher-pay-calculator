"""재계산된 엑셀 사본(samples/sNN.xlsx)에서 정답지(excel_fixtures.json)를 뽑는다.

순서: python3 make_samples.py → (각 사본) python3 recalc.py samples/sNN.xlsx → python3 extract_fixtures.py
recalc.py는 LibreOffice로 수식을 다시 계산한다 (/mnt/skills/public/xlsx/scripts/recalc.py 또는 같은 역할 스크립트).
급여명세서 시트: 10~48행이 항목, C~N열이 1~12월, O열이 연 합계, C49가 월평균 실수령액, F1이 교원 종류 표시.
"""
import json, sys
import openpyxl

ROWS = {
    "호봉": 10, "년수": 11, "만근일수": 12, "근무일수": 13, "기본급": 14, "정근수당": 15, "정근수당가산금": 16,
    "정근수당추가가산금": 17, "교원성과급": 18, "정액급식비": 19, "명절휴가비": 20, "교직수당": 21,
    "담임수당(직급보조비)": 22, "부장수당(교장관리수당)": 23, "보전및직책": 24, "가족수당": 25, "교원연구비": 26,
    "기타": 27, "원로교사수당": 28, "특수교사등수당": 29, "시간외정액수당": 31, "초과근무수당": 33,
    "기타1수당": 34, "기타2수당": 35, "지급합계": 36, "소득세": 37, "지방소득세": 38, "기여금(국민연금)": 39,
    "건강보험료": 40, "장기요양보험": 41, "고용보험료": 42, "교직원공제비": 43, "학교급식비": 44, "상조회비": 45,
    "기타공제": 46, "공제합계": 47, "실수령액": 48,
}


WARN = []


def num(v, where=""):
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return v
    if isinstance(v, str) and v.startswith("#"):  # #REF!, #VALUE! 등 엑셀 오류는 0으로 두되 알린다
        WARN.append(f"{where}: {v}")
    return 0


def extract(path):
    ws = openpyxl.load_workbook(path, data_only=True)["급여명세서"]
    exp = {}
    for name, r in ROWS.items():
        months = [num(ws.cell(r, c).value, f"{path} {name} {c - 2}월") for c in range(3, 15)]
        exp[name] = {"months": months, "total": num(ws.cell(r, 15).value, f"{path} {name} 합계")}
    exp["월평균실수령액"] = num(ws["C49"].value, f"{path} 월평균")
    exp["교원종류표시"] = ws["F1"].value
    return exp


if __name__ == "__main__":
    meta_path = sys.argv[1] if len(sys.argv) > 1 else "samples/meta.json"
    out = sys.argv[2] if len(sys.argv) > 2 else "excel_fixtures.json"
    meta = json.load(open(meta_path))
    fixtures = [{"id": m["id"], "name": m["name"], "inputs": m["inputs"], "expected": extract(m["file"])} for m in meta]
    json.dump(fixtures, open(out, "w"), ensure_ascii=False, indent=1)
    print("fixtures", len(fixtures), "→", out)
    if WARN:
        print("주의: 엑셀 오류 값이 0으로 들어갔습니다 (확인 필요)")
        for w in WARN[:30]:
            print("  ", w)
