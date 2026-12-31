# SPDX-License-Identifier: EUPL-1.2
import hashlib, json, sys, urllib.request, zipfile
from pathlib import Path

dist = Path("dist/v14")
manifest = json.loads((dist/"module.json").read_text(encoding="utf8"))
archive = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("dist/upstream-0.9.0.zip")
if len(sys.argv) == 1 and not archive.exists():
    urllib.request.urlretrieve("https://github.com/Ethaks/pf1spheres/releases/download/v0.9.0/module.zip", archive)
if hashlib.sha256(archive.read_bytes()).hexdigest() != "79136afd7e4e1b21f431e9ce2412ea948466892a9efdf4a5ad4b8bae94724218":
    raise ValueError("Expected the original v0.9.0 module.zip")
with zipfile.ZipFile(archive) as src:
    for pack in manifest["packs"]:
        folder = pack["path"]
        prefix = "dist/" + folder + "/"
        for key in src.namelist():
            if key.startswith(prefix) and not key.endswith("/"):
                path = dist / folder / Path(key).name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(src.read(key))
        if not (dist / folder / "CURRENT").is_file():
            raise ValueError("Missing " + folder)
for key in manifest["esmodules"] + manifest["styles"]:
    if not (dist/key).is_file():
        raise ValueError("Missing " + key)
with zipfile.ZipFile("dist/module.zip", "w") as out:
    for p in sorted(dist.rglob("*")):
        if p.is_file():
            info = zipfile.ZipInfo(p.relative_to(dist).as_posix())
            info.external_attr = 0o100644 << 16
            out.writestr(info, p.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
print("Built dist/module.zip and dist/v14/module.json")
