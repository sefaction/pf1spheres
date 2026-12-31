## Change and scope

Describe the outcome and acceptance criteria. Link related issues and parent trackers. Use `Fixes #N` for complete scope and `Related to #N` for partial work.

## Parity

For each affected surface in [the parity map](https://github.com/sefaction/pf1spheres/blob/master/docs/PARITY.md), record what changed, the linked follow-up or the agreed reason for a difference. For internal work, state that user interfaces are unchanged.

## Evidence and limits

Record the tested revision, environment, checks, failures, independent review and pending smoke tests. Keep private campaign data out of the evidence.

## Release and approval

- [ ] Prepared a higher version, current changelog and matching Foundry URLs.
- [ ] CI passed on the current revision. Reviewed the affected workflows and any rollback concerns.
- [ ] The maintainer explicitly authorized merging this PR.

After merge, check the published tag, both downloads and the update channel. Reconcile issues and parents with the merged revision and remaining work. Record installation and user acceptance separately.
