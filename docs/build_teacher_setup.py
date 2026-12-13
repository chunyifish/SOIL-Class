"""Build the offline setup page from the same migrations and handler as the cloud classroom."""
import json
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bundle = json.loads(subprocess.check_output(["node", str(root/"docs/class-setup.cjs"), "--stdout"]))
sql, upgrade, source = bundle["sql"], bundle["upgrade"], bundle["source"]
assert "Deno.serve(" in source and "./handler.mjs" not in source
page = (root/"docs/teacher-setup.html").read_text(encoding="utf8")
for marker, text in [("/*UPGRADE*/null",upgrade),("/*SQL*/null",sql),("/*EDGE*/null",source)]:
    assert marker in page
    page = page.replace(marker,json.dumps(text,ensure_ascii=False).replace("<","\\u003c"))
out = root/"outputs"/"SOIL-Class-0.6.0-教師設定助手.html"
out.parent.mkdir(exist_ok=True)
out.write_text(page,encoding="utf8")
print(out)
