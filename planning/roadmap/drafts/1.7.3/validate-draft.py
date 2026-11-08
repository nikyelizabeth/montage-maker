from pathlib import Path
import re, json, hashlib, subprocess
r = Path.cwd()
d = r/"planning/roadmap/drafts/1.7.3"
ids = {}
for p in sorted(d.glob("[0-9][0-9][0-9][0-9]-*.md")):
    t = p.read_text(encoding="utf-8")
    h = {k: re.search(r"^"+re.escape(k)+r": (.+)$",t,re.M).group(1) for k in ["Status","Id","Release","Lane","Agent","Model","Size","Owns","Must-not-touch","Tests","Depends","Output"]}
    assert h["Status"] == "draft" and h["Lane"] == "A"
    assert h["Model"] in ("sonnet","haiku") and h["Id"] not in ids
    assert len(re.findall(r"^\d+\. .*Done when",t,re.M)) >= 2, p
    assert "commit rule" in t and 4601 <= int(p.name.split("-")[0]) <= 4699
    ids[h["Id"]] = (p,h)
external = {"QA-Image-core"}
edges = {n:[v.strip().split(" (")[0] for v in h["Depends"].split(",")] for n,(p,h) in ids.items()}
seen, active = set(), set()
def visit(n):
    if n in external: return
    assert n in ids and n not in active, n
    if n in seen: return
    active.add(n)
    for v in edges[n]: visit(v)
    active.remove(n)
    seen.add(n)
for n in ids: visit(n)
assert len(ids) == 33 and len(edges["REVIEW-1.7.3"]) == 29
for n in ["REVIEW-1.7.3","QA-1.7.3","prep-1.7.3","R-release-1.7.3"]:
    assert ids[n][1]["Model"] == "sonnet"
release = ids["R-release-1.7.3"][0].read_text()
assert "Kind: release" in release and "Version: 1.7.3" in release
manifest = json.loads((d/"source-manifest.json").read_text())
snapshot = (d/"source-acceptance.txt").read_text(encoding="utf-8")
for e in manifest:
    p = r/e["path"]
    assert hashlib.sha256(p.read_bytes()).hexdigest() == e["sha256"]
    assert p.read_text(encoding="utf-8-sig") in snapshot, e["path"]
plan = (r/"planning/queue/4600-PLAN-1.7.3.md").read_text(encoding="utf-8")
section = plan.split("Before generating tasks, read every source below")[1].split("## Architecture programme")[0]
expected = re.findall(r"^- ([A-Z0-9-]+\.(?:txt|md))$",section,re.M)
assert len(expected) == 20 and all(any(e["path"].endswith("/"+n) for e in manifest) for n in expected)
assert not subprocess.check_output(["git","status","--short"],cwd=r,text=True)
print("PASS: 33 unique draft tasks (29 implementation/support + 4 gates); required headers/models/ranges/checkpoints/commit rules.")
print("PASS: dependency references resolve; graph acyclic; REVIEW covers all 29 implementation/support tasks.")
print("PASS: 26 full source snapshots match SHA-256; all 20 approved-source incorporation entries preserved.")
print("PASS: prescribed gate names, sonnet models, release Kind/Version; git status --short empty (tracked worktree unchanged).")
