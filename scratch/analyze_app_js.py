import re
import os

app_js_path = r'c:\Users\vishu\CAMPUS CONNECT\vibecode\frontend\app.js'
with open(app_js_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Find all function declarations (including async)
matches = list(re.finditer(r'^(?:async\s+)?function\s+([a-zA-Z0-9_]+)\s*\(', content, flags=re.MULTILINE))

out = []
for m in matches:
    out.append(f"{m.group(1)} @ {m.start()}")

print("\n".join(out))
