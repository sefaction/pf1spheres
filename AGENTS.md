# Spheres development policy

This file governs work on the community fork at `sefaction/pf1spheres`. Its integration branch is `master`. Follow the current request and record any specific grant or restriction for that task. A request for advice or investigation alone does not authorize implementation.

## Authority

- Use an isolated branch or worktree. One owner and one pull request per coherent change. Open PRs in **this fork** without waiting for separate permission. Keep incomplete work in draft.
- Obtain the project owner's explicit approval for each PR before merging unless a current instruction expressly covers a named batch. Never infer permission from green checks, prior approvals or a schedule. Do not push directly to master, bypass checks or enable automatic merging.
- Merging starts automatic publication. A release does not authorize installation, a server restart, a world edit or an upstream PR. Get separate authorization for live changes.
- Protect license keys, proprietary Foundry files, campaign data and local configuration. Use synthetic examples in public issues, tests and logs. Preserve licenses, credits, the module ID, existing flags, pack names, document IDs and UUID links. Flag migration or rollback risks before review.

## Execution

1. Reconcile the request with live issues, PRs, branch state and existing owners. Resume unfinished work first within the requested priorities. Follow [the queue](docs/WORK_QUEUE.md) and respect active claims.
2. Agree on the outcome. Reuse settled decisions. Ask only for missing choices that materially change the result. While waiting on an issue, resource or approval, continue other eligible work within scope.
3. Implement the smallest coherent outcome. Check [parity](docs/PARITY.md) for every user-facing change. Fix issues introduced by this branch here. File separate defects after a duplicate search.
4. Follow [development and release instructions](CONTRIBUTING.md). Test affected behavior, prepare the version on the branch and use the PR template. Verify the latest commit and proposed merge with CI. Request independent review where appropriate and record its status honestly.
5. After an approved merge, monitor the release through both public download checks. Re-read issues and parents before updating them. Preserve evidence, link the revision and close only completed scope. Record deployment and user acceptance separately.

## Continuity

Check capacity before large builds. Serialize changes to a shared test world and release only resources owned by this task. Retain rollback materials, unique work and failed evidence. Leave a short checkpoint on the PR or issue with the owner, branch, revision, scope, test results, active resources, decisions and next step. Recheck live state after interruptions. Do not add credentials or private installation details. Stop when no eligible work remains.
