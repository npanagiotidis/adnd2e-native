from pathlib import Path
import json, hashlib, re, zipfile
base = "https://github.com/npanagiotidis/adnd2e-native/releases"
out = Path("out")
out.mkdir(exist_ok=True)
m = json.loads(Path("system.json").read_text(encoding="utf-8-sig"))
v = m["version"]
if m["id"] != "adnd2e-native" or not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", v):
    raise ValueError("Check system ID and version")
m.update(manifest=base+"/latest/download/system.json", download=f"{base}/download/v{v}/system.zip")
manifest = json.dumps(m, indent=2, ensure_ascii=False).encode()
(out/"system.json").write_bytes(manifest)
with zipfile.ZipFile(out/"system.zip","w",zipfile.ZIP_DEFLATED) as z:
    z.writestr("system.json",manifest)
    for pattern in ["*.hbs","scripts/*.mjs","styles/*.css","artwork/**/*","README.md"]:
        for p in sorted(Path(".").glob(pattern)):
            if p.is_file():
                z.write(p,p.as_posix())
(out/"sha256.txt").write_text(hashlib.sha256((out/"system.zip").read_bytes()).hexdigest(),encoding="ascii")
