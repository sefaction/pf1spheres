# SPDX-License-Identifier: EUPL-1.2
"""Prepare a version on a feature branch. Never commit, tag or publish."""
import argparse
from datetime import date
import json
from pathlib import Path
from release import URL, require, version

parser = argparse.ArgumentParser()
parser.add_argument("summary", help="One line for the changelog")
parser.add_argument("--version", help="Explicit X.Y.Z instead of the next patch")
args = parser.parse_args()
require(args.summary.strip() and len(args.summary.splitlines()) == 1, "Write a one-line summary")
paths = list(map(Path, ["public/module.json", "package.json", "package-lock.json", "CHANGELOG.md"]))
texts = [p.read_text(encoding="utf8") for p in paths]
module, package, lock = map(json.loads, texts[:3])
old = module["version"]
require(old == package["version"] == lock["version"] == lock["packages"][""]["version"],
        "Start with matching package versions")
major, minor, patch = version(old)
new = args.version or f"{major}.{minor}.{patch+1}"
require(version(new) > version(old), "Version must increase")
module["version"] = new
module["download"] = f"{URL}/download/v{new}/module.zip"
texts[0] = json.dumps(module, indent=2, ensure_ascii=False) + "\n"
for index in (1, 2):
    texts[index] = texts[index].replace(f'"version": "{old}"', f'"version": "{new}"', index)
require(texts[3].startswith("# Changelog\n"), "Missing changelog header")
texts[3] = texts[3].replace("# Changelog\n",
    f"# Changelog\n\n## {new} · {date.today()}\n\n- {args.summary.strip()}\n", 1)
for path, text in zip(paths, texts):
    path.write_text(text, encoding="utf8", newline="\n")
print("Prepared", new, "for review. Check the changelog and run the build.")
