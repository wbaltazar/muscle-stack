"""Write the drafted facts (scripts/facts/<region>.py, F = {id: (origin, insertion, action, innervation)})
into data/muscles.json. None means "same as the parent entry". Run: python3 -I scripts/facts/merge.py"""
import json, pathlib, runpy, sys

here = pathlib.Path(__file__).parent
data = here.parent.parent / "data" / "muscles.json"
doc = json.loads(data.read_text())
byid = {m["id"]: m for m in doc["muscles"]}
FIELDS = ("origin", "insertion", "action", "innervation")
seen = {}
for f in sorted(here.glob("*.py")):
    if f.name in ("merge.py", "relations.py"):
        continue
    for k, v in runpy.run_path(str(f))["F"].items():
        if k not in byid:
            sys.exit(f"{f.name}: unknown id {k}")
        if k in seen:
            sys.exit(f"{f.name}: {k} already given in {seen[k]}")
        seen[k] = f.name
        m = byid[k]
        for name, val in zip(FIELDS, v):
            if val is None:
                m.pop(name, None)
            else:
                m[name] = val
# entries without facts of their own keep none (they inherit in the app)
for m in doc["muscles"]:
    if m["id"] not in seen:
        for name in FIELDS:
            m.pop(name, None)
# synergists and antagonists, by movement (scripts/facts/relations.py)
R = runpy.run_path(str(here / "relations.py"))["R"]
for m in doc["muscles"]:
    m.pop("relations", None)
for k, moves in R.items():
    if k not in byid:
        sys.exit(f"relations.py: unknown id {k}")
    for move, syn, ant in moves:
        for x in [*syn, *ant]:
            if x not in byid:
                sys.exit(f"relations.py: {k} ({move}) names unknown id {x}")
            if x == k:
                sys.exit(f"relations.py: {k} lists itself")
    byid[k]["relations"] = [{"movement": move, "synergists": syn, "antagonists": ant} for move, syn, ant in moves]
print(f"relations for {len(R)} entries")
data.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")
print(f"facts for {len(seen)} entries")
