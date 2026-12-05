import io
import re
import sys

path = sys.argv[1]
lines = io.open(path, encoding="utf-8").read().splitlines()
pat = re.compile(r'"(?:###\s*|>?\s*)?[^"]*\b(the|with|from|for|your|To get)\b')
hits = []
for i, l in enumerate(lines, 1):
    s = l.strip().rstrip(",")
    if not (s.startswith('"') and len(s) > 12):
        continue
    # skip pure enums/keys/urls/defaults
    if re.match(r'"[a-z0-9@:./_\-]+"', s) and ":" not in s[:6]:
        continue
    body = s
    # consider lines that are description values (markdown items or description fields)
    is_desc = "=" in s or pat.search(body)
    has_ja = re.search(r"[\u3040-\u30ff\u4e00-\u9faf]", body)
    eng = re.search(r"\b(the|with|from|your|steps|obtain|offers|provides|available|hosted|models? is|platform)\b", body)
    if eng and not has_ja:
        hits.append((i, body[:100]))
print(f"candidates={len(hits)}")
for i, b in hits:
    print(f"{i}: {b}")
