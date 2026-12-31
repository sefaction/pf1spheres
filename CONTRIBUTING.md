# Working on Spheres for Pathfinder 1e

Work on a feature branch in `sefaction/pf1spheres` and target this fork's `master`. Follow [AGENTS.md](AGENTS.md), [the work queue](docs/WORK_QUEUE.md) and [the parity map](docs/PARITY.md). Never include a world, license key or private configuration in a PR.

## Prepare and test

Use Node 24 and Python 3.10 or newer from the repository root. The current build needs no npm install. Run the preparation command once per PR. It advances the patch version, updates the manifest download URL, package and lockfile, and adds the first changelog entry. Supply `--version X.Y.Z` for a larger change. Edit the entry for clarity and mention migrations or recovery steps. Check for a newer base before merging concurrent branches.

```sh
python3 tools/prepare-release.py "Describe the change for Foundry users."
node tools/build-v14.mjs
node --test test/v14.test.mjs
python3 -m unittest discover -s test -p test_release.py -v
python3 tools/release.py check
```

On Windows, use `python` for Python 3. Pass a local upstream 0.9.0 ZIP to the build for offline use. It must match the pinned digest. The build reuses the six compiled packs. Editing YAML alone will not update a shipped pack.

CI tests native PF1 12.1 change handling, Chrome sheet behavior, version progression, the ZIP and the release procedure against a simulated API. The PR also downloads and checks the packaged artifact in a separate job. Download the candidate artifact from Actions for review. Extract the outer artifact to get the Foundry package and manifest.

Start with focused tests and broaden them for shared calculations, permission changes, data or migration risks. For visible behavior, inspect the affected workflows in a disposable licensed Foundry 14.371 world using PF1 12.1. Follow the [character walkthrough](README.md#check-a-character) and the parity map. Review owner and observer access, reload behavior and relevant screen sizes. If the runtime is unavailable, record that gap and continue safe checks. A fixture cannot establish live compatibility.

## Review and release

1. Open one PR per coherent change. Record scope, checks, failures, remaining work and rollback concerns. Review the current branch, merged result and all action permissions. Obtain independent review for risky changes. Keep incomplete qualification visible and get explicit owner approval before merging.
2. Merge one approved PR at a time. Wait for the release result before merging another. The checked-in version must increase for each merge. Resolve competing versions on the feature branch. There is no bot commit to master.
3. [Release Spheres after merge](.github/workflows/release.yaml) repeats the checks on master and publishes only the tested artifact for a merged PR at the current branch tip. It verifies the two uploaded digests before publishing, checks the tag against the commit, then downloads the versioned ZIP and the public latest manifest. PRs, feature pushes and manual checks cannot publish.
4. Check the [release history](https://github.com/sefaction/pf1spheres/releases), Actions logs and both download checks. Update affected issues with scope and evidence. A separate label setup job creates missing queue labels when the definitions change.

## Recovery

- If checks fail before publication, inspect the failed step. Retry failed jobs for a transient failure on the current master. A matching partial draft can resume. Conflicting files, tags or a newer branch head stop publication. Do not overwrite a published version. If superseded, review the newer release for the outstanding changes.
- If a public download check fails, inspect the existing release first. A retry checks an already published matching version without duplicating it. Correct a shipped defect through a new reviewed version.
- Live installation requires separate permission. Before updating, preserve the installed module, its release URL and a world backup. Test the previous version in a disposable world when rollback is needed. Restore the matching backup only with authorization if data changed. Report the installed versions and in-world observations separately from release status.
