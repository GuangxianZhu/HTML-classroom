"""Build the retired stand-alone page into work/page.html (index.html now redirects to the car simulator)."""
import base64
import json
import os
import re
import subprocess
from pathlib import Path

os.chdir(Path(__file__).resolve().parent.parent)
work = Path("work")
work.mkdir(exist_ok=True)
page = work / "page.html"
mesh, data = work / "model.gz", work / "data.json"
if mesh.exists() and data.exists():
    payload = base64.b64encode(mesh.read_bytes()).decode()
    metadata = data.read_text(encoding="utf-8")
elif not mesh.exists() and not data.exists() and page.exists():
    old = page.read_text(encoding="utf-8")
    payload = re.search(r'<script id="binary" type="application/octet-stream">([^<]+)</script>', old)[1]
    metadata = re.search(r'<script>const DATA=(.+?);</script>', old)[1]
else:
    raise SystemExit("Regenerate work/model.gz and work/data.json before packaging.")
assert json.loads(metadata)["chain"] and base64.b64decode(payload,validate=True).startswith(b"\x1f\x8b")
subprocess.run(["node", "--input-type=module", "-e",
    "import {build} from 'esbuild'; await build({entryPoints:['src/main.js'],bundle:true,minify:true,legalComments:'inline',outfile:'work/bundle.js'});"], check=True)
def read(filename):
    return Path(filename).read_text(encoding="utf-8")
bundle = read("work/bundle.js").replace("</script", r"<\/script")
doc = read("src/template.html").replace("__DATA__", metadata).replace("__BUNDLE__",bundle).replace("__MODEL__",payload)
doc = doc.replace("</head>", "<!--\n"+read("node_modules/three/LICENSE")+"\n-->\n</head>")
pending = work / "index.tmp"
pending.write_bytes(re.sub(r"[ \t]+(?=\n)", "", doc).encode("utf-8"))
pending.replace(page)
