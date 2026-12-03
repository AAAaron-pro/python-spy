"""Merge data/src/*.json into data/bank.js, enforcing the bank contract and executing every verifiable question.

Usage:  python tools/build.py              # validate + verify all, write data/bank.js
        python tools/build.py --check FILE # validate + verify one source file only, write nothing
        add --strict to fail when a topic misses its easy/normal/hard quota or mixed-question minimum
Needs a Python that has bs4 installed (web questions parse HTML locally).
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "src"

TOPICS = [
    # id, 章節標題, 週次（依課程影片清單 W1–W5 與 W8/W11 投影片）；排列順序＝畫面上的順序
    ("io", "輸出入・型態・運算子", "W1–W2"),
    ("str", "字串・切片・ASCII", "W1・W3"),
    ("loop", "條件・迴圈・巢狀・break/continue", "W2"),
    ("list", "串列・別名與複製・排序", "W2–W3"),
    ("func", "函式・預設參數・作用域・遞迴", "W3–W4"),
    ("tools", "字典・zip・enumerate・推導式・例外・檔案", "W4–W5"),
    ("class", "類別與物件", "W8"),
    ("encap", "封裝：property・classmethod・staticmethod", "W11"),
    ("inherit", "繼承・覆寫・super・多型", "W11"),
    ("http", "網路運作：網址・請求・狀態碼", "W11"),
    ("dom", "HTML・DOM tree・CSS 選擇器", "W11"),
    ("crawl", "爬蟲實作：requests・BeautifulSoup・API", "W11"),
]
TOPIC_IDS = {t[0] for t in TOPICS}
# 每個單元的題數配額（容易, 普通, 困難）：合計 500 = 200 / 200 / 100
QUOTA = {t: (17, 17, 8) for t in ("io", "str", "loop", "tools", "class", "encap", "http", "dom")}
QUOTA.update({t: (16, 16, 9) for t in ("list", "func", "inherit", "crawl")})
MIN_MIX = 2  # 每單元在「普通」與「困難」各至少幾題混合單元大題
DIFF_NAME = {1: "容易", 2: "普通", 3: "困難"}


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def run(code):
    try:
        p = subprocess.run([sys.executable, "-X", "utf8", "-I", "-c", code], input="",
                           capture_output=True, text=True, timeout=20, encoding="utf-8")
    except subprocess.TimeoutExpired:
        return None, "TIMEOUT"
    err = p.stderr.strip().splitlines()[-1] if p.returncode and p.stderr.strip() else ""
    return p.stdout, err


def check_question(q, seen):
    errs = []
    need = ["id", "topic", "diff", "q", "code", "opts", "ans", "exp", "verify"]
    for k in need:
        if k not in q:
            errs.append(f"missing field {k}")
    if errs:
        return errs
    if q["id"] in seen:
        errs.append("duplicate id")
    seen.add(q["id"])
    if q["topic"] not in TOPIC_IDS:
        errs.append(f"unknown topic {q['topic']}")
    if "level" in q:
        errs.append("use diff (1/2/3), not level")
    if q["diff"] not in (1, 2, 3):
        errs.append("diff must be 1, 2 or 3")
    mix = q.get("mix", [])
    if mix:
        if not isinstance(mix, list) or any(m not in TOPIC_IDS or m == q["topic"] for m in mix) or len(set(mix)) != len(mix):
            errs.append("mix must list other known topic ids")
        if q["diff"] == 1:
            errs.append("mixed-unit questions must be diff 2 or 3")
    opts = q["opts"]
    if not (isinstance(opts, list) and len(opts) == 4 and all(isinstance(o, str) and o.strip() for o in opts)):
        errs.append("opts must be 4 non-empty strings")
        return errs
    if any(o.startswith("['") and o.endswith("',)") for o in opts) or any(re.match(r"^[A-D][.、．]\s", o) for o in opts):
        errs.append("option has letter prefix or tuple artefact")
    if len({norm(o) for o in opts}) != 4:
        errs.append("duplicate options")
    if q["ans"] not in (0, 1, 2, 3):
        errs.append("ans must be 0..3")
        return errs
    v = q["verify"]
    if v == "none":
        return errs
    if not q["code"].strip():
        return errs + [f"verify={v} but no code"]
    out, err = run(q["code"])
    if v == "output":
        if err:
            return errs + [f"code raised: {err}"]
        hits = [i for i, o in enumerate(opts) if norm(o) == norm(out)]
        if hits != [q["ans"]]:
            errs.append(f"output {out!r} matches options {hits}, expected [{q['ans']}]")
    elif v == "error":
        if not err:
            return errs + [f"expected an exception, got output {out!r}"]
        name = err.split(":")[0].strip()
        hits = [i for i, o in enumerate(opts) if name in o]
        if hits != [q["ans"]]:
            errs.append(f"exception {name} found in options {hits}, expected [{q['ans']}]")
    else:
        errs.append(f"verify must be output/error/none, got {v}")
    return errs


def load(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    return data.get("questions", []), data.get("concepts", [])


def main():
    check = len(sys.argv) > 2 and sys.argv[1] == "--check"
    sys.argv = [a for a in sys.argv if a != "--strict"] + (["--strict"] if "--strict" in sys.argv else [])
    files = [Path(sys.argv[2])] if check else sorted(SRC.glob("*.json"))
    questions, concepts, bad, seen = [], [], 0, set()
    stats = {"output": 0, "error": 0, "none": 0}
    for f in files:
        qs, cs = load(f)
        # run every question's code in parallel; duplicate-id check stays sequential
        from concurrent.futures import ThreadPoolExecutor
        dup = set()
        for q in qs:
            if q.get("id") in seen:
                dup.add(q.get("id"))
            seen.add(q.get("id"))
        with ThreadPoolExecutor(8) as ex:
            results = list(ex.map(lambda q: check_question(q, set()), qs))
        for q, e in zip(qs, results):
            if q.get("id") in dup:
                e = e + ["duplicate id"]
            if e:
                bad += 1
                print(f"[FAIL] {f.name} {q.get('id')}: " + "; ".join(e))
            else:
                stats[q["verify"]] += 1
        for c in cs:
            if not {"id", "topic", "title", "points"} <= c.keys() or c["topic"] not in TOPIC_IDS:
                bad += 1
                print(f"[FAIL] {f.name} concept {c.get('id')}: needs id/topic/title/points with a known topic")
        questions += qs
        concepts += cs
    print(f"{len(questions)} questions, {len(concepts)} concepts, verified by execution: {stats}")
    print("topic     容易  普通  困難  | 目標        | 混合(普通/困難)")
    quota_bad = []
    for tid, _, _ in TOPICS:
        got = [sum(q.get("topic") == tid and q.get("diff") == d for q in questions) for d in (1, 2, 3)]
        mixn = [sum(q.get("topic") == tid and q.get("diff") == d and bool(q.get("mix")) for q in questions) for d in (2, 3)]
        if sum(got) == 0:
            continue
        ok = tuple(got) == QUOTA[tid] and min(mixn) >= MIN_MIX
        if not ok:
            quota_bad.append(tid)
        print(f"{tid:8} {got[0]:4} {got[1]:5} {got[2]:5}  | {QUOTA[tid]!s:11} | {mixn[0]}/{mixn[1]} {'OK' if ok else '<-- 未達配額'}")
    tot = [sum(q.get("diff") == d for q in questions) for d in (1, 2, 3)]
    print(f"合計 {sum(tot)} 題：容易 {tot[0]} / 普通 {tot[1]} / 困難 {tot[2]}（目標 500：200 / 200 / 100）")
    if quota_bad and "--strict" in sys.argv:
        print("quota not met:", quota_bad)
        sys.exit(1)
    if bad:
        print(f"{bad} problem(s) — bank.js not written")
        sys.exit(1)
    if check:
        return
    sys.path.insert(0, str(ROOT / "tools"))
    from demos import DEMOS
    from trace_demo import trace
    demos = []
    for i, (topic, title, code) in enumerate(DEMOS):
        assert topic in TOPIC_IDS, f"demo {title}: unknown topic {topic}"
        t = trace(code)
        assert t["steps"] and not t["truncated"], f"demo {title}: no steps or too long"
        demos.append({"id": f"d{i}", "topic": topic, "title": title, **t})
    print(f"{len(demos)} demos traced, {sum(len(d['steps']) for d in demos)} steps")
    bank = {"topics": [{"id": a, "name": b, "scope": c} for a, b, c in TOPICS],
            "concepts": concepts, "questions": questions, "demos": demos}
    (ROOT / "data" / "bank.js").write_text(
        "// generated by tools/build.py — edit data/src/*.json instead\nwindow.BANK = "
        + json.dumps(bank, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    # cache-bust: browsers / GitHub Pages would otherwise keep serving an old bank.js
    import hashlib
    assets = ["data/bank.js", "viz.js", "app.js", "style.css"]
    ver = hashlib.sha1(b"".join((ROOT / f).read_bytes() for f in assets)).hexdigest()[:8]
    idx = ROOT / "index.html"
    html = idx.read_text(encoding="utf-8")
    for f in assets:
        html = re.sub(rf'((?:src|href)="{re.escape(f)})(\?v=\w+)?"', rf'\g<1>?v={ver}"', html)
    idx.write_text(html, encoding="utf-8")
    print(f"wrote data/bank.js (v={ver})")


if __name__ == "__main__":
    main()
