#!/usr/bin/env python3
"""Validate all certification content. Run: python3 tools/validate.py"""
import json, sys, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
errors = []
certs = json.loads((root / "certs/index.json").read_text(encoding="utf-8"))
for c in certs:
    base = root / c["path"]
    meta = json.loads((base / "meta.json").read_text(encoding="utf-8"))
    doms = {d["id"] for d in meta["domains"]}
    if abs(sum(d["weight"] for d in meta["domains"]) - 1) > 0.01:
        errors.append(f"{c['id']}: domain weights do not sum to 1")
    ids, count = set(), {d: 0 for d in doms}
    for f in meta["questionFiles"]:
        for q in json.loads((base / f).read_text(encoding="utf-8")):
            qid = q.get("id", "?")
            if qid in ids: errors.append(f"{qid}: duplicate id")
            ids.add(qid)
            if q.get("d") not in doms: errors.append(f"{qid}: unknown domain {q.get('d')}")
            else: count[q["d"]] += 1
            o, a = q.get("o", []), q.get("a", [])
            if len(o) < 2: errors.append(f"{qid}: needs >= 2 options")
            if not a or any(i >= len(o) or i < 0 for i in a): errors.append(f"{qid}: bad answer index")
            if len(a) > 1 and f"Choose {len(a)}" not in q["q"] and "(Choose" not in q["q"]:
                errors.append(f"{qid}: multi-answer question should say (Choose N.)")
            if "n" in q and len(q["n"]) != len(o): errors.append(f"{qid}: notes count != options count")
            if not str(q.get("src", "")).startswith("https://"): errors.append(f"{qid}: missing verified source link (src)")
            for s in q.get("s", []):
                if s not in meta.get("docs", {}): errors.append(f"{qid}: no docs link for service '{s}'")
    for lang, fname in meta.get("i18n", {}).items():
        tr = json.loads((base / fname).read_text(encoding="utf-8"))
        tq = tr.get("questions", {})
        for qid in ids:
            if qid not in tq: errors.append(f"{qid}: missing '{lang}' translation")
        for qid in tq:
            if qid not in ids: errors.append(f"{lang}: translation for unknown question {qid}")
        if len(tr.get("plan", [])) != len(meta.get("plan", [])):
            errors.append(f"{c['id']}: '{lang}' plan has {len(tr.get('plan', []))} weeks, expected {len(meta.get('plan', []))}")
    print(f"{c['id']}: {len(ids)} questions", {k: v for k, v in sorted(count.items())})
print("\n".join(errors) or "OK – no errors")
sys.exit(1 if errors else 0)
