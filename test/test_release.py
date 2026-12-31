# SPDX-License-Identifier: EUPL-1.2
"""No network calls, tags, or releases. Use the real built ZIP and a fake GitHub."""
from copy import deepcopy
import unittest
from unittest.mock import patch
from tools import release

SHA = "a" * 40


class Publication(unittest.TestCase):
    def setUp(self):
        self.candidate = release.validate()
        self.tag, _, self.hashes = self.candidate
        self.head = SHA
        self.merged = True
        self.latest = {"tag_name": "v0.10.1"}
        self.ref = self.draft = None
        self.writes = []
        self.corrupt = self.advance = False
        for name, value in (("api", self.request), ("verify_downloads", None)):
            mock = patch.object(release, name, side_effect=value)
            setattr(self, name, mock.start())
            self.addCleanup(mock.stop)

    def request(self, path, data=None, method=None, *, upload=False, optional=False):
        if data is not None:
            self.writes.append(path)
        if path == "git/ref/heads/master":
            return {"object": {"sha": self.head}}
        if path == "commits/" + SHA + "/pulls":
            return [{"base": {"ref": "master"}, "merged_at": self.merged, "merge_commit_sha": SHA}]
        if path == "releases/latest":
            return self.latest
        if path == "git/ref/tags/" + self.tag:
            return self.ref
        if path == "releases?per_page=100":
            return [self.draft] if self.draft else []
        if path == "releases":
            self.assertTrue(data["draft"])
            self.draft = dict(data, id=42, assets=[], prerelease=False)
            return deepcopy(self.draft)
        if upload:
            name = path.split("=")[1]
            checksum = "bad" if self.corrupt else release.digest(data)
            self.draft["assets"].append(dict(name=name, state="uploaded", digest=checksum))
            if self.advance:
                self.head = "b" * 40
            return {}
        self.assertEqual(path, "releases/42")
        if method == "PATCH":
            self.assertEqual(data, {"draft": False, "make_latest": "true"})
            self.assertEqual(len(self.draft["assets"]), 2)
            self.ref = {"object": {"sha": SHA}}
            self.latest = dict(self.draft, draft=False, html_url="simulation")
            return self.latest
        return deepcopy(self.draft)

    def run_release(self):
        release.publish(SHA, *self.candidate)

    def test_publish_then_retry_without_duplicate_writes(self):
        self.run_release()
        self.assertEqual(len(self.writes), 4)
        self.run_release()
        self.assertEqual(len(self.writes), 4)
        self.assertEqual(self.verify_downloads.call_count, 2)

    def test_partial_upload_resumes_without_overwriting(self):
        self.draft = dict(tag_name=self.tag, id=42, draft=True, prerelease=False,
                          target_commitish=SHA, assets=[dict(name="module.json", state="uploaded",
                                                           digest=self.hashes["module.json"])])
        self.run_release()
        self.assertEqual(self.writes, ["releases/42/assets?name=module.zip", "releases/42"])

    def test_direct_push_stale_head_downgrade_and_tag_collision(self):
        for name, value in (("merged", False), ("head", "b"*40), ("latest", {"tag_name": "v999.0.0"}),
                            ("ref", {"object": {"sha": "c"*40}})):
            with self.subTest(name=name), patch.object(self, name, value):
                with self.assertRaises(ValueError):
                    self.run_release()
                self.assertFalse(self.writes)

    def test_corrupt_asset_never_publishes(self):
        self.corrupt = True
        with self.assertRaisesRegex(ValueError, "mismatched asset"):
            self.run_release()
        self.assertNotIn("releases/42", self.writes)

    def test_superseded_during_upload_stays_draft(self):
        self.advance = True
        with self.assertRaisesRegex(ValueError, "Head or tag changed"):
            self.run_release()
        self.assertNotIn("releases/42", self.writes)

    def test_base_version_must_increase(self):
        with patch.object(release.subprocess, "check_output", return_value=release.FILES["module.json"].read_bytes()):
            with self.assertRaisesRegex(ValueError, "Bump version"):
                release.validate(SHA)
