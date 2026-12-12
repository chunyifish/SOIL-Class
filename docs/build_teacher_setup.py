"""Build the offline setup page from the same migrations and handler as the pilot."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
folder = root / "supabase"
edge = folder / "functions/soil-drawing"
sql = "\n".join(p.read_text(encoding="utf8") for p in sorted((folder/"migrations").glob("*.sql")))
source = (edge/"index.ts").read_text(encoding="utf8")
source = source.replace("import { createDrawingHandler } from './handler.mjs';",
                        (edge/"handler.mjs").read_text(encoding="utf8"))
source = source.replace("Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!",
                        "JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!")
assert "Deno.serve(" in source and "./handler.mjs" not in source
page = (root/"docs/teacher-setup.html").read_text(encoding="utf8")
for marker, text in [("/*SQL*/null",sql),("/*EDGE*/null",source)]:
    assert marker in page
    page = page.replace(marker,json.dumps(text,ensure_ascii=False).replace("<","\\u003c"))
out = root/"outputs"/"SOIL-Class-教師設定助手.html"
out.parent.mkdir(exist_ok=True)
out.write_text(page,encoding="utf8")
print(out)
