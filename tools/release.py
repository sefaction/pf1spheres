# SPDX-License-Identifier: EUPL-1.2
"""Check a Foundry package locally. Only a verified master merge may publish."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zipfile import ZipFile

REPO = "sefaction/pf1spheres"
URL = f"https://github.com/{REPO}/releases"
MANIFEST = URL + "/latest/download/module.json"
FILES = {"module.json": Path("dist/v14/module.json"), "module.zip": Path("dist/module.zip")}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def version(value):
    require(re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", value), "Expected X.Y.Z")
    return tuple(map(int, value.split(".")))


def digest(data):
    return "sha256:" + hashlib.sha256(data).hexdigest()


def validate(base=""):
    raw = FILES["module.json"].read_bytes()
    require(raw == Path("public/module.json").read_bytes(), "Manifest changed during build")
    manifest = json.loads(raw)
    v = manifest["version"]
    current = version(v)
    if base:
        require(re.fullmatch("[a-f0-9]{40}", base), "Invalid base commit")
        old = subprocess.check_output(["git", "show", base + ":public/module.json"])
        require(current > version(json.loads(old)["version"]), "Bump version above the base branch")
    package = json.loads(Path("package.json").read_bytes())
    lock = json.loads(Path("package-lock.json").read_bytes())
    require(v == package["version"] == lock["version"] == lock["packages"][""]["version"],
            "Package and manifest versions differ")
    require(manifest["id"] == "pf1spheres" and manifest["manifest"] == MANIFEST, "Wrong update channel")
    require(manifest["download"] == f"{URL}/download/v{v}/module.zip", "Wrong download URL")
    with ZipFile(FILES["module.zip"]) as archive:
        names = archive.namelist()
        require(len(set(names)) == len(names) and archive.testzip() is None, "Corrupt or duplicate files")
        require(archive.read("module.json") == raw, "ZIP and release manifest differ")
        expected = manifest["esmodules"] + manifest["styles"] + [x["path"] for x in manifest["languages"]]
        expected += ["templates/spheres-v14.hbs"] + [x["path"] + "/CURRENT" for x in manifest["packs"]]
        require(len(manifest["packs"]) == 6 and set(expected) <= set(names), "Missing runtime or packs")
    section = Path("CHANGELOG.md").read_text(encoding="utf8").split("\n## ", 2)[1]
    heading, notes = section.split("\n", 1)
    require(heading.split()[0] == v and notes.strip(), "Add release notes for this version first")
    return "v" + v, notes.strip(), {k: digest(p.read_bytes()) for k, p in FILES.items()}


def api(path, data=None, method=None, *, upload=False, optional=False):
    host = "uploads" if upload else "api"
    headers = {"Authorization": "Bearer " + os.environ["GH_TOKEN"],
               "Accept": "application/vnd.github+json", "User-Agent": "pf1spheres-release"}
    if upload:
        headers["Content-Type"] = "application/octet-stream"
    elif data is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(data).encode()
    request = Request(f"https://{host}.github.com/repos/{REPO}/{path}", data, headers, method=method)
    try:
        with urlopen(request, timeout=45) as response:
            return json.load(response)
    except HTTPError as exc:
        if optional and exc.code == 404:
            return None
        raise


def verify_downloads(tag, hashes):
    # Use the same public URLs Foundry uses, without authentication.
    for name, url in (("module.zip", f"{URL}/download/{tag}/module.zip"), ("module.json", MANIFEST)):
        for attempt in range(6):
            try:
                with urlopen(url, timeout=30) as response:
                    if digest(response.read()) == hashes[name]:
                        print("Verified", url)
                        break
            except OSError:
                if attempt == 5:
                    raise
            if attempt == 5:
                raise ValueError("Unexpected public file at " + url)
            time.sleep(5 * (attempt + 1))


def publish(sha, tag, notes, hashes):
    def current():
        return api("git/ref/heads/master")["object"]["sha"] == sha

    def check_assets(release):
        assets = {asset["name"]: asset for asset in release["assets"]}
        for name, asset in assets.items():
            require(name in hashes and asset["state"] == "uploaded" and asset["digest"] == hashes[name],
                    "Unexpected or mismatched asset " + name)
        return assets.keys()

    require(current(), "Superseded master revision")
    prs = api(f"commits/{sha}/pulls")
    require(any(pr["merged_at"] and pr["base"]["ref"] == "master" and pr["merge_commit_sha"] == sha
                for pr in prs), "Expected a merged pull request into master")
    latest = api("releases/latest")
    ref = api("git/ref/tags/" + tag, optional=True)
    if ref:
        require(ref["object"]["sha"] == sha, "Tag already belongs to another revision")
    if latest["tag_name"] == tag:
        require(ref and check_assets(latest) == hashes.keys(), "Existing release differs")
        return verify_downloads(tag, hashes)

    require(version(tag[1:]) > version(latest["tag_name"].removeprefix("v")), "Refusing downgrade")
    require(not ref, "Unexpected existing tag")
    drafts = [r for r in api("releases?per_page=100") if r["tag_name"] == tag]
    require(len(drafts) <= 1, "Multiple drafts for the same version")
    if drafts:
        draft = drafts[0]
        require(draft["draft"] and not draft["prerelease"] and draft["target_commitish"] == sha,
                "Release or draft belongs to another build")
    else:
        draft = api("releases", {"tag_name": tag, "target_commitish": sha, "draft": True,
                                "name": "Spheres for Pathfinder 1e " + tag[1:],
                                "body": notes + "\n\n[Foundry manifest](" + MANIFEST + ")"})
    endpoint = "releases/" + str(draft["id"])
    existing = check_assets(draft)
    for name, path in FILES.items():
        if name not in existing:
            api(endpoint + "/assets?name=" + name, path.read_bytes(), upload=True)
    staged = api(endpoint)
    require(staged["draft"] and staged["target_commitish"] == sha and staged["tag_name"] == tag
            and not staged["prerelease"] and check_assets(staged) == hashes.keys(), "Invalid draft")
    require(current() and not api("git/ref/tags/" + tag, optional=True), "Head or tag changed")
    release = api(endpoint, {"draft": False, "make_latest": "true"}, "PATCH")
    require(not release["draft"] and api("git/ref/tags/" + tag)["object"]["sha"] == sha,
            "Published revision mismatch")
    print(release["html_url"])
    verify_downloads(tag, hashes)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=("check", "publish"))
    parser.add_argument("--base", default="")
    args = parser.parse_args()
    candidate = validate(args.base)
    print(candidate[0], candidate[2])
    if args.mode == "publish":
        require(os.getenv("GITHUB_REPOSITORY") == REPO and os.getenv("GITHUB_EVENT_NAME") == "push"
                and os.getenv("GITHUB_REF") == "refs/heads/master", "Only master pushes can release")
        publish(os.environ["GITHUB_SHA"], *candidate)
